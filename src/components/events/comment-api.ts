/** Aufruf der Absprachen-API; wirft bei Fehlern mit der Meldung des Servers. */
export async function commentApi(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "Das hat nicht geklappt");
  return json;
}
