"use client";
// Meldefrist einer Challenge (lib/report-grace.ts): bis wann Teilnehmer nach dem Ende noch Ergebnisse melden
// dürfen. Gemeinsam für Assistent, Event-Einstellungen und Terminplanung einer Challenge-Reihe.

import { GRACE_UNTIL_DONE, MAX_REPORT_GRACE_HOURS, REPORT_GRACE_HOURS, reportGraceLabel } from "@/lib/report-grace";
import { formatBerlinDateTime } from "@/lib/time";

const fieldCls = "w-full rounded-control px-3 py-2 text-sm text-fg outline-none bg-surface-2 border border-line focus:border-primary/50 transition-colors";

export default function ReportGraceField({ value, onChange, endAt = null, inherited, perRound = false }: {
  /** Stunden nach dem Ende, null = keine eigene Angabe (Reihe bzw. bis zum Abschluss), -1 = bis zum Abschluss */
  value: number | null;
  onChange: (next: number | null) => void;
  /** Ende des Events — damit der genaue Zeitpunkt dabeisteht */
  endAt?: Date | null;
  /** Runde einer Challenge-Reihe: Frist der Reihe (null = bis zum Abschluss). Nicht gesetzt = keine Reihe */
  inherited?: number | null;
  /** Einstellung der Reihe: gilt für jede Runde */
  perRound?: boolean;
}) {
  const inSeries = inherited !== undefined;
  const effective = value ?? inherited ?? null;
  const untilDone = effective == null || effective < 0;
  const deadline = endAt ? new Date(endAt.getTime() + (untilDone ? MAX_REPORT_GRACE_HOURS : effective) * 3600_000) : null;
  const deadlineText = deadline ? `${formatBerlinDateTime(deadline, { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })} Uhr` : "";
  const hours = value != null && value >= 0 && !REPORT_GRACE_HOURS.includes(value)
    ? [...REPORT_GRACE_HOURS, value].sort((a, b) => a - b) : REPORT_GRACE_HOURS;
  // Ohne Reihe bedeuten null und -1 dasselbe
  const selected = value == null || (!inSeries && value < 0) ? "" : String(value);
  return (
    <label className="block">
      <span className="text-xs text-subtle mb-1 block">Ergebnisse melden bis</span>
      <select value={selected} className={fieldCls} onChange={e => onChange(e.target.value === "" ? null : Number(e.target.value))}>
        <option value="">{inSeries ? `Wie die Reihe (${reportGraceLabel(inherited)})` : reportGraceLabel(null)}</option>
        {inSeries && <option value={GRACE_UNTIL_DONE}>{reportGraceLabel(GRACE_UNTIL_DONE)}</option>}
        {hours.map(h => <option key={h} value={h}>{reportGraceLabel(h)}</option>)}
      </select>
      <span className="text-xs text-subtle mt-1 block">
        {untilDone
          ? `Teilnehmer können Ergebnisse nachreichen und nachträglich einsteigen, bis ${perRound || inSeries ? "die Runde" : "die Challenge"} abgeschlossen wird, spätestens bis ${deadlineText || "5 Tage nach dem Ende"}.`
          : `${deadlineText ? `Frist: ${deadlineText}. ` : ""}Danach können Teilnehmer nichts mehr melden und nicht mehr einsteigen. Du selbst kannst weiter Ergebnisse eintragen.`}
        {perRound && " Gilt für jede Runde, einzelne Runden können abweichen."}
      </span>
    </label>
  );
}
