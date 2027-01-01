"use client";

import { createContext, useContext } from "react";

/** Der Overlay-Editor in OMA Hub Studio (src/studio-overlay/Editor.tsx) umschließt seine Bausteine damit. */
export const EditorShellContext = createContext(false);

/** Läuft der Baustein im Editor des Programms? Dann entfallen Hinweise zu OBS. */
export const useInStudio = () => useContext(EditorShellContext);
