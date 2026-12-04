import { getWanderpokal } from "@/lib/wanderpocal";

/**
 * Wanderpokal-Emblem: Medaille mit Goldrand, Krone, Akzentfläche je Spielart und dem Spielart-Icon,
 * ab Größe "lg" mit Namensband. Reines SVG (kein Client-JS, kein 3D) — dasselbe Bild vom 16-px-Icon
 * neben Namen bis zur großen Vitrine.
 *
 *  - vacant: Pokal ist frei bzw. gehört jemand anderem → entsättigt, gedämpft.
 *  - glow:   eigener bzw. frisch gewonnener Pokal → goldener Schein.
 */
export type EmblemSize = "xs" | "sm" | "md" | "lg" | "xl";

const PX: Record<EmblemSize, number> = { xs: 18, sm: 28, md: 48, lg: 88, xl: 132 };

interface Props {
  trophy: string;
  size?: EmblemSize;
  vacant?: boolean;
  glow?: boolean;
  /** Namensband unter der Medaille (Standard: ab "lg"). */
  ribbon?: boolean;
  className?: string;
  title?: string;
}

export default function WanderpokalEmblem({ trophy, size = "md", vacant = false, glow = false, ribbon, className = "", title }: Props) {
  const def = getWanderpokal(trophy);
  if (!def) return null;
  const px = PX[size];
  const showRibbon = ribbon ?? (size === "lg" || size === "xl");
  const detailed = size !== "xs";
  // Eindeutige Gradient-IDs je Pokal (gleiche Definition, Duplikate auf einer Seite sind unschädlich).
  const id = `wpe-${def.key}`;
  const label = title ?? `Wanderpokal ${def.title}`;
  const height = showRibbon ? px * 1.22 : px;

  return (
    <svg
      viewBox={`0 0 100 ${showRibbon ? 122 : 100}`}
      width={px}
      height={height}
      role="img"
      aria-label={label}
      className={`shrink-0 ${className}`}
      style={vacant ? { filter: "grayscale(1)", opacity: 0.45 }
        : glow ? { filter: "drop-shadow(0 0 8px rgba(251,191,36,0.55))" } : undefined}
    >
      <title>{label}</title>
      <defs>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fef3c7" />
          <stop offset="0.45" stopColor="#fbbf24" />
          <stop offset="1" stopColor="#b45309" />
        </linearGradient>
        <radialGradient id={`${id}-face`} cx="0.5" cy="0.35" r="0.75">
          <stop offset="0" stopColor={def.color} stopOpacity="0.95" />
          <stop offset="1" stopColor="#0b0b14" />
        </radialGradient>
      </defs>

      {/* Krone */}
      {detailed && (
        <path d="M30 20 L36 6 L43 15 L50 3 L57 15 L64 6 L70 20 Z" fill={`url(#${id}-gold)`} stroke="#78350f" strokeWidth="1.2" strokeLinejoin="round" />
      )}

      {/* Medaille: Goldrand, dunkle Fuge, Akzentfläche */}
      <circle cx="50" cy="56" r="40" fill={`url(#${id}-gold)`} stroke="#78350f" strokeWidth="1.5" />
      <circle cx="50" cy="56" r="33" fill="#0b0b14" />
      <circle cx="50" cy="56" r="31" fill={`url(#${id}-face)`} />
      {detailed && <circle cx="50" cy="56" r="31" fill="none" stroke="#fde68a" strokeOpacity="0.35" strokeWidth="0.8" strokeDasharray="2 3" />}

      {/* Spielart-Icon */}
      {detailed
        ? <image href={def.icon} x="30" y="36" width="40" height="40" preserveAspectRatio="xMidYMid meet" />
        : <image href={def.icon} x="22" y="28" width="56" height="56" preserveAspectRatio="xMidYMid meet" />}

      {/* Glanzlicht */}
      {detailed && <path d="M22 44 A30 30 0 0 1 46 22" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="2.5" strokeLinecap="round" />}

      {/* Namensband */}
      {showRibbon && (
        <g>
          <path d="M6 96 L94 96 L88 106 L94 116 L6 116 L12 106 Z" fill={`url(#${id}-gold)`} stroke="#78350f" strokeWidth="1.2" strokeLinejoin="round" />
          <text x="50" y="109.5" textAnchor="middle" fontSize="10" fontWeight="800" fill="#451a03" fontFamily="inherit"
            textLength={Math.min(74, def.title.length * 6.4)} lengthAdjust="spacingAndGlyphs"
            style={{ letterSpacing: "0.04em", textTransform: "uppercase" }}>
            {def.title}
          </text>
        </g>
      )}
    </svg>
  );
}
