"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { buttonClasses } from "@/components/ui/button-styles";
import { FIELD_CLASSES } from "@/components/ui/field-styles";
import { Modal } from "@/components/ui/Modal";
import { ArrowDown, ArrowUp, Plus, Trash2, X } from "@/components/icons";
import { findMembers, STATUS_LABELS, postStatus } from "@/lib/content/plan";
import { OUTRO, type SeriesId } from "@/lib/content/series";
import { cleanLook, lookLabel, nativeLook, ownLook, withLook } from "@/lib/content/styles";
import { CAPTION_MAX, HASHTAGS_MAX, seriesById, SLIDES_MAX, slideText, TITLE_MAX, type ChannelId, type ContentSettings, type ContentSlide, type SlideText } from "@/lib/content/types";
import type { MemberOption } from "@/lib/content/service";
import { shrinkImage } from "@/lib/shrink-image";
import { contentApi, messageOf } from "./api";
import { ChannelPicker, FieldInput, input } from "./fields";
import ScaledSeries from "./ScaledSeries";
import StylePicker from "./StylePicker";
import type { ContentFormat } from "./kit";

interface Content { title: string; slides: ContentSlide[]; caption: string; hashtags: string; peopleIds: string[] }
interface EditorPost extends Content { id: string; series: SeriesId; episode: number | null; scheduledAt: string; assigneeId: string; approved: boolean; published: boolean; updatedAt: string; auto: boolean; instagram: boolean; channels: ChannelId[] }
interface Saved { updatedAt: string; approvedAt: string | null; publishedAt: string | null; episode: number | null; hashtags: string; title: string; instagram: boolean; channels: ChannelId[] }

const FORMATS: { key: ContentFormat; label: string }[] = [{ key: "post", label: "Beitrag 4:5" }, { key: "portrait", label: "Story 9:16" }];
function ImageField({ label, image, onChange, onBusy }: { label: string; image?: string; onChange: (url: string | undefined) => void; onBusy: (busy: boolean) => void }) {
  const [uploading, setUploading] = useState(false);
  async function upload(file: File) {
    setUploading(true); onBusy(true);
    try {
      const form = new FormData();
      form.append("file", await shrinkImage(file), file.name);
      form.append("kind", "story-image");
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.url) throw new Error(data?.error ?? "Hochladen fehlgeschlagen");
      onChange(data.url);
    } catch (err) { toast.error(messageOf(err)); }
    finally { setUploading(false); onBusy(false); }
  }
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold text-fg">{label}</legend>
      <div className="flex flex-wrap items-center gap-2">
        <label className={`inline-flex min-h-11 cursor-pointer items-center rounded-control border border-line bg-surface-2 px-4 text-sm font-semibold text-fg focus-within:border-primary hover:border-primary/50 ${uploading ? "pointer-events-none opacity-50" : ""}`}>
          {uploading ? "Lädt hoch …" : image ? "Bild ersetzen" : "Bild hochladen"}
          <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={uploading} onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
        </label>
        {image && <Button size="lg" variant="secondary" disabled={uploading} onClick={() => onChange(undefined)}>Bild entfernen</Button>}
      </div>
    </fieldset>
  );
}

/** Editor eines Beitrags. Die Felder kommen aus der Serienbeschreibung (lib/content/series.ts). */
export default function PostEditor({ post, instagramOn, nextEpisode, settings, members, names, admins }: {
  post: EditorPost;
  /** Instagram-Konto ist verbunden */
  instagramOn: boolean; nextEpisode: number; settings: ContentSettings; members: MemberOption[]; names: { id: string; names: string[] }[]; admins: { id: string; name: string }[];
}) {
  const router = useRouter();
  const def = seriesById(post.series)!;
  // Was automatisch auf Instagram geht, erscheint immer im Format 4:5
  const usual = (instagram: boolean): ContentFormat => (instagram ? "post" : def.format);
  const [c, setC] = useState<Content>({ title: post.title, slides: post.slides, caption: post.caption, hashtags: post.hashtags, peopleIds: post.peopleIds });
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(c));
  const [state, setState] = useState({ approved: post.approved, published: post.published, updatedAt: post.updatedAt, episode: post.episode });
  const [plan, setPlan] = useState({ scheduledAt: post.scheduledAt, assigneeId: post.assigneeId, instagram: post.instagram, channels: post.channels });
  const [savedPlan, setSavedPlan] = useState(plan);
  const [key, setKey] = useState(post.slides[0]?.key ?? "");
  const [format, setFormat] = useState<ContentFormat>(usual(post.instagram));
  const [busy, setBusy] = useState<string | null>(null);
  const [uploads, setUploads] = useState(0);
  const [auto, setAuto] = useState(post.auto);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const contentDirty = JSON.stringify(c) !== savedJson;
  const dirty = contentDirty || JSON.stringify(plan) !== JSON.stringify(savedPlan);
  const index = Math.max(0, c.slides.findIndex(s => s.key === key));
  const slide = c.slides[index];
  const layout = def.layouts.find(l => l.id === slide.layout)!;
  const look = cleanLook(slide) ?? nativeLook(post.series);
  const locked = state.published;
  const status = postStatus({ approvedAt: state.approved && !contentDirty, scheduledAt: plan.scheduledAt, publishedAt: state.published });
  const episode = state.episode ?? nextEpisode;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const byId = useMemo(() => new Map(members.map(m => [m.id, m])), [members]);
  const mentioned = useMemo(() => findMembers(`${c.title}\n${c.caption}\n${slideText(c.slides)}`, names).filter(id => !c.peopleIds.includes(id)), [c, names]);
  const missing = c.peopleIds.filter(id => !byId.get(id)?.consent);
  const nameOf = (id: string) => byId.get(id)?.name ?? "Gelöschtes Mitglied";

  const edit = (k: string, change: (s: ContentSlide) => ContentSlide) => setC(p => ({ ...p, slides: p.slides.map(s => (s.key === k ? change(s) : s)) }));
  const editRow = (i: number, change: (r: SlideText) => SlideText) => edit(slide.key, s => ({ ...s, rows: s.rows!.map((r, j) => (j === i ? change(r) : r)) }));
  const swap = <T,>(list: T[], i: number, by: number) => { const next = [...list]; [next[i], next[i + by]] = [next[i + by], next[i]]; return next; };

  function addSlide(layoutId: string) {
    const l = def.layouts.find(x => x.id === layoutId)!;
    const sample = def.start.find(s => s.layout === layoutId);
    let n = c.slides.length + 1;
    while (c.slides.some(s => s.key === `f${n}`)) n++;
    const slideNew: ContentSlide = {
      key: `f${n}`, layout: l.id, f: { ...Object.fromEntries(l.fields.map(f => [f.key, l.id === OUTRO.id ? "Zocken ohne Druck." : f.options?.[0].value ?? ""])), ...sample?.f },
      ...(l.rows ? { rows: (sample?.rows ?? Array.from({ length: l.rows.min }, () => Object.fromEntries(l.rows!.fields.map(f => [f.key, ""])))).map(r => ({ ...r })) } : {}),
    };
    // Neue Folien kommen vor das Schlussbild
    const at = c.slides.at(-1)?.layout === OUTRO.id ? c.slides.length - 1 : c.slides.length;
    setC(p => ({ ...p, slides: [...p.slides.slice(0, at), ...withLook([slideNew], ownLook(p.slides)), ...p.slides.slice(at)] }));
    setKey(slideNew.key);
  }

  async function send(what: string, extra: Record<string, unknown>, done: string): Promise<boolean> {
    setBusy(what);
    const sent = c, sentPlan = plan;
    try {
      const r = await contentApi<Saved>(`/${post.id}`, "PATCH", {
        updatedAt: state.updatedAt, ...(contentDirty ? sent : {}), ...(JSON.stringify(sentPlan) !== JSON.stringify(savedPlan) ? sentPlan : {}), ...extra,
      });
      const now = { ...sent, hashtags: r.hashtags, title: r.title };
      setC(cur => (cur === sent ? now : cur));
      setSavedJson(JSON.stringify(now));
      setSavedPlan(sentPlan);
      setState({ approved: !!r.approvedAt, published: !!r.publishedAt, updatedAt: r.updatedAt, episode: r.episode });
      toast.success(done);
      router.refresh();
      return true;
    } catch (err) { toast.error(messageOf(err)); return false; }
    finally { setBusy(null); }
  }

  async function stop() {
    if (!(await send("stop", { approved: false, scheduledAt: null }, "Gestoppt. Der Beitrag liegt jetzt als Entwurf ohne Termin im Plan."))) return;
    setAuto(false);
    const clear = (p: typeof plan) => ({ ...p, scheduledAt: "" });
    setPlan(clear); setSavedPlan(clear);
  }

  async function remove() {
    setBusy("delete");
    try { await contentApi(`/${post.id}`, "DELETE"); toast.success("Beitrag gelöscht"); router.push("/admin/redaktion"); router.refresh(); }
    catch (err) { toast.error(messageOf(err)); setBusy(null); }
  }

  const off = !!busy || uploads > 0;
  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <div>
          <p className="text-sm text-muted">{def.name} · {STATUS_LABELS[status]}</p>
          <h1 className="break-words text-2xl font-extrabold tracking-tight text-fg sm:text-3xl">{c.title || def.name}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="lg" loading={busy === "save"} disabled={!dirty || off} onClick={() => send("save", {}, "Gespeichert")}>Speichern</Button>
          {!locked && (state.approved && !contentDirty
            ? <Button size="lg" variant="secondary" loading={busy === "approve"} disabled={off} onClick={() => send("approve", { approved: false }, "Freigabe zurückgenommen")}>Freigabe zurücknehmen</Button>
            : <Button size="lg" variant="secondary" loading={busy === "approve"} disabled={off || missing.length > 0} onClick={() => send("approve", { approved: true }, plan.scheduledAt ? "Freigegeben und geplant" : "Freigegeben. Lege noch einen Termin fest.")}>Freigeben</Button>)}
          {!dirty && (state.approved || state.published) && <Link href={`/admin/redaktion/${post.id}/posten`} className={buttonClasses("secondary", "lg")}>Zum Posten</Link>}
          <Button size="lg" variant="ghost" disabled={off} onClick={() => setConfirmDelete(true)}>Löschen</Button>
          {dirty && <p className="text-sm text-muted">{contentDirty && state.approved ? "Mit dem Speichern erlischt die Freigabe." : "Noch nicht gespeichert"}</p>}
        </div>
        {locked && <p className="text-sm text-muted">Dieser Beitrag ist gepostet und darum gesperrt. Unter „Zum Posten“ kannst du das zurücknehmen.</p>}
        {auto && !dirty && (
          <div className="flex flex-wrap items-center gap-3 rounded-card border border-primary/40 bg-surface p-4">
            <p className="min-w-0 flex-1 text-sm text-fg"><strong>Vom Autopiloten geplant.</strong> Wenn du nichts tust, läuft er wie geplant. Änderst du Text oder Bild, gib ihn danach neu frei.</p>
            <Button size="lg" variant="secondary" loading={busy === "stop"} disabled={off} onClick={stop}>Stoppen</Button>
          </div>
        )}
      </header>

      <section aria-label="Planung" className="grid gap-3 rounded-card border border-line bg-surface p-4 sm:grid-cols-3">
        <label className="block space-y-1.5"><span className="text-sm font-semibold text-fg">Arbeitstitel</span>
          <input className={input} disabled={locked} maxLength={TITLE_MAX} value={c.title} onChange={e => setC({ ...c, title: e.target.value })} /></label>
        <label className="block space-y-1.5"><span className="text-sm font-semibold text-fg">Termin</span>
          <input type="datetime-local" className={input} disabled={locked} value={plan.scheduledAt} onChange={e => setPlan({ ...plan, scheduledAt: e.target.value })} /></label>
        <label className="block space-y-1.5"><span className="text-sm font-semibold text-fg">Wer postet</span>
          <select className={input} disabled={locked} value={plan.assigneeId} onChange={e => setPlan({ ...plan, assigneeId: e.target.value })}>
            {!admins.some(a => a.id === plan.assigneeId) && <option value={plan.assigneeId}>Kein Admin mehr</option>}
            {admins.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select></label>
        <div className="sm:col-span-3"><ChannelPicker disabled={locked} value={plan.channels} onChange={channels => { const instagram = plan.instagram && channels.includes("instagram"); setPlan({ ...plan, channels, instagram }); if (instagram !== plan.instagram) setFormat(usual(instagram)); }} /></div>
        {plan.channels.includes("instagram") && <label className="flex min-h-11 items-start gap-2 text-sm text-fg sm:col-span-3"><input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary)]" disabled={locked} checked={plan.instagram} onChange={e => { setPlan({ ...plan, instagram: e.target.checked }); setFormat(usual(e.target.checked)); }} />
          <span>Zum Termin automatisch auf Instagram posten <span className="block text-muted">{!instagramOn ? "Dafür muss unter „Autopilot“ das Instagram-Konto verbunden sein. Bis dahin bekommst du eine Erinnerung." : post.series === "entscheide" ? "Als normaler Beitrag, abgestimmt wird in den Kommentaren. Für eine Story mit Umfrage lass das Häkchen weg." : "Als normaler Beitrag im Format 4:5. Storys postest du selbst."}</span></span></label>}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <fieldset disabled={locked} className="min-w-0 space-y-6">
          <section aria-label="Folien" className="space-y-3">
            <ol className="flex gap-2 overflow-x-auto pb-1">
              {c.slides.map((s, i) => (
                <li key={s.key} className="w-20 shrink-0">
                  <button type="button" onClick={() => setKey(s.key)} aria-current={s.key === slide.key ? "true" : undefined} aria-label={`Folie ${i + 1}: ${def.layouts.find(l => l.id === s.layout)!.name}`}
                    className={`block w-full overflow-hidden rounded-control border-2 ${s.key === slide.key ? "border-primary" : "border-line"}`}>
                    <ScaledSeries series={post.series} slide={s} format="post" episode={episode} position={{ index: i, total: c.slides.length }} settings={settings} />
                  </button>
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label="Folie hinzufügen" className={`${input} !w-auto`} value="" disabled={c.slides.length >= SLIDES_MAX} onChange={e => { if (e.target.value) addSlide(e.target.value); }}>
                <option value="">Folie hinzufügen …</option>
                {def.layouts.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
              <Button size="lg" variant="secondary" disabled={index === 0} onClick={() => setC({ ...c, slides: swap(c.slides, index, -1) })}>Nach vorn</Button>
              <Button size="lg" variant="secondary" disabled={index === c.slides.length - 1} onClick={() => setC({ ...c, slides: swap(c.slides, index, 1) })}>Nach hinten</Button>
              <Button size="lg" variant="ghost" disabled={c.slides.length === 1} onClick={() => { setC({ ...c, slides: c.slides.filter(s => s.key !== slide.key) }); setKey(c.slides[index ? index - 1 : 1].key); }}>Folie entfernen</Button>
            </div>
          </section>

          <details className="rounded-card border border-line bg-surface p-4">
            <summary className="min-h-9 cursor-pointer text-lg font-bold text-fg">Design: {lookLabel(look)}</summary>
            <div className="mt-3 space-y-4">
              <p className="text-sm text-muted">Gilt für alle Folien dieses Beitrags. Die Vorlage bleibt, wie sie ist.</p>
              <StylePicker series={post.series} slide={slide.layout === OUTRO.id ? c.slides[0] : slide} value={look} onChange={l => setC(p => ({ ...p, slides: withLook(p.slides, l) }))} settings={settings} />
            </div>
          </details>

          <section aria-labelledby="folie" className="space-y-4 rounded-card border border-line bg-surface p-4">
            <h2 id="folie" className="text-lg font-bold text-fg">{layout.name}</h2>
            {layout.image && <ImageField key={slide.key} label={layout.image} image={slide.image} onBusy={b => setUploads(n => n + (b ? 1 : -1))} onChange={image => edit(slide.key, s => ({ ...s, image }))} />}
            <div className="grid gap-4 sm:grid-cols-2">
              {layout.fields.map(f => <div key={f.key} className={f.multiline ? "sm:col-span-2" : ""}><FieldInput field={f} value={slide.f[f.key] ?? ""} onChange={v => edit(slide.key, s => ({ ...s, f: { ...s.f, [f.key]: v } }))} /></div>)}
            </div>
            {layout.rows && slide.rows && (
              <ol className="space-y-3">
                {slide.rows.map((r, i) => (
                  <li key={i} className="space-y-3 rounded-control bg-surface-2 p-3">
                    <div className="flex items-center gap-1">
                      <span className="flex-1 text-sm font-semibold text-muted">{layout.rows!.label.split(" (")[0]} {i + 1}</span>
                      <Button size="lg" variant="ghost" className="w-11 px-0" aria-label={`Eintrag ${i + 1} nach oben`} disabled={i === 0} icon={<ArrowUp className="size-4" />} onClick={() => edit(slide.key, s => ({ ...s, rows: swap(s.rows!, i, -1) }))} />
                      <Button size="lg" variant="ghost" className="w-11 px-0" aria-label={`Eintrag ${i + 1} nach unten`} disabled={i === slide.rows!.length - 1} icon={<ArrowDown className="size-4" />} onClick={() => edit(slide.key, s => ({ ...s, rows: swap(s.rows!, i, 1) }))} />
                      <Button size="lg" variant="ghost" className="w-11 px-0" aria-label={`Eintrag ${i + 1} entfernen`} disabled={slide.rows!.length <= layout.rows!.min} icon={<Trash2 className="size-4" />} onClick={() => edit(slide.key, s => ({ ...s, rows: s.rows!.filter((_, j) => j !== i) }))} />
                    </div>
                    {layout.rows!.image && <ImageField label="Bild" image={r.image} onBusy={b => setUploads(n => n + (b ? 1 : -1))} onChange={image => editRow(i, x => { const { image: _old, ...rest } = x; void _old; return image ? { ...rest, image } : rest; })} />}
                    <div className="grid gap-3 sm:grid-cols-2">{layout.rows!.fields.map(f => <div key={f.key} className={f.multiline ? "sm:col-span-2" : ""}><FieldInput field={f} value={r[f.key] ?? ""} onChange={v => editRow(i, x => ({ ...x, [f.key]: v }))} /></div>)}</div>
                  </li>
                ))}
                {slide.rows.length < layout.rows.max && <li><Button size="lg" variant="secondary" icon={<Plus className="size-4" />} onClick={() => edit(slide.key, s => ({ ...s, rows: [...s.rows!, Object.fromEntries(layout.rows!.fields.map(f => [f.key, ""]))] }))}>Eintrag hinzufügen</Button></li>}
              </ol>
            )}
            {(layout.image || layout.rows?.image) && <p className="text-sm text-muted">Nimm eigene Fotos und Screenshots. Bilder aus dem Netz gehören meist jemandem, und bei Spielszenen gelten die Regeln des Herstellers.</p>}
          </section>

          <section aria-labelledby="text" className="space-y-4 rounded-card border border-line bg-surface p-4">
            <h2 id="text" className="text-lg font-bold text-fg">Begleittext</h2>
            <label className="block space-y-1.5"><span className="text-sm font-semibold text-fg">Text</span>
              <textarea className={`${FIELD_CLASSES} py-2.5`} rows={4} maxLength={CAPTION_MAX} value={c.caption} onChange={e => setC({ ...c, caption: e.target.value })} /></label>
            <label className="block space-y-1.5"><span className="text-sm font-semibold text-fg">Hashtags</span>
              <input className={input} maxLength={HASHTAGS_MAX} value={c.hashtags} onChange={e => setC({ ...c, hashtags: e.target.value })} /></label>
          </section>

          <section aria-labelledby="personen" className="space-y-3 rounded-card border border-line bg-surface p-4">
            <h2 id="personen" className="text-lg font-bold text-fg">Wer ist zu sehen oder wird genannt?</h2>
            <p className="text-sm text-muted">Trag alle Mitglieder ein, die man auf Bildern erkennt oder deren Name vorkommt. Ohne ihre Einwilligung (Profil → Einstellungen → Teilen) lässt sich der Beitrag nicht freigeben.</p>
            {c.peopleIds.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {c.peopleIds.map(id => (
                  <li key={id} className={`inline-flex min-h-11 items-center gap-1 rounded-control border pl-3 text-sm font-semibold ${byId.get(id)?.consent ? "border-line bg-surface-2 text-fg" : "border-danger/40 bg-danger-soft text-danger"}`}>
                    {nameOf(id)}{!byId.get(id)?.consent && " · keine Einwilligung"}
                    <button type="button" aria-label={`${nameOf(id)} entfernen`} onClick={() => setC({ ...c, peopleIds: c.peopleIds.filter(x => x !== id) })} className="grid size-11 place-items-center"><X className="size-4" /></button>
                  </li>
                ))}
              </ul>
            )}
            <select aria-label="Mitglied hinzufügen" className={input} value="" onChange={e => { if (e.target.value) setC({ ...c, peopleIds: [...c.peopleIds, e.target.value] }); }}>
              <option value="">Mitglied hinzufügen …</option>
              {members.filter(m => !c.peopleIds.includes(m.id)).map(m => <option key={m.id} value={m.id}>{m.name}{m.consent ? "" : " (keine Einwilligung)"}</option>)}
            </select>
            {mentioned.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-sm text-fg">
                <span>Im Text gefunden, ist das Mitglied gemeint?</span>
                {mentioned.map(id => <Button key={id} variant="secondary" size="lg" onClick={() => setC({ ...c, peopleIds: [...c.peopleIds, id] })}>{nameOf(id)} eintragen</Button>)}
              </div>
            )}
          </section>
        </fieldset>

        <aside aria-label="Vorschau" className="order-first space-y-3 lg:order-none lg:sticky lg:top-20 lg:self-start">
          <div role="radiogroup" aria-label="Format der Vorschau" className="flex w-fit gap-1 rounded-control border border-line bg-surface-2 p-1">
            {FORMATS.map(f => (
              <button key={f.key} type="button" role="radio" aria-checked={format === f.key} onClick={() => setFormat(f.key)}
                className={`min-h-10 rounded-control px-3 text-sm font-semibold ${format === f.key ? "bg-primary text-primary-ink" : "text-muted hover:text-fg"}`}>{f.label}</button>
            ))}
          </div>
          <div className="mx-auto max-w-72 overflow-hidden rounded-card border border-line lg:max-w-none">
            <ScaledSeries series={post.series} slide={slide} format={format} episode={episode} position={{ index, total: c.slides.length }} settings={settings} />
          </div>
        </aside>
      </div>

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Beitrag löschen?" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-muted">„{c.title}“ wird mit seinen hochgeladenen Bildern endgültig gelöscht.{state.published ? " Auf euren Kanälen bleibt er stehen." : ""}</p>
          <div className="flex justify-end gap-2"><Button size="lg" variant="ghost" onClick={() => setConfirmDelete(false)}>Abbrechen</Button><Button size="lg" variant="danger" loading={busy === "delete"} onClick={remove}>Löschen</Button></div>
        </div>
      </Modal>
    </div>
  );
}
