import { createRoot } from "react-dom/client";
import Editor from "./Editor";

/** Einstieg des Overlay-Editors in OMA Hub Studio. Die Einstellungen legt der kleine Server im Programm in die Seite. */
const data = JSON.parse(document.getElementById("oma-initial")?.textContent ?? "{}");
// Nur diese Seite darf speichern: Der Server im Programm verlangt den Schlüssel im Kopf jeder Anfrage.
const plain = window.fetch.bind(window);
window.fetch = (input, init) => plain(input, { ...init, headers: { ...(init?.headers as Record<string, string> | undefined), "x-oma-key": data.key } });
createRoot(document.getElementById("root")!).render(
  <Editor settings={data.settings} previewUrl={data.previewUrl} start={new URLSearchParams(window.location.search).get("tab")} />,
);
