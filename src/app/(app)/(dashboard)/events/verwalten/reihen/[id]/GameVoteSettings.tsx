"use client";

// Spielwahl-Einstellungen einer Eventreihe (lib/game-vote): Ein/aus, wann die Abstimmung beginnt und endet,
// Kandidaten, Ausschluss der letzten Spiele, Münzen fürs Abstimmen. Dazu: Spielwahl für schon angelegte
// kommende Termine nachträglich starten.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { type GameVoteConfig } from "@/lib/game-vote/rules";
import GameVoteFields from "@/components/GameVoteFields";
import GenrePlanEditor, { type PlanTerm } from "@/components/GenrePlanEditor";
import type { GenrePlan } from "@/lib/game-vote/genre-plan";
import type { EventGenre } from "@prisma/client";

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });

export default function GameVoteSettings({ seriesId, initial, fixedGame, upcoming, squadName, genrePlan, planTerms, seriesGenre }: {
  seriesId: string;
  initial: GameVoteConfig;
  fixedGame: string | null;
  /** Kommende Termine ohne Spielwahl */
  upcoming: { id: string; title: string; startAt: string; game: string | null }[];
  squadName: string | null;
  genrePlan: GenrePlan;
  planTerms: PlanTerm[];
  seriesGenre: EventGenre | null;
}) {
  const router = useRouter();
  const [cfg, setCfg] = useState<GameVoteConfig>(initial);
  const [saving, setSaving] = useState(false);
  const [plan, setPlan] = useState<GenrePlan>(genrePlan);
  const set = <K extends keyof GameVoteConfig>(k: K, v: GameVoteConfig[K]) => setCfg(c => ({ ...c, [k]: v }));

  async function request(method: "PATCH" | "POST", body: unknown) {
    const res = await fetch(`/api/admin/event-series/${seriesId}/game-vote`, {
      method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error ?? "Fehlgeschlagen");
    return data;
  }

  async function save() {
    setSaving(true);
    try {
      const data = await request("PATCH", { ...cfg, genrePlan: plan });
      setCfg(data.config);
      if (data.genrePlan) setPlan(data.genrePlan);
      const rebuilt = data.applied?.rebuilt ?? 0;
      toast.success(rebuilt > 0
        ? `Spielwahl-Einstellungen gespeichert — ${rebuilt === 1 ? "eine noch nicht geöffnete Wahl wurde" : `${rebuilt} noch nicht geöffnete Wahlen wurden`} mit den neuen Genres neu zusammengestellt`
        : "Spielwahl-Einstellungen gespeichert");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
    } finally {
      setSaving(false);
    }
  }

  async function start(eventId: string) {
    setSaving(true);
    try {
      const data = await request("POST", { eventId });
      toast.success(data.shortened ? "Spielwahl gestartet — Zeitfenster wurde verkürzt, der Termin ist bald" : "Spielwahl gestartet");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Starten fehlgeschlagen");
    } finally {
      setSaving(false);
    }
  }

  return (
    // Steht im Reiter "Allgemein" in einem Abschnitt (Section, "Wirkt sofort") — eigener Speichern-Knopf
    <div className="space-y-4">
      <div>
        <p className="text-xs text-muted max-w-2xl">
          Mitglieder wählen das Spiel jedes Termins: Beim Anlegen des nächsten Termins entsteht ein Platzhalter ohne Spiel und eine
          Abstimmung mit Kandidaten aus der Spieleliste (nach Passt-Wert, Platz 2 und 3 der letzten Wahl sind wieder dabei). Wer
          abstimmt, ist automatisch als Mitspieler angemeldet. Nach der Wahl legt ein Mod die Regeln fest — erst dann kann ausgelost werden.
          {squadName && <> Abstimmen dürfen nur Mitglieder von {squadName}.</>}
        </p>
      </div>

      <label className="flex items-center gap-2 text-sm text-fg">
        <input type="checkbox" checked={cfg.enabled} onChange={e => set("enabled", e.target.checked)} />
        Spiel per Abstimmung wählen lassen
      </label>
      {cfg.enabled && fixedGame && (
        <p className="text-xs text-amber-200">Das feste Spiel „{fixedGame}“ wird für neue Termine ignoriert, solange die Spielwahl an ist.</p>
      )}

      {cfg.enabled && <GameVoteFields value={cfg} onChange={setCfg} />}
      {cfg.enabled && (
        <div className="space-y-2 border-t border-line pt-3">
          <p className="text-sm font-medium text-fg">Genres je Termin</p>
          <GenrePlanEditor terms={planTerms} value={plan} onChange={setPlan} seriesGenre={seriesGenre} />
        </div>
      )}
      <Button size="sm" onClick={save} disabled={saving}>Speichern</Button>

      {initial.enabled && upcoming.length > 0 && (
        <div className="border-t border-line pt-3 space-y-2">
          <p className="text-xs text-muted">Kommende Termine ohne Spielwahl:</p>
          {upcoming.map(e => (
            <div key={e.id} className="flex items-center gap-3 text-xs">
              <span className="flex-1 min-w-0 truncate text-fg">{e.title} <span className="text-subtle">· {fmt(e.startAt)}{e.game ? ` · ${e.game}` : ""}</span></span>
              <Button size="sm" variant="ghost" disabled={saving} onClick={() => start(e.id)}>Spielwahl starten</Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
