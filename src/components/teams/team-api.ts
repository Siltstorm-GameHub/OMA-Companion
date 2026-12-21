import { toast } from "sonner";

/** Ruft eine Team-API auf; bei Fehler Toast mit der Meldung des Servers. Liefert die Antwort oder null. */
export async function teamRequest<T = Record<string, unknown>>(url: string, method: string, body?: unknown): Promise<T | null> {
  try {
    const res = await fetch(url, {
      method,
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error((data as { error?: string }).error ?? "Das hat nicht geklappt");
      return null;
    }
    return data as T;
  } catch {
    toast.error("Keine Verbindung — bitte erneut versuchen");
    return null;
  }
}
