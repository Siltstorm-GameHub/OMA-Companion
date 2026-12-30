import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanIgApp } from "./instagram-account";
import { igAuthorizeUrl, igLogin, igPrepare, igPublish, InstagramError, parseIg, type Fetch } from "./instagram";

const access = { igId: "17841400000000001", token: "geheim" };
type Call = { url: string; body: Record<string, unknown> | null };
/** Nachgebautes Instagram: Antworten der Reihe nach aus `reply` */
function fake(reply: (c: Call, n: number) => unknown) {
  const calls: Call[] = [];
  const fetch: Fetch = async (url, init) => {
    const c = { url, body: typeof init?.body === "string" ? JSON.parse(init.body) : null };
    calls.push(c);
    const r = reply(c, calls.length);
    if (r instanceof Error) throw r;
    return r instanceof Response ? r : new Response(typeof r === "string" ? r : JSON.stringify(r));
  };
  return { calls, deps: { fetch, wait: async () => {} } };
}
const error = (status: number, e: object) => new Response(JSON.stringify({ error: e }), { status });

test("lange Kennungen als Zahl verlieren keine Stellen", () => {
  assert.deepEqual(parseIg('{"user_id": 17841400000000001, "n": 5}'), { user_id: "17841400000000001", n: 5 });
});

test("Einzelbild: Text und Bildbeschreibung stehen am Bild", async () => {
  const f = fake(c => (c.body ? { id: "c1" } : { status_code: "FINISHED" }));
  assert.equal(await igPrepare(access, [{ url: "https://b/1.jpg", alt: "Alt" }], "Text", f.deps), "c1");
  assert.deepEqual(f.calls[0].body, { image_url: "https://b/1.jpg", caption: "Text", alt_text: "Alt" });
  assert.match(f.calls[0].url, /graph\.instagram\.com\/v[\d.]+\/17841400000000001\/media$/);
});

test("Karussell: Reihenfolge bleibt, gewartet wird auf jedes Bild", async () => {
  let id = 0, polls = 0;
  const f = fake(c => (c.body ? { id: `c${++id}` } : { status_code: ++polls === 1 ? "IN_PROGRESS" : "FINISHED" }));
  assert.equal(await igPrepare(access, [{ url: "a", alt: "" }, { url: "b", alt: "" }], "Text", f.deps), "c3");
  assert.deepEqual(f.calls.at(-2)!.body, { media_type: "CAROUSEL", children: "c1,c2", caption: "Text" });
  assert.equal(f.calls.filter(c => c.body?.is_carousel_item).length, 2);
});

test("Veröffentlichen: klare Ablehnung ist sicher, ein Abbruch wird am Status geklärt", async () => {
  await assert.rejects(igPublish(access, "c", fake(() => error(400, { message: "x", error_user_msg: "Limit erreicht", error_subcode: 2207042 })).deps),
    (e: InstagramError) => e.sicher && e.message === "Limit erreicht" && e.code === 2207042);
  const out = fake((c, n) => (n === 1 ? new Error("Zeit abgelaufen") : { status_code: "PUBLISHED" }));
  assert.deepEqual(await igPublish(access, "c", out.deps), { mediaId: null });
  assert.equal(out.calls.filter(c => c.url.endsWith("media_publish")).length, 1);
  await assert.rejects(igPublish(access, "c", fake((c, n) => (n === 1 ? new Response("Fehler", { status: 502 }) : { status_code: "FINISHED" })).deps), (e: InstagramError) => !e.sicher);
});

test("Verarbeitungsfehler ist sicher und wiederholbar", async () => {
  await assert.rejects(igPrepare(access, [{ url: "a", alt: "" }], "", fake(c => (c.body ? { id: "c" } : { status_code: "ERROR" })).deps), (e: InstagramError) => e.sicher && e.wiederholen);
});

test("Anmeldung: Antworten mit und ohne data-Hülle, fehlendes Recht wird gemeldet", async () => {
  const run = (permissions: string) => fake((c, n) => [{ data: [{ access_token: "kurz", user_id: 1, permissions }] }, { access_token: "lang", expires_in: 100 }, '{"user_id": 17841400000000001, "username": "oma", "account_type": "BUSINESS"}'][n - 1]);
  const ok = run("instagram_business_basic,instagram_business_content_publish");
  const l = await igLogin({ id: "1", secret: "s" }, "code#_", "https://x/cb", ok.deps.fetch);
  assert.deepEqual([l.igId, l.username, l.token], ["17841400000000001", "oma", "lang"]);
  await assert.rejects(igLogin({ id: "1", secret: "s" }, "code", "https://x/cb", run("instagram_business_basic").deps.fetch), /Veröffentlichen fehlt/);
});

test("Kontowechsel erzwingt eine neue Anmeldung, die erste nicht", () => {
  assert.equal(new URL(igAuthorizeUrl("1", "https://a.b/c", "s", true)).searchParams.get("force_reauth"), "true");
  assert.equal(new URL(igAuthorizeUrl("1", "https://a.b/c", "s")).searchParams.has("force_reauth"), false);
});

test("Zugangsdaten der Meta-App: Leerzeichen weg, Vertauschtes und Unvollständiges fällt auf", () => {
  const secret = "0123456789abcdef0123456789abcdef";
  assert.deepEqual(cleanIgApp(" 1234567890 ", ` ${secret}\n`), { id: "1234567890", secret });
  assert.match(cleanIgApp(secret, "1234567890") as string, /App-ID/);
  assert.match(cleanIgApp("1234567890", "••••••••") as string, /App-Secret/);
  assert.match(cleanIgApp(undefined, undefined) as string, /App-ID/);
});
