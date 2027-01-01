export const metadata = { title: "Overlay gestalten – OMA Hub Studio", robots: { index: false } };

/** Nur noch für OMA Hub Studio vor 1.10.8: Der Editor steckt seitdem im Programm selbst (src/studio-overlay). */
export default function StudioOverlayEditorPage() {
  return (
    <div className="max-w-xl mx-auto w-full p-8">
      <h1 className="text-base font-semibold text-white mb-2">Bitte aktualisiere OMA Hub Studio</h1>
      <p className="text-sm text-gray-400">
        Der Overlay-Editor ist jetzt fest im Programm eingebaut. Installiere die neueste Version, dann gestaltest du dein Overlay wieder genau hier.
        Dein Design bleibt erhalten. Den Download findest du auf oma-app.de im OMA Hub unter Downloads.
      </p>
    </div>
  );
}
