import type { Shown } from "./draft";

/** Draht zwischen Editor und Vorschau (gleiche Herkunft, nur auf diesem PC). */
export const EDITOR_CHANNEL = "oma-overlay-editor";
export type EditorMessage = { shown: Shown } | { hello: true };
