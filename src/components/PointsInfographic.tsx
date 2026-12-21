import Image from "next/image";

// Übersichtsgrafik Punkte & Belohnungen (Quelle: grafiken/oma-punkte-belohnungen.png, als WebP in public/).
// Fest gerendertes Bild — bei geänderten Belohnungsregeln neu erzeugen.
export const INFOGRAPHIC_SRC = "/infografik/punkte-belohnungen.webp";

/** Die Grafik als Link: Tippen öffnet sie in voller Größe (zum Zoomen am Handy). */
export default function PointsInfographic({ sizes = "(max-width: 700px) 100vw, 640px" }: { sizes?: string }) {
  return (
    <div>
      <a href={INFOGRAPHIC_SRC} target="_blank" rel="noopener" className="block rounded-xl overflow-hidden border border-line hover:border-line-strong transition-colors" title="Grafik in voller Größe öffnen">
        <Image src={INFOGRAPHIC_SRC} alt="Übersicht Punkte und Belohnungen: Münzen, Rang-Punkte und Tabellenpunkte, Belohnungen je Eventtyp, Ablauf einer Eventreihe mit Saisonbonus" width={2400} height={2787} sizes={sizes} className="w-full h-auto" />
      </a>
      <p className="mt-2 text-xs text-subtle text-center">Tippe auf die Grafik, um sie groß zu öffnen.</p>
    </div>
  );
}
