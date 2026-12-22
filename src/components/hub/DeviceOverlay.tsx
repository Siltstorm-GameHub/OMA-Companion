import type { Frame } from "@/lib/wallpaper/design";

export type DeviceView = "desktop" | "lock" | "home" | "discord";
export const DEVICE_VIEWS: Record<Frame, { key: DeviceView; label: string }[]> = {
  wide: [{ key: "desktop", label: "Desktop" }], uw: [{ key: "desktop", label: "Desktop" }],
  phone: [{ key: "lock", label: "Sperrbildschirm" }, { key: "home", label: "Startbildschirm" }],
  tablet: [{ key: "lock", label: "Sperrbildschirm" }, { key: "home", label: "Startbildschirm" }],
  twitch: [], discord: [{ key: "discord", label: "Discord-Profil" }],
};

const GLASS = "rgba(255,255,255,0.22)";

/**
 * Zeigt über der Vorschau, was auf dem Gerät davor liegt (Symbole, Taskleiste, Uhr …). Nur zur Ansicht —
 * landet nicht im heruntergeladenen Bild. Einheiten wie im Renderer: 1000 = kürzere Bildseite.
 */
export default function DeviceOverlay({ view, w, h }: { view: DeviceView; w: number; h: number }) {
  const u = Math.min(w, h) / 1000, W = w / u, H = h / u;
  const icon = (x: number, y: number, s: number, label = false, key = `${x}-${y}`) => (
    <g key={key}>
      <rect x={x} y={y} width={s} height={s} rx={s * 0.24} fill={GLASS} stroke="rgba(255,255,255,0.35)" strokeWidth={1.5} />
      {label && <rect x={x + s * 0.12} y={y + s * 1.14} width={s * 0.76} height={s * 0.12} rx={s * 0.06} fill="rgba(255,255,255,0.6)" />}
    </g>
  );
  const text = { fill: "#fff", fontFamily: "var(--font-jakarta), system-ui, sans-serif" };
  return (
    <svg aria-hidden viewBox={`0 0 ${W} ${H}`} className="pointer-events-none absolute inset-0 size-full" preserveAspectRatio="none">
      {view === "desktop" && (
        <>
          {[0, 1, 2, 3, 4].map((i) => icon(24, 26 + i * 100, 52, true))}
          <rect x={0} y={H - 46} width={W} height={46} fill="rgba(20,22,32,0.85)" />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => icon(W / 2 - 154 + i * 46, H - 38, 30))}
          <text x={W - 18} y={H - 26} textAnchor="end" fontSize={14} {...text}>20:15</text>
          <text x={W - 18} y={H - 10} textAnchor="end" fontSize={14} {...text}>22.12.2026</text>
        </>
      )}
      {view === "lock" && (
        <>
          <text x={W / 2} y={H * 0.125} textAnchor="middle" fontSize={46} fontWeight={600} {...text}>Dienstag, 22. Dezember</text>
          <text x={W / 2} y={H * 0.125 + 190} textAnchor="middle" fontSize={210} fontWeight={700} {...text}>20:15</text>
          <circle cx={150} cy={H - 160} r={62} fill={GLASS} />
          <circle cx={W - 150} cy={H - 160} r={62} fill={GLASS} />
          <rect x={W / 2 - 180} y={H - 34} width={360} height={12} rx={6} fill="rgba(255,255,255,0.8)" />
        </>
      )}
      {view === "home" && (
        <>
          <text x={90} y={76} fontSize={42} fontWeight={700} {...text}>20:15</text>
          {Array.from({ length: Math.floor((H - 560) / 250) }, (_, row) => [0, 1, 2, 3].map((c) => icon(75 + c * 230, 170 + row * 250, 150, true)))}
          <rect x={35} y={H - 265} width={W - 70} height={215} rx={70} fill="rgba(255,255,255,0.16)" />
          {[0, 1, 2, 3].map((c) => icon(75 + c * 230, H - 232, 150))}
        </>
      )}
      {view === "discord" && (
        <>
          <circle cx={W * 0.17} cy={H * 0.98} r={250} fill="#111214" />
          <circle cx={W * 0.17} cy={H * 0.98} r={215} fill="#5865f2" />
        </>
      )}
    </svg>
  );
}
