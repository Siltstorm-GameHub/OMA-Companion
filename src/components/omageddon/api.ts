// OMAgeddon — die zwei Anfragen je Lauf (starten und einreichen) und die freiwillige Rückmeldung

import { GAME_VERSION } from "@/lib/omageddon/data";
import type { FeedbackDraft } from "@/lib/omageddon/feedback-shared";
import type { FinishedRun, StartedRun } from "@/lib/omageddon/service";

export type Result<T> = { ok: true; data: T } | { ok: false; error: string; retry: boolean };

async function post<T>(url: string, body: object): Promise<Result<T>> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, version: GAME_VERSION }) });
    const data = await res.json().catch(() => null);
    if (res.ok && data) return { ok: true, data: data as T };
    // Nach einer neuen Anmeldung (401) oder einer Serverstörung lohnt ein zweiter Versuch
    return { ok: false, error: data?.error ?? "Der Server antwortet gerade nicht.", retry: res.status === 401 || res.status >= 500 };
  } catch {
    return { ok: false, error: "Keine Verbindung zum Server.", retry: true };
  }
}

export const startRun = (hero: string, weapon: string) => post<StartedRun>("/api/omageddon/runs", { hero, weapon });
export const submitRun = (runId: string, inputs: number[], frames: number) => post<FinishedRun>(`/api/omageddon/runs/${runId}`, { inputs, frames });
export const sendFeedback = (f: FeedbackDraft & { runId: string; wave: number; won: boolean }) => post<{ ok: true }>("/api/omageddon/feedback", f);
