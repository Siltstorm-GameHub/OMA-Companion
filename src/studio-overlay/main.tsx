import { createRoot } from "react-dom/client";
import StreamerOverlayClient from "@/components/overlay/StreamerOverlayClient";
import type { StreamerOverlayPayload } from "@/components/overlay/types";
import Preview from "./preview";
import type { PreviewSeed } from "./draft";

/**
 * Einstieg der Overlay-Seite, die OMA Hub Studio mitbringt (gebaut mit scripts/build-studio-overlay.mjs).
 * Zeigt dieselbe Komponente wie /overlay/streamer/[userId]. Der kleine Server im Programm legt den letzten
 * Stand in die Seite und beantwortet dieselben Adressen wie die Webseite (Stream, Clips, Bilder).
 * Mit `seed` ist es die Vorschau im Editor (preview.tsx).
 */
const el = document.getElementById("oma-initial");
const { token, payload, seed } = JSON.parse(el?.textContent ?? "{}") as { token: string; payload: StreamerOverlayPayload; seed?: PreviewSeed };
createRoot(document.getElementById("root")!).render(
  seed ? <Preview token={token} seed={seed} /> : <StreamerOverlayClient userId="local" token={token} scene={null} initial={payload} />,
);
