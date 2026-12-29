"use client";

// ============================================
// GameSwipe: eine Karte (Vorder- und Rückseite)
// ============================================
// Vorn: das Titelbild über die ganze Karte, darauf Name, Preis, wer am Start ist und die wichtigsten Angaben.
// Hinten: Beschreibung, große Screenshots, alle bekannten Angaben, Sterne, Shop-Link, Angaben korrigieren.
// Den Stapel mit Ziehen und Entscheiden steuert SwipeDeck.tsx.

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import GameCover from "@/components/GameCover";
import CorrectFieldsForm from "@/components/games/CorrectFieldsForm";
import { StarDisplay, StarRatingInput } from "@/components/games/StarRating";
import { Calendar, CalendarPlus, Check, ChevronRight, Clock, ExternalLink, Flame, Heart, Monitor, Pencil, ThumbsUp, Timer, Users, X } from "@/components/icons";
import { PLAY_GENRES } from "@/lib/games/play-genres";
import { formatCount, formatTimeToBeat, type CardExtras, type CardScreenshot } from "@/lib/games/card-extras-parse";
import type { DeckCard } from "@/lib/games/deck";
import { GAME_PLATFORMS, GAME_TAGS, SESSION_LENGTHS, formatPlayers, modeLabels, formatPrice, labelOf, subscriptionBadges } from "@/lib/games/options";
import { MIN_RATINGS_FOR_AVERAGE, averageRating, formatRating } from "@/lib/games/rating";
import { posterUrl } from "@/lib/games/poster-url";
import { peopleLabel, type SwipeStatus } from "@/lib/games/swipe";

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "Europe/Berlin" });
const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", timeZone: "Europe/Berlin" });

const STORE_NAME = { epic: "Epic", steam: "Steam" } as const;

function freeLabel(store: "epic" | "steam" | null, until: string | null): string {
  const where = store ? ` bei ${STORE_NAME[store]}` : "";
  return until ? `Gratis${where} bis ${fmtDay(until)}` : `Gratis${where}`;
}

function subLabel(subs: string[]): string {
  const badge = subscriptionBadges(subs)[0];
  return badge ? `Neu im ${badge}` : "Neu im Abo";
}

function reasonLabel(c: DeckCard): string {
  if (c.kind === "discover") {
    if (c.because && c.source !== "free" && c.source !== "subscription" && c.source !== "upcoming") return `Weil du ${c.because} am Start hast`;
    switch (c.source) {
      case "pool": return "Beliebt im Mehrspieler";
      case "free": return freeLabel(c.store, c.freeUntil);
      case "subscription": return subLabel(c.subscriptions);
      case "upcoming": return c.releaseDate ? `Erscheint am ${fmtDay(c.releaseDate)}` : "Erscheint bald";
      case "steam_new": return "Neu und beliebt";
      case "steam_seller": return "Verkauft sich gerade gut";
      case "steam_soon": return "Bald erhältlich";
      default: return "Gerade angesagt";
    }
  }
  switch (c.reason) {
    case "event": return c.nextEvent ? `Event am ${fmtDate(c.nextEvent.startAt)}` : "Event demnächst";
    case "free": return freeLabel(c.promo?.store ?? null, c.promo?.freeUntil ?? null);
    case "subscription": return subLabel(c.subscriptions);
    case "sale": return c.myStatus === "wish" ? "Dein Wunschspiel ist reduziert" : "Im Angebot";
    case "popular": return "Beliebt bei uns";
    case "recheck": return "Spielst du's noch?";
    default: return "Neu in unserer Liste";
  }
}

/** Woher die Karte kommt — ausführlich, für die Rückseite */
function sourceDetail(c: DeckCard): string {
  if (c.kind === "game") return c.reason === "recheck" ? "Aus unserer Spieleliste — du hast es vor einer Weile entschieden" : "Aus unserer Spieleliste";
  switch (c.source) {
    case "pool": return "Steam-Topseller mit Mehrspieler (Koop, PvP oder Lokal)";
    case "free": return "Aktuelle Gratis-Aktion";
    case "subscription": return "Neu in einem Abo";
    case "upcoming": return "Bald erscheinendes Mehrspieler-Spiel (IGDB)";
    case "steam_new": return "Beliebte Neuerscheinung auf Steam";
    case "steam_seller": return "Steam-Topseller";
    case "steam_soon": return "Bald auf Steam verfügbar";
    default: return "Gerade angesagt auf Steam";
  }
}

/** Link zum Store einer Karte (Gratis-Aktion, Steam oder IGDB) */
function storeLink(c: DeckCard): { href: string; label: string } | null {
  if (c.kind === "game") {
    if (c.promo?.storeUrl) return { href: c.promo.storeUrl, label: c.promo.store ? `Bei ${STORE_NAME[c.promo.store]} holen` : "Gratis holen" };
    if (c.steamAppId) return { href: `https://store.steampowered.com/app/${c.steamAppId}/`, label: "Bei Steam ansehen" };
    return null;
  }
  if (c.source === "free" && c.storeUrl) return { href: c.storeUrl, label: c.store ? `Bei ${STORE_NAME[c.store]} holen` : "Gratis holen" };
  if (c.storeUrl) return { href: c.storeUrl, label: c.store ? `Bei ${STORE_NAME[c.store]} ansehen` : "Im Store ansehen" };
  if (c.steamAppId) return { href: `https://store.steampowered.com/app/${c.steamAppId}/`, label: "Bei Steam ansehen" };
  return null;
}

/** Wunschspiel mit Anlass (reduziert, gratis, neu im Abo) — die Karte wird hervorgehoben */
export function wishDeal(c: DeckCard): string | null {
  if (c.kind !== "game" || c.myStatus !== "wish") return null;
  switch (c.reason) {
    case "sale": return "Dein Wunschspiel ist reduziert";
    case "free": return "Dein Wunschspiel ist gerade gratis";
    case "subscription": return "Dein Wunschspiel ist jetzt im Abo";
    default: return null;
  }
}

// ── Bilder und Gesichter ───────────────────────────────────────────────────────

/** Titelbild über die ganze Fläche. Gibt es nur ein Querformat, steht es ganz im Bild, dahinter unscharf vergrößert. */
export function Poster({ name, coverUrl, portrait, className = "", onPortrait }: {
  name: string; coverUrl: string | null; portrait: string | null;
  /** Lage des Querformat-Bildes in der Fläche */
  className?: string;
  /** Meldet, ob es das Hochformat gibt (geladen) oder nicht (Fehler) */
  onPortrait?: (ok: boolean) => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const ready = () => { setLoaded(true); onPortrait?.(true); };
  return (
    <div className="absolute inset-0 overflow-hidden bg-surface-2" aria-hidden>
      {!loaded && (
        <>
          <div className="absolute inset-0 scale-125 opacity-70 blur-2xl">
            <GameCover game={name} coverUrl={coverUrl} className="h-full w-full" rounded="rounded-none" fallbackVariant="plain" />
          </div>
          <div className={`absolute inset-x-0 ${className || "top-[14%]"}`}>
            <GameCover game={name} coverUrl={coverUrl} className="aspect-[460/215] w-full shadow-2xl" rounded="rounded-none" fallbackVariant="plain" />
          </div>
        </>
      )}
      {portrait && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={portrait} alt="" draggable={false} onLoad={ready} onError={() => onPortrait?.(false)}
          ref={el => { if (!el?.complete || loaded) return; if (el.naturalWidth > 0) ready(); else onPortrait?.(false); }}
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover object-top ${loaded ? "" : "opacity-0"}`} />
      )}
    </div>
  );
}

export function PersonAvatar({ name, image, className = "size-8 text-xs ring-2 ring-canvas" }: { name: string; image: string | null; className?: string }) {
  return image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={image} alt="" title={name} draggable={false} className={`${className} shrink-0 rounded-full bg-surface-3 object-cover`} />
  ) : (
    <span title={name} aria-hidden className={`${className} grid shrink-0 place-items-center rounded-full bg-surface-3 font-bold text-fg/85`}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Gesichter und Namen: „Gerda, Siltstorm und 2 weitere sind am Start“ */
function People({ card }: { card: DeckCard }) {
  if (card.kind === "game" && card.inPeople.length > 0) {
    const count = Math.max(card.inCount, card.inPeople.length);
    return (
      <div className="flex items-center gap-2.5">
        <span className="flex shrink-0 -space-x-2">{card.inPeople.slice(0, 3).map(p => <PersonAvatar key={p.id} name={p.name} image={p.image} />)}</span>
        <p className="min-w-0 text-sm leading-tight">
          <span className="line-clamp-2 font-bold text-fg">{peopleLabel(card.inPeople, count)}</span>
          <span className="font-semibold text-success">{count === 1 ? "ist" : "sind"} am Start</span>
          {card.wishCount > 0 && <span className="text-fg/75">, {card.wishCount} {card.wishCount === 1 ? "will" : "wollen"} es holen</span>}
        </p>
      </div>
    );
  }
  return (
    <p className="text-sm leading-snug text-fg/80">
      {card.kind === "game"
        ? card.wishCount > 0 ? `Noch niemand am Start, aber ${card.wishCount} ${card.wishCount === 1 ? "Mitglied will" : "Mitglieder wollen"} es holen.` : "Noch niemand am Start. Mach den Anfang!"
        : card.source === "steam_soon" || card.source === "upcoming"
          ? "Mit „Am Start“ sagst du: Ich hole es mir zum Release."
          : "Neu für uns. Mit „Am Start“ kommt es in unsere Liste."}
    </p>
  );
}

// ── Vorderseite ────────────────────────────────────────────────────────────────

/** Aussehen der drei Entscheidungen (Tönung beim Ziehen, Knöpfe, zuletzt gewischt) */
export const CHOICE: Record<SwipeStatus, { icon: typeof Check; label: string; text: string; tint: string; button: string; active: string }> = {
  out: { icon: X, label: "Nicht meins", text: "text-fg/80", tint: "bg-zinc-600", button: "border-fg/50 text-fg/85 hover:bg-line", active: "border-fg bg-fg text-canvas scale-110" },
  wish: { icon: Heart, label: "Will ich", text: "text-rose-300", tint: "bg-rose-600", button: "border-rose-400/80 text-rose-300 hover:bg-rose-500/15", active: "border-rose-400 bg-rose-400 text-canvas scale-110" },
  in: { icon: Check, label: "Am Start", text: "text-success", tint: "bg-emerald-600", button: "border-success/80 text-success hover:bg-success-soft", active: "border-success bg-success text-canvas scale-110" },
};

/** Wann es erscheint bzw. erschienen ist. null = unbekannt oder steht schon oben auf der Karte. */
function releaseFact(card: DeckCard, extras: CardExtras | null): { text: string; soon: boolean } | null {
  if (card.kind === "discover" && card.source === "upcoming" && card.releaseDate) return null;
  if (extras?.release) return { text: extras.release, soon: true };
  if (!card.releaseYear) return null;
  if (card.kind === "discover" && card.source === "steam_soon") return { text: `Erscheint ${card.releaseYear}`, soon: true };
  return { text: `Erschienen ${card.releaseYear}`, soon: false };
}

/** Farbe der Steam-Bewertung: positiv grün, ausgeglichen gelb, negativ rot */
const reviewTone = (score: number) => (score >= 7 ? "text-success" : score >= 5 ? "text-amber-300" : "text-rose-300");

/** Spielerzahl; Steam kennt keine Höchstzahl → die von IGDB nehmen (lädt mit den Zusatzinfos nach) */
function playersOf(f: DeckCard["fields"], extras: CardExtras | null): string | null {
  const igdb = f.maxPlayers === null ? extras?.players ?? null : null;
  return igdb ? formatPlayers(f.minPlayers ?? igdb.minPlayers, igdb.maxPlayers) : formatPlayers(f.minPlayers, f.maxPlayers);
}

function Price({ card }: { card: DeckCard }) {
  if (card.fields.isFree === true) return <span className="font-extrabold text-success">Kostenlos</span>;
  const price = formatPrice(card.priceCents, card.priceCurrency);
  if (!price) return null;
  const old = card.discountPercent > 0 && card.priceInitialCents !== null && card.priceCents !== null && card.priceInitialCents > card.priceCents
    ? formatPrice(card.priceInitialCents, card.priceCurrency) : null;
  return (
    <span className="flex flex-col items-end leading-tight short:flex-row-reverse short:items-center short:justify-end short:gap-2">
      {card.discountPercent > 0 && (
        <span className="flex items-center gap-1.5 text-xs">
          {old && <s className="text-fg/70">{old}</s>}
          <span className="rounded-md bg-rose-600 px-1.5 py-0.5 font-extrabold text-white">−{card.discountPercent} %</span>
        </span>
      )}
      <span className="text-lg font-extrabold text-fg">{price}</span>
    </span>
  );
}

export function CardFront({ card, hint, extras }: {
  card: DeckCard;
  /** Beim Ziehen: Richtung und Fortschritt (0–1) */
  hint: { status: SwipeStatus; progress: number } | null;
  extras: CardExtras | null;
}) {
  const deal = wishDeal(card);
  const f = card.fields;
  // Ohne Hochformat-Bild bliebe die Karte halb leer: dann Titelbild quer, Screenshots und mehr Beschreibung
  const portrait = posterUrl(card);
  const [portraitOk, setPortraitOk] = useState<boolean | null>(portrait ? null : false);
  const wide = portraitOk === false;
  const shots = wide ? (extras?.screenshots ?? []).slice(0, 2) : [];
  const release = releaseFact(card, extras);
  const modes = modeLabels(f);
  const players = playersOf(f, extras);
  const avg = card.kind === "game" && card.ratingCount >= MIN_RATINGS_FOR_AVERAGE ? averageRating(card.ratingSum, card.ratingCount) : null;
  const session = labelOf(SESSION_LENGTHS, f.sessionLength);
  const event = card.kind === "game" && card.nextEvent && card.reason !== "event" ? card.nextEvent : null;
  const reviews = extras?.reviews ?? null;

  // Höchstens fünf Angaben, das Wichtigste zuerst — alles Weitere steht auf der Rückseite
  const facts: { icon?: ReactNode; text: string; cls?: string }[] = [];
  const who = [modes[0], players].filter(Boolean).join(", ");
  if (who) facts.push({ icon: <Users className="size-3.5" />, text: who });
  const releaseChip = release && { icon: <Calendar className="size-3.5" />, text: release.text };
  if (releaseChip && release.soon) facts.push({ ...releaseChip, cls: "text-warning" });
  if (session) facts.push({ icon: <Clock className="size-3.5" />, text: session });
  if (reviews) facts.push({ icon: <ThumbsUp className="size-3.5" />, text: `${reviews.positivePercent} % positiv`, cls: reviewTone(reviews.score) });
  if (event) facts.push({ icon: <CalendarPlus className="size-3.5" />, text: `Event am ${fmtDate(event.startAt)}`, cls: "text-warning" });
  for (const b of subscriptionBadges(card.subscriptions)) facts.push({ icon: <Check className="size-3.5" />, text: b, cls: "text-success" });
  for (const g of card.playGenres.slice(0, 2)) facts.push({ text: PLAY_GENRES[g] });
  if (releaseChip && !release.soon) facts.push(releaseChip);

  const H = hint ? CHOICE[hint.status] : null;
  return (
    <div className="relative h-full [container-type:size] short:grid short:grid-cols-[1.1fr_1fr] short:bg-surface">
      <div className="absolute inset-0 short:relative short:inset-auto">
        <Poster name={card.name} coverUrl={card.coverUrl} portrait={portrait} onPortrait={setPortraitOk} className={wide ? "top-[14%] hidden short:block" : ""} />
        <div className="absolute inset-0 bg-[linear-gradient(transparent_35%,rgb(8_8_15/.88)_66%,#08080f)] short:bg-[linear-gradient(90deg,transparent_60%,var(--color-surface))]" />
      </div>

      <div className="absolute left-3 right-3 top-3 z-10 flex flex-wrap items-start gap-1.5 short:right-1/2">
        {card.drop && (
          <span className="flex items-center gap-1 rounded-full bg-orange-600 px-3 py-1 text-xs font-bold text-white"><Flame className="size-3.5" /> Drop der Woche</span>
        )}
        <span className="flex items-center gap-1.5 rounded-full bg-black/75 px-3 py-1 text-xs font-bold text-fg">
          {deal && <Heart className="size-3.5 text-rose-400" />}{deal ?? reasonLabel(card)}
        </span>
      </div>

      <div className="absolute inset-0 flex flex-col short:contents">
      {/* Bildfläche über dem Text: nimmt nur den freien Platz, die Screenshots schrumpfen zuerst.
          Auf niedrigen Karten (Handy) beginnt das Bild ganz oben unter dem Etikett, damit die Screenshots noch passen */}
      <div className="flex min-h-0 flex-1 flex-col justify-center overflow-hidden short:hidden [@container(min-height:34rem)]:pt-12" aria-hidden>
        {wide && (
          <>
            <GameCover game={card.name} coverUrl={card.coverUrl} className="aspect-[460/215] w-full shrink-0 shadow-2xl" rounded="rounded-none" fallbackVariant="plain" />
            {shots.length > 0 && (
              <div className="mt-1 flex min-h-0 gap-1">
                {shots.map(s => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={s.thumb} src={s.thumb} alt="" draggable={false} className="pointer-events-none aspect-video min-h-0 min-w-0 flex-1 bg-line object-cover" />
                ))}
              </div>
            )}
          </>
        )}
      </div>
      <div className="flex shrink-0 flex-col gap-2.5 p-4 short:static short:min-h-0 short:justify-center short:overflow-hidden short:pl-1">
        <div className="flex items-end gap-3 short:flex-col short:items-start short:gap-1.5">
          <h2 className={`min-w-0 flex-1 font-display font-extrabold leading-[1.05] tracking-tight text-fg line-clamp-3 short:flex-none short:line-clamp-2 ${card.name.length > 22 ? "text-2xl" : "text-3xl"} short:text-2xl`}>{card.name}</h2>
          <span className="shrink-0"><Price card={card} /></span>
        </div>
        {f.description && <p className={`text-sm leading-snug text-fg/85 ${wide ? "line-clamp-2 [@container(min-height:34rem)]:line-clamp-3" : "line-clamp-1"} short:line-clamp-2`}>{f.description}</p>}
        <People card={card} />
        {card.kind === "game" && card.tip && (
          <p className="line-clamp-2 text-xs text-orange-100">
            Empfohlen{card.tip.by ? ` von ${card.tip.by}` : ""}{card.tip.note ? `: „${card.tip.note}“` : ""}
          </p>
        )}
        <ul className="flex flex-wrap gap-1.5">
          {facts.slice(0, 5).map(x => (
            <li key={x.text} className={`flex items-center gap-1.5 rounded-full border border-fg/25 bg-black/50 px-2.5 py-1 text-xs font-semibold ${x.cls ?? "text-fg"}`}>{x.icon}{x.text}</li>
          ))}
          {avg !== null && <li className="flex items-center gap-1 rounded-full border border-fg/25 bg-black/50 px-2.5 py-1 text-xs font-semibold text-fg"><StarDisplay value={avg} className="size-3" /> {formatRating(avg)}</li>}
        </ul>
      </div>
      </div>

      {/* Beim Ziehen färbt sich die ganze Karte */}
      {hint && H && (
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <div className={`absolute inset-0 ${H.tint}`} style={{ opacity: hint.progress * 0.72 }} />
          <div className="absolute inset-x-0 top-[16%] flex flex-col items-center text-white" style={{ opacity: Math.min(1, hint.progress * 1.4), transform: `scale(${0.7 + hint.progress * 0.3})` }}>
            <H.icon className="size-20" />
            <p className="font-display text-3xl font-extrabold drop-shadow">{H.label}</p>
            <p className={`text-sm font-bold drop-shadow ${hint.progress >= 1 ? "" : "invisible"}`}>Loslassen zum Wählen</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Rückseite ──────────────────────────────────────────────────────────────────

export function CardBack({ card, extras, onClose, onRated, onGallery }: {
  card: DeckCard; extras: CardExtras | null; onClose: () => void; onRated: (rating: number | null) => void;
  onGallery: (shots: CardScreenshot[], start: number) => void;
}) {
  const [correcting, setCorrecting] = useState(false);
  const [fields, setFields] = useState(card.fields);
  const [rating, setRating] = useState(card.kind === "game" ? card.myRating : null);
  const [saving, setSaving] = useState(false);

  async function rate(next: number | null) {
    if (card.kind !== "game") return;
    const prev = rating;
    setRating(next);
    setSaving(true);
    try {
      const res = await fetch(`/api/games/${encodeURIComponent(card.slug)}/reaction`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Speichern fehlgeschlagen");
      onRated(next);
      toast.success(next ? "Bewertung gespeichert" : "Bewertung entfernt", { position: "top-center" });
    } catch (err) {
      setRating(prev);
      toast.error(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
    } finally {
      setSaving(false);
    }
  }

  // Antippen der Rückseite dreht zurück — außer auf Bedienelementen, beim Korrigieren oder beim Markieren von Text
  function onBackClick(e: React.MouseEvent) {
    if (correcting) return;
    if ((e.target as HTMLElement).closest("a, button, input, textarea, select, label, form, [role='radiogroup'], [role='slider']")) return;
    if (window.getSelection()?.toString()) return;
    onClose();
  }

  const store = storeLink(card);
  const shots = extras?.screenshots ?? [];
  const reviews = extras?.reviews ?? null;
  const platforms = fields.platforms.map(p => GAME_PLATFORMS[p]).join(", ");

  // Nur, was bekannt ist
  const facts: { icon: ReactNode; label: string; text: string | null }[] = [
    { icon: <Users className="size-4" />, label: "Mitspieler", text: [modeLabels(fields).join(", "), playersOf(fields, extras)].filter(Boolean).join(", ") || null },
    { icon: <Clock className="size-4" />, label: "Rundenlänge", text: labelOf(SESSION_LENGTHS, fields.sessionLength) },
    { icon: <Monitor className="size-4" />, label: "Plattformen", text: platforms ? `${platforms}${fields.crossplay ? " (Crossplay)" : ""}` : null },
    { icon: <Timer className="size-4" />, label: "Spieldauer", text: formatTimeToBeat(extras?.timeToBeat ?? null) },
    { icon: <Calendar className="size-4" />, label: "Erschienen", text: card.kind === "discover" && card.releaseDate ? `Erscheint am ${fmtDay(card.releaseDate)}` : extras?.release ? extras.release : card.releaseYear ? `Release ${card.releaseYear}` : null },
    { icon: <ThumbsUp className="size-4" />, label: "Steam-Bewertung", text: reviews ? `${reviews.label} (${reviews.positivePercent} % von ${formatCount(reviews.total)})` : null },
  ];
  const chips = [...card.playGenres.map(g => PLAY_GENRES[g]), ...fields.tags.map(t => GAME_TAGS[t]), ...subscriptionBadges(card.subscriptions)];

  return (
    <div className="flex h-full cursor-pointer flex-col bg-surface" onClick={onBackClick}>
      <div className="flex shrink-0 items-center gap-2 pl-4 pr-2 pt-2">
        <h2 className="min-w-0 flex-1 truncate font-display text-xl font-extrabold text-fg">{card.name}</h2>
        <button type="button" onClick={onClose} aria-label="Zurück zur Karte" className="grid size-11 shrink-0 place-items-center rounded-full text-fg/85 hover:bg-line"><X className="size-5" /></button>
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 pb-4 pt-1 text-sm">
        {correcting && card.kind === "game" ? (
          <CorrectFieldsForm slug={card.slug} current={fields} onDone={saved => { if (saved) setFields(saved); setCorrecting(false); }} />
        ) : (
          <>
            {fields.description && <p className="text-[0.95rem] leading-relaxed text-fg/90">{fields.description}</p>}

            {shots.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {shots.map((s, i) => (
                  <button key={s.thumb} type="button" onClick={() => onGallery(shots, i)} aria-label={`Screenshot ${i + 1} vergrößern`}
                    className={`overflow-hidden rounded-control bg-line focus-visible:ring-2 focus-visible:ring-primary ${i === 0 && shots.length % 2 === 1 ? "col-span-2" : ""}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={i === 0 ? s.full : s.thumb} alt="" loading="lazy" draggable={false} className="aspect-video w-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            {card.kind === "game" && card.inPeople.length > 0 && (
              <div className="space-y-2">
                <p className="font-bold text-success">{card.inCount} am Start</p>
                <div className="flex flex-wrap gap-1.5">
                  {card.inPeople.map(p => (
                    <span key={p.id} className="flex items-center gap-1.5 rounded-full bg-line pr-3 font-semibold text-fg/90"><PersonAvatar name={p.name} image={p.image} className="size-7 text-xs" />{p.name}</span>
                  ))}
                </div>
              </div>
            )}

            {facts.some(x => x.text) && (
              <ul className="space-y-2">
                {facts.filter(x => x.text).map(x => (
                  <li key={x.label} className="flex items-start gap-2.5 font-semibold text-fg/90" title={x.label}><span className="mt-0.5 shrink-0 text-muted">{x.icon}</span>{x.text}</li>
                ))}
              </ul>
            )}
            {chips.length > 0 && <div className="flex flex-wrap gap-1.5">{chips.map(c => <span key={c} className="rounded-full bg-line px-2.5 py-1 text-xs font-semibold text-fg/85">{c}</span>)}</div>}

            {card.kind === "game" && card.nextEvent && (
              <Link href={`/tournament/${card.nextEvent.id}`} className="flex items-center gap-2 rounded-control bg-warning-soft border border-warning/30 px-3 py-2 text-warning">
                <CalendarPlus className="w-4 h-4 shrink-0" />
                <span className="flex-1 truncate">{card.nextEvent.title} · {fmtDate(card.nextEvent.startAt)}</span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </Link>
            )}

            {card.kind === "game" && (
              <div className="space-y-1">
                <p className="font-bold text-fg">{rating ? "Deine Bewertung" : "Schon gespielt? Bewerte es"}</p>
                <StarRatingInput value={rating} onChange={rate} disabled={saving} size="md" />
              </div>
            )}

            {store && (
              <a href={store.href} target="_blank" rel="noreferrer" className="flex min-h-11 items-center justify-center gap-2 rounded-control border border-line-strong bg-surface-3 px-4 font-bold text-fg hover:border-primary/40">
                {store.label} <ExternalLink className="size-4" />
              </a>
            )}
            {card.kind === "game" && (
              <div className="flex flex-wrap items-center justify-between gap-x-3">
                <Link href={`/spiele/${card.slug}`} className="inline-flex min-h-10 items-center gap-0.5 font-bold text-primary-fg">Zur Spielseite <ChevronRight className="size-4" /></Link>
                <button type="button" onClick={() => setCorrecting(true)} className="inline-flex min-h-10 items-center gap-1.5 text-muted hover:text-fg"><Pencil className="size-3.5" /> Angaben korrigieren</button>
              </div>
            )}
            <p className="text-xs text-muted">{sourceDetail(card)}</p>
          </>
        )}
      </div>
    </div>
  );
}
