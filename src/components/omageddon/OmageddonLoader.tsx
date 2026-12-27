"use client";
// Lädt Spiel und PixiJS erst im Browser und nur auf der Spielseite — der Rest der App bleibt gleich groß.

import dynamic from "next/dynamic";
import type { GameProps } from "./OmageddonGame";

const OmageddonGame = dynamic(() => import("./OmageddonGame"), {
  ssr: false,
  loading: () => <div className="grid h-dvh place-items-center bg-canvas text-muted">Spiel wird geladen …</div>,
});

export default function OmageddonLoader(props: GameProps) {
  return <OmageddonGame {...props} />;
}
