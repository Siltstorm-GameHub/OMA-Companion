"use client";

import { createContext, useContext } from "react";
import { createPortal } from "react-dom";

/**
 * Rahmen des Overlay-Editors in OMA Hub Studio (src/studio-overlay/Editor.tsx): Dort steht die Vorschau fest in der
 * Mitte und die Einstellungen daneben. Die Bausteine der Webseite geben ihre Vorschau über `StageBox` dorthin ab.
 * Ohne diesen Rahmen (Webseite) bleibt alles, wo es steht.
 */
export const EditorShellContext = createContext<{ stage: HTMLElement | null } | null>(null);

/** Läuft der Baustein im Editor des Programms? Dann entfallen Hinweise zu OBS. */
export const useInStudio = () => useContext(EditorShellContext) !== null;

/** Vorschau eines Bausteins: auf der Webseite an Ort und Stelle, im Programm auf der gemeinsamen Bühne. */
export function StageBox({ className, children }: { className?: string; children: React.ReactNode }) {
  const shell = useContext(EditorShellContext);
  if (!shell) return className ? <div className={className}>{children}</div> : <>{children}</>;
  return shell.stage ? createPortal(<div className="stage-box">{children}</div>, shell.stage) : null;
}
