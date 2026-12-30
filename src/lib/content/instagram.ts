/**
 * Instagram-Schnittstelle (Instagram API with Instagram Login) für das eigene Konto. Hier nur Anfragen und Antworten;
 * Zugangsdaten speichert instagram-account.ts, den Ablauf steuert instagram-publish.ts.
 */
export const GRAPH = "https://graph.instagram.com/v27.0";
export const IG_SCOPES = ["instagram_business_basic", "instagram_business_content_publish"];

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;
/** Lange Kennungen kommen mal als Text, mal als Zahl; als Zahl gingen die letzten Stellen verloren */
export const parseIg = (text: string): unknown => JSON.parse(text.replace(/("(?:user_id|id)"\s*:\s*)(\d{15,})/g, '$1"$2"'));
/** Manche Antworten stecken laut Doku in { data: [ … ] } */
const unwrap = (v: unknown): Record<string, unknown> => {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return Array.isArray(o.data) ? (o.data[0] ?? {}) as Record<string, unknown> : o;
};

/**
 * `sicher`: Es ist klar, dass nichts veröffentlicht wurde. Bei `false` ist das offen, dann darf niemand automatisch wiederholen.
 */
export class InstagramError extends Error {
  constructor(message: string, readonly sicher: boolean, readonly code: number | null = null, readonly wiederholen = false) { super(message); }
}

async function call(fetch: Fetch, url: string, init: RequestInit, sicher = true): Promise<Record<string, unknown>> {
  let res: Response, text: string;
  try { res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(45_000) }); text = await res.text(); }
  catch { throw new InstagramError("Instagram antwortet nicht.", sicher, null, true); }
  let body: unknown = null;
  try { body = parseIg(text); } catch { /* keine JSON-Antwort */ }
  const err = (body as { error?: { message?: string; error_user_msg?: string; code?: number; error_subcode?: number; is_transient?: boolean } } | null)?.error;
  if (res.ok && body && !err) return unwrap(body);
  const flat = (body as { error_message?: string } | null)?.error_message;
  const message = (err && typeof err === "object" ? err.error_user_msg || err.message : flat) || `Instagram meldet einen Fehler (${res.status}).`;
  // Eine klare Ablehnung heißt: nichts passiert. Bei Serverfehlern ist das nicht sicher.
  throw new InstagramError(message.slice(0, 300), sicher || (res.status < 500 && !!err), err?.error_subcode ?? err?.code ?? null, res.status >= 500 || res.status === 429 || !!err?.is_transient);
}

const str = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");

/** fresh: Instagram fragt die Anmeldung neu ab, sonst käme beim Kontowechsel gleich wieder das alte Konto */
export function igAuthorizeUrl(clientId: string, redirect: string, state: string, fresh = false): string {
  return `https://www.instagram.com/oauth/authorize?${new URLSearchParams({ client_id: clientId, redirect_uri: redirect, response_type: "code", scope: IG_SCOPES.join(","), state, ...(fresh ? { force_reauth: "true" } : {}) })}`;
}

export interface IgLogin { igId: string; username: string; accountType: string; token: string; expiresAt: Date }
/** Anmeldecode gegen ein Zugriffstoken für 60 Tage tauschen und das Konto dazu laden */
export async function igLogin(app: { id: string; secret: string }, code: string, redirect: string, fetch: Fetch = globalThis.fetch): Promise<IgLogin> {
  const short = await call(fetch, "https://api.instagram.com/oauth/access_token", {
    method: "POST", body: new URLSearchParams({ client_id: app.id, client_secret: app.secret, grant_type: "authorization_code", redirect_uri: redirect, code: code.replace(/#_$/, "") }),
  });
  const granted = Array.isArray(short.permissions) ? short.permissions.join(",") : str(short.permissions);
  if (granted && !granted.includes("instagram_business_content_publish")) throw new InstagramError("Das Recht zum Veröffentlichen fehlt. Lass bei der Anmeldung alle Häkchen gesetzt.", true);
  const long = await call(fetch, `https://graph.instagram.com/access_token?${new URLSearchParams({ grant_type: "ig_exchange_token", client_secret: app.secret, access_token: str(short.access_token) })}`, {});
  const token = str(long.access_token);
  const me = await call(fetch, `${GRAPH}/me?fields=user_id,username,account_type`, { headers: { Authorization: `Bearer ${token}` } });
  const igId = str(me.user_id) || str(me.id);
  if (!token || !igId) throw new InstagramError("Instagram hat kein Konto zurückgegeben.", true);
  return { igId, username: str(me.username), accountType: str(me.account_type), token, expiresAt: new Date(Date.now() + (Number(long.expires_in) || 60 * 86_400) * 1000) };
}

export async function igRefresh(token: string, fetch: Fetch = globalThis.fetch): Promise<{ token: string; expiresAt: Date }> {
  const r = await call(fetch, `https://graph.instagram.com/refresh_access_token?${new URLSearchParams({ grant_type: "ig_refresh_token", access_token: token })}`, {});
  if (!str(r.access_token)) throw new InstagramError("Der Zugang ließ sich nicht verlängern.", true);
  return { token: str(r.access_token), expiresAt: new Date(Date.now() + (Number(r.expires_in) || 60 * 86_400) * 1000) };
}

export interface IgImage { url: string; alt: string }
export interface IgAccess { igId: string; token: string }
type Deps = { fetch?: Fetch; wait?: (ms: number) => Promise<void> };
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const bearer = (a: IgAccess) => ({ Authorization: `Bearer ${a.token}` });

export async function igStatus(a: IgAccess, container: string, fetch: Fetch = globalThis.fetch): Promise<string> {
  return str((await call(fetch, `${GRAPH}/${container}?fields=status_code`, { headers: bearer(a) })).status_code);
}

/** Bilder an Instagram geben und auf die Verarbeitung warten. Veröffentlicht noch nichts. */
export async function igPrepare(a: IgAccess, images: IgImage[], caption: string, { fetch = globalThis.fetch, wait = sleep }: Deps = {}): Promise<string> {
  const media = async (body: Record<string, unknown>) => {
    const id = str((await call(fetch, `${GRAPH}/${a.igId}/media`, { method: "POST", headers: { ...bearer(a), "Content-Type": "application/json" }, body: JSON.stringify(body) })).id);
    if (!id) throw new InstagramError("Instagram hat das Bild nicht angenommen.", true, null, true);
    return id;
  };
  const ready = async (id: string) => {
    for (let i = 0; i < 12; i++) {
      const s = await igStatus(a, id, fetch);
      if (s === "FINISHED") return;
      if (s === "ERROR" || s === "EXPIRED") throw new InstagramError("Instagram konnte ein Bild nicht verarbeiten.", true, null, true);
      await wait(5000);
    }
    throw new InstagramError("Instagram braucht zu lange zum Verarbeiten.", true, null, true);
  };
  if (images.length === 1) {
    const id = await media({ image_url: images[0].url, caption, alt_text: images[0].alt });
    await ready(id);
    return id;
  }
  const children: string[] = [];
  for (const img of images) children.push(await media({ image_url: img.url, is_carousel_item: true, alt_text: img.alt }));
  for (const c of children) await ready(c);
  const id = await media({ media_type: "CAROUSEL", children: children.join(","), caption });
  await ready(id);
  return id;
}

/** Vorbereiteten Beitrag veröffentlichen. Bleibt die Antwort aus, klärt der Status, ob er draußen ist. */
export async function igPublish(a: IgAccess, container: string, { fetch = globalThis.fetch, wait = sleep }: Deps = {}): Promise<{ mediaId: string | null }> {
  try {
    const r = await call(fetch, `${GRAPH}/${a.igId}/media_publish`, { method: "POST", headers: { ...bearer(a), "Content-Type": "application/json" }, body: JSON.stringify({ creation_id: container }) }, false);
    return { mediaId: str(r.id) || null };
  } catch (err) {
    if (!(err instanceof InstagramError) || err.sicher) throw err;
    for (let i = 0; i < 3; i++) {
      await wait(5000);
      if ((await igStatus(a, container, fetch).catch(() => "")) === "PUBLISHED") return { mediaId: null };
    }
    throw err;
  }
}

export async function igPermalink(a: IgAccess, mediaId: string, fetch: Fetch = globalThis.fetch): Promise<string | null> {
  const link = str((await call(fetch, `${GRAPH}/${mediaId}?fields=permalink`, { headers: bearer(a) }).catch(() => ({} as Record<string, unknown>))).permalink);
  return /^https:\/\/www\.instagram\.com\//.test(link) ? link : null;
}
