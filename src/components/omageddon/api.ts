// OMAgeddon — die zwei Anfragen je Lauf (starten und einreichen) und die freiwillige Rückmeldung

import { GAME_VERSION } from "@/lib/omageddon/data";
import type { FeedbackDraft } from "@/lib/omageddon/feedback-shared";
import type { FinishedRun, StartedRun, StartRequest } from "@/lib/omageddon/service";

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

export const startRun = (want: StartRequest) => post<StartedRun>("/api/omageddon/runs", want);
export const submitRun = (runId: string, inputs: number[], frames: number) => post<FinishedRun>(`/api/omageddon/runs/${runId}`, { inputs, frames });
/** Zählt ein unterbrochener Lauf noch? */
export async function checkRun(runId: string): Promise<Result<{ open: boolean }>> {
  try {
    const res = await fetch(`/api/omageddon/runs/${runId}`, { cache: "no-store" });
    const data = await res.json().catch(() => null);
    return res.ok && data ? { ok: true, data } : { ok: false, error: data?.error ?? "Der Server antwortet gerade nicht.", retry: true };
  } catch {
    return { ok: false, error: "Keine Verbindung zum Server.", retry: true };
  }
}
export const sendFeedback = (f: FeedbackDraft & { runId: string; wave: number; won: boolean }) => post<{ ok: true }>("/api/omageddon/feedback", f);
