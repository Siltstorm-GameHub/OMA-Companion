/**
 * Icon für Tabellenpunkte (Reihentabelle) — bewusst anders als der Rang-Punkte-Diamant
 * (RankPointsIcon), damit beide Punktearten nicht verwechselt werden. Siegertreppchen im Stil
 * der Währungs-Icons (kräftige Farben, dunkle Kontur), als SVG gestochen scharf auch bei 10 px.
 */
export default function TablePointsIcon({ size = 16, className = "", title = "Tabellenpunkte" }: {
  size?: number;
  className?: string;
  title?: string;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" role="img" aria-label={title}
      className={`shrink-0 ${className}`}>
      <title>{title}</title>
      <g stroke="#1a1206" strokeWidth="2.2" strokeLinejoin="round">
        {/* 2. Platz (Silber) */}
        <rect x="2.5" y="16" width="9.5" height="13.5" rx="1.5" fill="#cbd5e1" />
        {/* 3. Platz (Bronze) */}
        <rect x="20" y="19.5" width="9.5" height="10" rx="1.5" fill="#f08c3a" />
        {/* 1. Platz (Gold) */}
        <rect x="11" y="11" width="10" height="18.5" rx="1.5" fill="#facc15" />
        {/* Stern */}
        <path d="M16 1.8l1.55 3.15 3.45.5-2.5 2.45.6 3.45L16 9.7l-3.1 1.65.6-3.45L11 5.45l3.45-.5z" fill="#fde047" strokeWidth="1.6" />
      </g>
      {/* Glanzkanten */}
      <rect x="12.6" y="12.6" width="2.2" height="15" rx="1" fill="#fef9c3" opacity=".8" />
      <rect x="4.1" y="17.6" width="2" height="10.3" rx="1" fill="#f8fafc" opacity=".8" />
      <rect x="21.6" y="21.1" width="2" height="6.8" rx="1" fill="#fed7aa" opacity=".8" />
    </svg>
  );
}
