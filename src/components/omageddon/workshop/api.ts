// OMAgeddon-Workshop — Anfragen an /api/admin/omageddon

import { toast } from "sonner";

/** null: hat nicht geklappt, die Meldung ist schon zu sehen */
export async function send<T>(method: "POST" | "PATCH" | "DELETE", body: object, to: "campaigns" | "heroes" = "campaigns"): Promise<T | null> {
  try {
    const res = await fetch(`/api/admin/omageddon/${to}`, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = (await res.json().catch(() => null)) as (T & { error?: string; problems?: string[] }) | null;
    if (res.ok && data) return data;
    toast.error(data?.error ?? "Das hat nicht geklappt.", { description: data?.problems?.join(" ") });
  } catch { toast.error("Keine Verbindung. Bitte versuch es noch einmal."); }
  return null;
}
