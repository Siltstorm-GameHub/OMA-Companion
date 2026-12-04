import Link from "next/link";
import RankedAvatar from "@/components/RankedAvatar";
import WanderpokalEmblem from "@/components/WanderpokalEmblem";
import ShareCardButton from "@/components/share/ShareCardButton";
import { getWanderpokal } from "@/lib/wanderpocal";
import type { EventWanderpokalInfo, WanderpokalPerson } from "@/lib/wanderpokal-event";

const DAY_MS = 24 * 3600_000;

function days(ms: number): string {
  const d = Math.floor(ms / DAY_MS);
  return d < 1 ? "weniger als einen Tag" : d === 1 ? "einen Tag" : `${d} Tage`;
}

function sinceText(iso: string | null): string | null {
  if (!iso) return null;
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS);
  return d < 1 ? "seit heute" : d === 1 ? "seit gestern" : `seit ${d} Tagen`;
}

function Names({ people }: { people: WanderpokalPerson[] }) {
  return (
    <>
      {people.map((p, i) => (
        <span key={p.id}>
          {i > 0 && (i === people.length - 1 ? " und " : ", ")}
          <Link href={`/profile/${p.id}`} className="font-semibold text-fg hover:text-primary-fg">{p.name}</Link>
        </span>
      ))}
    </>
  );
}

function Avatars({ people }: { people: WanderpokalPerson[] }) {
  return (
    <span className="inline-flex -space-x-1.5">
      {people.slice(0, 4).map(p => (
        <RankedAvatar key={p.id} userId={p.id} src={p.image} alt={p.name} rankPoints={p.rankPoints} size={28} />
      ))}
    </span>
  );
}

/**
 * Wanderpokal-Karte auf der Event-Seite. Vor dem Abschluss: "Hier geht's um den Wanderpokal …" mit
 * Titelverteidiger. Nach dem Abschluss: "Neuer Halter" bzw. "Titel verteidigt".
 */
export default function EventWanderpokalCard({ info, finished, series = false, eventId }: {
  info: EventWanderpokalInfo;
  finished: boolean;
  /** Für den Teilen-Knopf der Ergebnis-Karte ("Neuer Halter" / "Titel verteidigt"). */
  eventId?: string;
  /** Reihenseite: jeder Termin zählt einzeln, keine Anmelde-Hinweise. */
  series?: boolean;
}) {
  const def = getWanderpokal(info.trophy);
  if (!def) return null;
  const vitrine = <Link href="/leaderboard#pokalvitrine" className="text-xs text-primary-fg hover:underline">Zur Pokalvitrine</Link>;

  if (finished) {
    const o = info.outcome;
    if (!o) return null;
    const plural = o.winners.length > 1;
    const headline = o.kind === "defended" ? "Titel verteidigt!" : "Neuer Halter!";
    return (
      <section aria-label="Wanderpokal" className="mb-5 flex items-center gap-4 rounded-2xl border border-amber-500/35 bg-gradient-to-r from-amber-500/[0.12] to-transparent p-4">
        <WanderpokalEmblem trophy={def.key} size="lg" glow />
        <div className="min-w-0 space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-300">🏆 Wanderpokal {def.title} · {headline}</p>
          <p className="text-sm text-gray-300">
            {o.kind === "first" && <><Names people={o.winners} /> {plural ? "holen" : "holt"} sich den Wanderpokal – er war bisher noch nie vergeben.</>}
            {o.kind === "new" && <>
              <Names people={o.winners} /> {plural ? "nehmen" : "nimmt"} <Names people={o.previous} /> den Pokal ab.
              {o.previousHeldMs !== null && <>
                {" "}{o.previous.map(p => p.name).join(" und ")} {o.previous.length > 1 ? "hielten" : "hielt"} ihn {days(o.previousHeldMs)}
                {o.defenses > 0 && <> und {o.previous.length > 1 ? "verteidigten" : "verteidigte"} ihn {o.defenses === 1 ? "einmal" : `${o.defenses}\u2011mal`}</>}.
              </>}
            </>}
            {o.kind === "defended" && <>
              <Names people={o.winners} /> {plural ? "verteidigen" : "verteidigt"} den Wanderpokal – {o.defenses === 1 ? "zum ersten Mal" : `schon zum ${o.defenses}. Mal`}.
            </>}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Avatars people={o.winners} />{vitrine}
            {eventId && <ShareCardButton kind="wanderpokal" id={def.key} params={{ e: eventId }} size="sm" label="Teilen"
              text={`${o.winners.map(p => p.name).join(" und ")} – Wanderpokal ${def.title}:`} />}
          </div>
        </div>
      </section>
    );
  }

  const since = sinceText(info.heldSince);
  return (
    <section aria-label="Wanderpokal" className="mb-5 flex items-center gap-4 rounded-2xl border border-amber-500/25 bg-amber-500/[0.05] p-4">
      <WanderpokalEmblem trophy={def.key} size="md" />
      <div className="min-w-0 space-y-1.5">
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-300">{series ? <>🏆 Jeder Termin zählt für den Wanderpokal {def.title}</> : <>🏆 Hier geht&apos;s um den Wanderpokal {def.title}</>}</p>
        {info.holders.length > 0 ? (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm text-gray-300">
              <Avatars people={info.holders} />
              <span>
{info.holders.length > 1 ? "Halten den Pokal" : "Hält den Pokal"}: <Names people={info.holders} />
                <span className="text-gray-500"> · {since}{info.defenses > 0 ? ` · ${info.defenses}× verteidigt` : ""}</span>
              </span>
            </div>
            <p className="text-xs text-gray-500">
              {series
                ? "Wer einen Termin gewinnt, nimmt den Pokal mit."
                : info.holderPlays
                ? "Wer gewinnt, nimmt den Pokal mit – oder der Titel wird verteidigt."
                : <><Names people={info.holders} /> {info.holders.length > 1 ? "sind" : "ist"} nicht angemeldet – wer gewinnt, holt sich den Pokal.</>}
              {" "}{vitrine}
            </p>
          </>
        ) : (
          <p className="text-sm text-gray-400">Noch nie vergeben – wer {series ? "den nächsten Termin" : "dieses Event"} gewinnt, bekommt ihn zuerst. {vitrine}</p>
        )}
      </div>
    </section>
  );
}
