import { after, test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { WebSocket } from "ws";
import type { ClientMessage, ServerMessage } from "../lib/blocks/protocol";
import { signFollowToken, signMpToken, signTicket } from "../lib/blocks/mp-token";

process.env.BLOCKS_MP_SECRET = "test-geheim";
process.env.APP_URL = "";
process.env.ALLOWED_ORIGINS = "";
const S = "test-geheim", server = http.createServer(), sockets: WebSocket[] = [];
const ready = (async () => {
  const { attachBlocksServer } = await import("./server");
  attachBlocksServer(server);
  await new Promise<void>((r) => server.listen(0, r));
  return (server.address() as AddressInfo).port;
})();
after(() => { sockets.forEach((s) => s.terminate()); server.close(); setTimeout(() => process.exit(), 200).unref(); });

type Of<T extends ServerMessage["t"]> = Extract<ServerMessage, { t: T }>;
async function connect(first: ClientMessage) {
  const ws = new WebSocket(`ws://localhost:${await ready}/blocks`), log: ServerMessage[] = [], seen = new Set<string>();
  sockets.push(ws);
  ws.on("message", (d) => { const m = JSON.parse(String(d)) as ServerMessage; seen.add(m.t); log.push(m); });
  await new Promise((r) => ws.on("open", r));
  const send = (m: ClientMessage) => ws.send(JSON.stringify(m));
  send(first);
  /** Wartet auf die nächste passende Nachricht und verbraucht alles davor */
  async function next<T extends ServerMessage["t"]>(t: T, ok: (m: Of<T>) => boolean = () => true): Promise<Of<T>> {
    for (let i = 0; i < 500; i++) {
      const at = log.findIndex((m) => m.t === t && ok(m as Of<T>));
      if (at >= 0) return log.splice(0, at + 1)[at] as Of<T>;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error(`keine passende Nachricht ${t}`);
  }
  return { send, next, log, seen, ws };
}
const user = (name: string) => connect({ t: "hello", token: signMpToken(S, { uid: name, name, img: null }) });

test("Zuschauer: kein Platz, kein Bereit, kein Seed, Stand mitten in der Runde, Stream folgt", async () => {
  const [a, b, w, late] = await Promise.all(["a", "b", "w", "late"].map(user));
  assert.equal((await w.next("welcome")).watch, true);
  a.send({ t: "create" });
  const code = (await a.next("room")).room.code;
  const obs = await connect({ t: "follow", token: signFollowToken(S, "a") });
  assert.equal((await obs.next("room")).room.code, code);
  b.send({ t: "join", code });
  await b.next("room");
  w.send({ t: "watch", code });
  const watched = await w.next("room", (m) => !!m.room.watchers?.length);
  assert.deepEqual([watched.room.players.map((p) => p.id), watched.room.watchers?.map((x) => x.id)], [["a", "b"], ["w"]]);

  a.send({ t: "ready", ready: true });
  b.send({ t: "ready", ready: true });
  assert.equal((await w.next("start")).seed, 0);
  assert.ok((await a.next("start")).seed > 0);
  await a.next("room", (m) => m.room.phase === "playing");
  a.send({ t: "board", b: "1".repeat(200), g: 2, lv: 3, n: 12, s: 4 });
  assert.equal((await w.next("board")).n, 12);
  late.send({ t: "watch", code });
  const sync = await late.next("sync");
  assert.deepEqual([sync.players, sync.boards.a.s, sync.startsInMs <= 0], [["a", "b"], 4, true]);
  // Zuschauer können nicht ins Spiel eingreifen
  w.send({ t: "dead" });
  w.send({ t: "board", b: "2".repeat(200), g: 0 });
  b.send({ t: "dead" });
  assert.equal((await w.next("end")).winnerId, "a");
  assert.ok(!w.log.some((m) => m.t === "board" && m.id === "w"));
  await obs.next("end");

  // Rollenwechsel im selben Raum: niemand verlässt ihn, auch die Stream-Ansicht nicht
  w.send({ t: "play" });
  await w.next("room", (m) => m.room.players.some((p) => p.id === "w") && !m.room.watchers?.some((x) => x.id === "w"));
  a.send({ t: "spectate" });
  await a.next("room", (m) => m.room.players.length === 2 && !!m.room.watchers?.some((x) => x.id === "a"));
  assert.ok(![w, a, obs].some((c) => c.seen.has("left")));
  // Gehen alle Spieler, ist der Raum zu
  b.send({ t: "leave" });
  w.send({ t: "leave" });
  await a.next("left");
  a.send({ t: "leave" });
  a.send({ t: "create" });
  await obs.next("room", (m) => m.room.code !== code);
});

test("Turnier: Zuschauer warten auf den Raum und können mit ihrem Ticket nicht mitspielen", async () => {
  const base = { ev: "e", st: "group" as const, g: 0, n: 2, done: 0 };
  const [v, p] = await Promise.all(["v", "p"].map(user));
  await v.next("welcome");
  const ticket = signTicket(S, { ...base, uid: "v", roster: [] });
  v.send({ t: "tjoin", ticket });
  await v.next("error");
  v.send({ t: "twatch", ticket });
  p.send({ t: "tjoin", ticket: signTicket(S, { ...base, uid: "p", roster: ["p", "q"] }) });
  const { room } = await v.next("room");
  assert.deepEqual([room.tour?.eventId, room.players.map((x) => x.id)], ["e", ["p"]]);
  v.send({ t: "play" });
  p.send({ t: "leave" });
  await v.next("left");
});

test("falsches Stream-Token wird getrennt", async () => {
  const c = await connect({ t: "follow", token: signMpToken(S, { uid: "a", name: "a", img: null }) });
  await new Promise((r) => c.ws.on("close", r));
});
