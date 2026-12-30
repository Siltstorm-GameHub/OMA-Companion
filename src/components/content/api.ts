/** Aufruf der Redaktions-Routen; wirft mit der Meldung des Servers. */
export async function contentApi<T = { ok: true }>(path: string, method: "POST" | "PATCH" | "DELETE", body?: unknown): Promise<T> {
  const res = await fetch(`/api/admin/content${path}`, { method, ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? "Das hat nicht geklappt. Versuche es noch einmal.");
  return data as T;
}
export const messageOf = (err: unknown) => (err instanceof Error ? err.message : "Das hat nicht geklappt");
