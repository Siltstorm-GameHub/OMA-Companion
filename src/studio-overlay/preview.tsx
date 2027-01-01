import { useEffect, useState } from "react";
import StreamerOverlayClient from "@/components/overlay/StreamerOverlayClient";
import { OVERLAY_SCENES, type OverlayScene } from "@/components/overlay/types";
import { EDITOR_CHANNEL, type EditorMessage } from "./channel";
import { previewPayload, type Draft, type PreviewSeed, type PreviewView } from "./draft";

/** Szene und Ansicht stehen in der Adresse — dieselben Angaben wie bei der Vorschau der Webseite. */
function viewFrom(search: string): PreviewView {
  const q = new URLSearchParams(search);
  return {
    mode: q.get("preview") === "event" ? "event" : "profile", demo: q.get("demo") === "ko" ? "ko" : "liga",
    scene: OVERLAY_SCENES.find(s => s === q.get("scene")) ?? ("gameplay" as OverlayScene),
  };
}

/**
 * Live-Vorschau im Overlay-Editor von OMA Hub Studio: das echte Overlay mit dem Entwurf aus dem Editor. Er kommt über
 * einen BroadcastChannel, also sofort und ohne Umweg über die Webseite.
 */
export default function Preview({ token, seed }: { token: string; seed: PreviewSeed }) {
  const [view] = useState(() => viewFrom(window.location.search));
  const [draft, setDraft] = useState<Draft | null>(null);
  useEffect(() => {
    const ch = new BroadcastChannel(EDITOR_CHANNEL);
    ch.onmessage = (e: MessageEvent<EditorMessage>) => { if ("draft" in e.data) setDraft(e.data.draft); };
    ch.postMessage({ hello: true } satisfies EditorMessage);
    return () => ch.close();
  }, []);
  if (!draft) return null;
  return <StreamerOverlayClient userId="local" token={token} scene={view.scene} initial={previewPayload(seed, draft, view)} preview={view} fixed />;
}
