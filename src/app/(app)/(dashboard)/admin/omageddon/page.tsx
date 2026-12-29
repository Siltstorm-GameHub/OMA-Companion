import { Lightbulb, ThumbsDown, ThumbsUp } from "lucide-react";
import { requireRole } from "@/lib/roles";
import { HEROES, SCENARIOS, WEAPONS, type HeroId, type ScenarioId, type WeaponId } from "@/lib/omageddon/data";
import { ENDLESS_RUN } from "@/lib/omageddon/service";
import { listFeedback } from "@/lib/omageddon/feedback";
import OmageddonFeedbackReport, { type FeedbackEntry } from "@/components/omageddon/OmageddonFeedbackReport";

export const dynamic = "force-dynamic";

const LIMIT = 300;
const when = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });

/** Auswertung der Rückmeldungen, die Mitglieder nach einem Lauf in der Testversion von OMAgeddon geben */
export default async function AdminOmageddonPage() {
  await requireRole("admin");
  const { total, rows } = await listFeedback(LIMIT);
  const entries: FeedbackEntry[] = rows.map((r) => ({
    id: r.id, userId: r.userId, name: r.user.username ?? r.user.name ?? "Unbekannt", date: when.format(r.createdAt),
    likedTopics: r.likedTopics, liked: r.liked, dislikedTopics: r.dislikedTopics, disliked: r.disliked, ideas: r.ideas,
    run: `${r.scenario === ENDLESS_RUN ? "Endlos-Modus: " : r.scenario.startsWith("w:") ? "Kampagne aus der Werkstatt: " : r.scenario !== "haus" ? `${SCENARIOS[r.scenario as ScenarioId]?.name ?? "Unbekanntes Szenario"}: ` : ""}${HEROES[r.hero as HeroId]?.name ?? "Unbekannte Figur"}, ${WEAPONS[r.weapon as WeaponId]?.name ?? "unbekannte Waffe"}, ${r.danger && r.scenario !== ENDLESS_RUN ? `Stufe ${r.danger}, ` : ""}${r.scenario === ENDLESS_RUN ? `bis Welle ${r.wave}` : r.won ? (r.wave > (SCENARIOS[r.scenario as ScenarioId] ?? SCENARIOS.haus).waves.length ? `gewonnen, endlos bis Welle ${r.wave}` : "gewonnen") : `verloren in Welle ${r.wave}`}`,
    version: r.version,
  }));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-fg sm:text-2xl">OMAgeddon-Feedback</h1>
        <p className="mt-1 text-sm text-muted">
          Was Mitglieder nach einem Lauf in der Testversion antippen und schreiben. Nur Admins sehen diese Seite.
          {total > rows.length && ` Gezeigt werden die neuesten ${rows.length} von ${total} Rückmeldungen.`}
        </p>
      </div>
      <OmageddonFeedbackReport entries={entries} />
      <p className="flex flex-wrap gap-4 text-xs text-subtle">
        <span className="inline-flex items-center gap-1"><ThumbsUp size={12} /> gefallen</span>
        <span className="inline-flex items-center gap-1"><ThumbsDown size={12} /> nicht gefallen</span>
        <span className="inline-flex items-center gap-1"><Lightbulb size={12} /> Idee</span>
      </p>
    </div>
  );
}
