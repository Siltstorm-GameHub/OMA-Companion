import test from "node:test";
import assert from "node:assert/strict";
import { parseChatMessage, parseModAction, MAX_TIMEOUT_SEC, eventsSince, createChatLimiter, mapChatEvents, EVENTS_MAX_AGE_MS, MAX_PER_WINDOW, MIN_GAP_MS } from "./chat";

test("Chat-Nachricht wird geprüft", () => {
  assert.deepEqual(parseChatMessage({ message: "  Danke\nfür den   Follow!  " }), { message: "Danke für den Follow!" });
  assert.ok("error" in parseChatMessage({ message: "   " }));
  assert.ok("error" in parseChatMessage({ message: 5 }));
  assert.ok("error" in parseChatMessage(null));
  assert.ok("error" in parseChatMessage({ message: "x".repeat(501) }));
  assert.deepEqual(parseChatMessage({ message: "😀".repeat(500) }), { message: "😀".repeat(500) });
});

test("Ereignisse höchstens zehn Minuten zurück", () => {
  const now = 1_000_000_000;
  assert.equal(eventsSince(String(now - 5000), now).getTime(), now - 5000);
  assert.equal(eventsSince(String(now - EVENTS_MAX_AGE_MS - 1), now).getTime(), now - EVENTS_MAX_AGE_MS);
  assert.equal(eventsSince(null, now).getTime(), now - EVENTS_MAX_AGE_MS);
  assert.equal(eventsSince("abc", now).getTime(), now - EVENTS_MAX_AGE_MS);
  assert.equal(eventsSince(String(now + 99999), now).getTime(), now);
});

test("Bremse: Abstand und Höchstzahl je Streamer", () => {
  const l = createChatLimiter();
  let t = 0;
  assert.equal(l.take("a", t), true);
  assert.equal(l.take("a", t + 100), MIN_GAP_MS - 100);
  assert.equal(l.take("b", t + 100), true);
  for (let i = 1; i < MAX_PER_WINDOW; i++) { t += MIN_GAP_MS; assert.equal(l.take("a", t), true); }
  t += MIN_GAP_MS;
  assert.equal(typeof l.take("a", t), "number");
  assert.equal(l.take("a", 31_000), true);
});

test("Ereignisse für die App", () => {
  const at = new Date(1234);
  assert.deepEqual(mapChatEvents([{ id: "e1", type: "follow", name: "Anna", amount: null, tier: null, message: null, test: false, createdAt: at }]),
    [{ id: "e1", type: "follow", name: "Anna", amount: null, tier: null, message: null, test: false, at: 1234 }]);
});

test("Moderations-Aktion wird geprüft", () => {
  const id = "885196de-cb67-427a-baa8-82f9b0fcd05f";
  assert.deepEqual(parseModAction({ action: "delete", broadcasterId: "123", messageId: id }), { action: "delete", broadcasterId: "123", messageId: id });
  assert.deepEqual(parseModAction({ action: "timeout", broadcasterId: "123", userId: "456", duration: 600, reason: " Spam\n " }),
    { action: "timeout", broadcasterId: "123", userId: "456", duration: 600, reason: "Spam" });
  assert.deepEqual(parseModAction({ action: "ban", broadcasterId: "1", userId: "2" }), { action: "ban", broadcasterId: "1", userId: "2" });
  assert.deepEqual(parseModAction({ action: "unban", broadcasterId: "1", userId: "2" }), { action: "unban", broadcasterId: "1", userId: "2" });
  assert.ok("error" in parseModAction({ action: "delete", broadcasterId: "abc", messageId: id }));
  assert.ok("error" in parseModAction({ action: "delete", broadcasterId: "1", messageId: "x;drop" }));
  assert.ok("error" in parseModAction({ action: "timeout", broadcasterId: "1", userId: "2", duration: MAX_TIMEOUT_SEC + 1 }));
  assert.ok("error" in parseModAction({ action: "timeout", broadcasterId: "1", userId: "2", duration: 0 }));
  assert.ok("error" in parseModAction({ action: "ban", broadcasterId: "1", userId: "../x" }));
  assert.ok("error" in parseModAction({ action: "nuke", broadcasterId: "1" }));
  assert.ok("error" in parseModAction(null));
});
