import { fileTypeBadge } from "@/lib/hub-downloads";

/**
 * Datei-Icon eines Downloads: das eigene Icon (bei .exe aus der Datei gelesen) oder —
 * ohne Icon — ein Dateityp-Abzeichen mit der Endung (".EXE", ".ZIP" …) in der Farbe der Dateiart.
 */
export default function FileIcon({
  iconUrl, fileName, size = 44, className = "",
}: { iconUrl: string | null; fileName: string; size?: number; className?: string }) {
  if (iconUrl) {
    return (
      <span className={`grid shrink-0 place-items-center rounded-control bg-surface-2 p-1.5 ${className}`} style={{ width: size, height: size }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- kleine PNGs aus dem eigenen Blob-Ordner */}
        <img src={iconUrl} alt="" className="size-full object-contain" loading="lazy" draggable={false} />
      </span>
    );
  }
  const { ext, color } = fileTypeBadge(fileName);
  return (
    <span
      aria-hidden
      className={`relative grid shrink-0 place-items-center rounded-control font-extrabold text-white ${className}`}
      style={{
        width: size, height: size,
        background: `linear-gradient(135deg, ${color}, color-mix(in srgb, ${color} 55%, #0B1120))`,
        fontSize: Math.max(9, Math.round(size * (ext.length > 3 ? 0.2 : 0.24))),
        letterSpacing: "0.02em",
      }}
    >
      {/* Eselsohr wie bei einem Dokument-Symbol */}
      <span className="absolute right-0 top-0 rounded-bl-md" style={{ width: size * 0.28, height: size * 0.28, background: "rgba(255,255,255,0.25)" }} />
      .{ext}
    </span>
  );
}
