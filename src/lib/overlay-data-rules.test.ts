import { test } from "node:test";
import assert from "node:assert/strict";
import { overlayPace, overlayRev } from "./overlay-data-rules";
import type { StreamerOverlayPayload } from "@/components/overlay/types";

test("Kennung ändert sich nur mit dem Inhalt", () => {
  const a = { mode: "profile", scene: "pause" } as unknown as StreamerOverlayPayload;
  assert.equal(overlayRev(a), overlayRev({ ...a }));
  assert.notEqual(overlayRev(a), overlayRev({ ...a, scene: "gameplay" }));
});

test("Abfrageabstand: Turnier am schnellsten, in Ruhe deutlich langsamer", () => {
  const twitch = { connected: true } as StreamerOverlayPayload["twitch"];
  const event = overlayPace({ mode: "event", twitch });
  const alerts = overlayPace({ mode: "profile", twitch });
  const plain = overlayPace({ mode: "profile", twitch: null });
  assert.ok(event.live < alerts.live && alerts.live < plain.live);
  // Alerts kommen direkt von Twitch: kein Grund mehr für den kürzeren Abstand
  assert.deepEqual(overlayPace({ mode: "profile", twitch }, { direct: true }), plain);
  // Steuerung offen: schneller als alles andere, auch im Turnier und mit direkter Leitung
  const watched = overlayPace({ mode: "event", twitch }, { watched: true, direct: true });
  assert.ok(watched.live < event.live && watched.idle < event.live);
  // Lebenszeichen gilt 75 s (api/profile/overlay/status) — auch in Ruhe muss die Abfrage darunter bleiben
  for (const p of [event, alerts, plain]) assert.ok(p.live <= p.idle && p.idle < 60_000);
});
