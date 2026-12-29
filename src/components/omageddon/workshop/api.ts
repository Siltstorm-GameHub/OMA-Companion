// OMAgeddon-Werkstatt — Anfragen an /api/admin/omageddon

import { toast } from "sonner";
import type { Saved } from "@/lib/omageddon/campaigns";
import type { SaveFn } from "./draft";

type Reply<T> = { ok: true; data: T } | { ok: false; status: number; error: string };
async function ask<T>(method: "POST" | "PATCH" | "DELETE", body: object, to: "campaigns" | "heroes"): Promise<Reply<T>> {
  try {
    const res = await fetch(`/api/admin/omageddon/${to}`, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = (await res.json().catch(() => null)) as (T & { error?: string; problems?: string[] }) | null;
    if (res.ok && data) return { ok: true, data };
    return { ok: false, status: res.status, error: [data?.error ?? "Das hat nicht geklappt.", ...(data?.problems ?? [])].join(" ") };
  } catch { return { ok: false, status: 0, error: "Keine Verbindung." }; }
}

/** null: hat nicht geklappt, die Meldung ist schon zu sehen */
export async function send<T>(method: "POST" | "PATCH" | "DELETE", body: object, to: "campaigns" | "heroes" = "campaigns"): Promise<T | null> {
  const r = await ask<T>(method, body, to);
  if (r.ok) return r.data;
  toast.error(r.error);
  return null;
}

/** Ohne Meldung: Der Editor zeigt selbst an, ob gespeichert ist */
export const saveDraft: SaveFn = async (id, campaign, stamp, publish) => {
  const r = await ask<Saved>("PATCH", { action: publish ? "publish" : "save", id, stamp, campaign }, "campaigns");
  return r.ok ? r : { ok: false, error: r.error, stale: r.status === 409 || r.status === 404 };
};
