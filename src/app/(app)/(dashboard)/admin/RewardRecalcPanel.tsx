"use client";
// Admin: Rang-Punkte rückwirkend nach dem festen Belohnungssystem neu berechnen (/api/admin/reward-recalc).
// Ablauf: Backup → Probelauf (Vorschau) → Ausführen mit Bestätigung → Protokoll.

import { Fragment, useState } from "react";
import type { RecalcDetailLine } from "@/lib/reward-recalc";
import RecalcDetailList from "@/components/RecalcDetailList";
import { toast } from "sonner";
import { RefreshCw } from "@/components/icons";

type Preview = {
  since: string;
  users: { id: string; name: string; before: number; after: number; delta: number }[];
  sources: { kind: "event" | "series" | "blocks" | "legacy" | "rest"; id: string; title: string; delta: Record<string, number> }[];
  skipped: { id: string; title: string; why: string }[];
  blocksCoins: { season: string; userIds: string[] }[];
  legacy?: { eventCount: number; seriesCount: number; oldTotal: number; newTotal: number };
  userDetails?: Record<string, RecalcDetailLine[]>;
  categoryFixes?: { id: string; title: string; seriesName: string; changes: string[]; completed: boolean }[];
  eventCount: number;
  seriesCount: number;
};
type Run = { appliedAt: string; users: Preview["users"]; userDetails?: Preview["userDetails"] };

const KIND_LABEL = { event: "Event", series: "Reihe", blocks: "OMA Blocks", legacy: "Übernahme", rest: "Rest" } as const;

function signed(n: number) {
  return n > 0 ? `+${n}` : String(n);
}

export default function RewardRecalcPanel() {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [runs, setRuns] = useState<Run[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  /** Aufgeklappte Aufschlüsselung im Probelauf (User-ID) */
  const [openUser, setOpenUser] = useState<string | null>(null);

  async function loadPreview() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/reward-recalc");
      if (!res.ok) { toast.error("Probelauf fehlgeschlagen"); return; }
      setPreview(await res.json());
    } catch { toast.error("Netzwerkfehler"); } finally { setLoading(false); }
  }

  async function loadLog() {
    const res = await fetch("/api/admin/reward-recalc?log=1").catch(() => null);
    if (res?.ok) setRuns((await res.json()).runs);
  }

  async function apply() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/reward-recalc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: confirmText.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(data.error ?? "Neuberechnung fehlgeschlagen"); return; }
      toast.success(`Neuberechnung gebucht: ${data.changed} User geändert${data.categoryFixed ? `, ${data.categoryFixed} Reihen-Termine angeglichen` : ""}`);
      setConfirmText("");
      setPreview(null);
      await loadLog();
    } catch { toast.error("Netzwerkfehler"); } finally { setLoading(false); }
  }

  const changed = preview?.users.filter(u => u.delta !== 0) ?? [];
  const blocksCoinCount = preview?.blocksCoins.reduce((n, b) => n + b.userIds.length, 0) ?? 0;
  const categoryFixes = preview?.categoryFixes ?? [];

  return (
    <div className="glass card-shine rounded-2xl p-4 border border-amber-500/15 space-y-3">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0 mt-0.5">
          <RefreshCw className="w-4 h-4 text-amber-400" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white">Rang-Punkte neu berechnen (neues Belohnungssystem)</p>
          <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">
            Rechnet alle abgeschlossenen Events, Reihen-Abschlüsse und OMA-Blocks-Monate seit dem Reset nach den festen
            Regeln neu — dazu die Termine der behaltenen Reihen vor dem Reset, deren Rang-Punkte beim Reset übernommen wurden
            (Korrektur „Neuberechnung Übernahme vor Reset 1.0“). Rang-Punkte, die keinem Termin, Reihen-Abschluss oder
            OMA-Blocks-Monat zuzuordnen sind (auch frühere Admin-Korrekturen), fallen komplett weg — danach hat jeder genau die
            Summe seiner zugeordneten Quellen. Münzen bleiben unverändert (nur fehlende Blocks-Teilnahme-Münzen werden nachgezahlt). Jeder betroffene User bekommt eine Korrekturbuchung „Neuberechnung neues Belohnungssystem“.
            <strong className="text-amber-300"> Vorher das Backup oben herunterladen.</strong>
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={loadPreview} disabled={loading}
              className="text-xs px-3 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/15 text-amber-300 border border-amber-500/20 font-medium disabled:opacity-50 max-lg:min-h-10">
              {loading && !preview ? "Rechne…" : "Probelauf starten"}
            </button>
            <button type="button" onClick={loadLog}
              className="text-xs px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 border border-white/10 font-medium max-lg:min-h-10">
              Protokoll anzeigen
            </button>
          </div>
        </div>
      </div>

      {preview && (
        <div className="space-y-3 text-xs">
          <p className="text-gray-400">
            Seit {new Date(preview.since).toLocaleDateString("de-DE")}: {preview.eventCount} Events, {preview.seriesCount} Reihen geprüft.
            {" "}<strong className="text-white">{changed.length} User</strong> ändern sich
            {blocksCoinCount > 0 && <>, {blocksCoinCount}× Blocks-Teilnahme-Münzen werden nachgezahlt</>}.
          </p>
          {preview.legacy && (preview.legacy.eventCount > 0 || preview.legacy.oldTotal !== 0) && (
            <p className="text-gray-400">
              Übernahme vor dem Reset: {preview.legacy.eventCount} Alt-Termine und {preview.legacy.seriesCount} Reihen-Abschlüsse geprüft —
              bisher <strong className="text-white">{preview.legacy.oldTotal}</strong> Rang-Punkte übernommen,
              nach den festen Regeln <strong className="text-white">{preview.legacy.newTotal}</strong>.
            </p>
          )}
          {categoryFixes.length > 0 && (
            <details className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-2 py-1.5">
              <summary className="cursor-pointer text-amber-200">
                {categoryFixes.length} Reihen-Termine mit abweichendem Eventtyp — werden beim Ausführen an ihre Reihe angeglichen
              </summary>
              <ul className="mt-1 space-y-0.5 text-gray-400">
                {categoryFixes.map(f => (
                  <li key={f.id}>
                    {f.seriesName} · {f.title}: {f.changes.join(", ")}{f.completed && <span className="text-gray-500"> (abgeschlossen)</span>}
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-gray-500">
                Die Belohnungen rechnen schon mit dem Typ der Reihe. Rang-Punkte bucht diese Neuberechnung; fehlende Münzen
                (z.B. Special-Bonus) bucht „Ergebnisse bestätigen“ beim jeweiligen Termin.
              </p>
            </details>
          )}
          {preview.skipped.length > 0 && (
            <p className="text-amber-200/80">
              Übersprungen ({preview.skipped.length}): {preview.skipped.map(s => `${s.title} – ${s.why}`).join("; ")}
            </p>
          )}
          {changed.length > 0 && (
            <div className="max-h-72 overflow-auto rounded-lg border border-white/10">
              <table className="w-full text-left">
                <thead className="text-gray-500 sticky top-0 bg-black/60">
                  <tr><th className="px-2 py-1">User</th><th className="px-2 py-1 text-right">Vorher</th><th className="px-2 py-1 text-right">Änderung</th><th className="px-2 py-1 text-right">Nachher</th></tr>
                </thead>
                <tbody>
                  {changed.map(u => (
                    <Fragment key={u.id}>
                    <tr className="border-t border-white/5 cursor-pointer hover:bg-white/5" onClick={() => setOpenUser(openUser === u.id ? null : u.id)}
                      title="Aufschlüsselung anzeigen">
                      <td className="px-2 py-1 text-gray-200">{openUser === u.id ? "▾" : "▸"} {u.name}</td>
                      <td className="px-2 py-1 text-right tabular-nums">{u.before}</td>
                      <td className={`px-2 py-1 text-right tabular-nums ${u.delta > 0 ? "text-emerald-400" : "text-red-400"}`}>{signed(u.delta)}</td>
                      <td className="px-2 py-1 text-right tabular-nums text-white">{u.after}</td>
                    </tr>
                    {openUser === u.id && (
                      <tr className="bg-black/20">
                        <td colSpan={4} className="px-3 py-2">
                          <RecalcDetailList lines={preview.userDetails?.[u.id] ?? []} />
                        </td>
                      </tr>
                    )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {preview.sources.length > 0 && (
            <details>
              <summary className="cursor-pointer text-gray-400">Änderungen je Quelle ({preview.sources.length})</summary>
              <ul className="mt-1 space-y-0.5 text-gray-400">
                {preview.sources.map(s => {
                  const sum = Object.values(s.delta).reduce((a, b) => a + b, 0);
                  return (
                    <li key={`${s.kind}-${s.id}`}>
                      {KIND_LABEL[s.kind]}: {s.title} — {Object.keys(s.delta).length} User, zusammen {signed(sum)} Rang-Punkte
                    </li>
                  );
                })}
              </ul>
            </details>
          )}
          {(changed.length > 0 || blocksCoinCount > 0 || categoryFixes.length > 0) && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input value={confirmText} onChange={e => setConfirmText(e.target.value)} placeholder="NEUBERECHNEN eingeben"
                className="rounded-lg bg-black/30 border border-white/10 px-2 py-1.5 text-xs text-white w-48" />
              <button type="button" onClick={apply} disabled={loading || confirmText.trim() !== "NEUBERECHNEN"}
                className="text-xs px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30 font-medium disabled:opacity-40 max-lg:min-h-10">
                {loading ? "Bucht…" : "Jetzt ausführen"}
              </button>
              <span className="text-gray-500">Rechnet beim Ausführen noch einmal frisch. Zeile anklicken = Aufschlüsselung.</span>
            </div>
          )}
        </div>
      )}

      {runs && (
        <div className="text-xs space-y-1">
          {runs.length === 0 ? <p className="text-gray-500">Noch keine Neuberechnung ausgeführt.</p> : runs.map(r => (
            <details key={r.appliedAt}>
              <summary className="cursor-pointer text-gray-300">
                {new Date(r.appliedAt).toLocaleString("de-DE")} — {r.users.filter(u => u.delta !== 0).length} User geändert
              </summary>
              <ul className="mt-1 pl-3 text-gray-400">
                {r.users.filter(u => u.delta !== 0).map(u => (
                  <li key={u.id}>
                    {r.userDetails?.[u.id]?.length ? (
                      <details>
                        <summary className="cursor-pointer">{u.name}: {u.before} → {u.after} ({signed(u.delta)})</summary>
                        <div className="py-1"><RecalcDetailList lines={r.userDetails[u.id]} /></div>
                      </details>
                    ) : <>{u.name}: {u.before} → {u.after} ({signed(u.delta)})</>}
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
