import { crystalTrophySrc } from "@/lib/trophy-art";
import { getWanderpokal } from "@/lib/wanderpocal";

/**
 * Wanderpokal als Kristallfigur, je Spielart eine eigene. "xs" und "sm" zeigen nur die Figur ohne Sockel,
 * ab "lg" steht der Name darunter. Kein Client-JS, die Bilder liegen fertig in public/pokale.
 *
 *  - vacant: Pokal ist frei oder abgegeben → der Kristall ist erloschen.
 *  - glow:   eigener bzw. frisch gewonnener Pokal → goldener Schein.
 */
export type EmblemSize = "xs" | "sm" | "md" | "lg" | "xl";

const PX: Record<EmblemSize, number> = { xs: 20, sm: 30, md: 60, lg: 96, xl: 168 };

interface Props {
  trophy: string;
  size?: EmblemSize;
  vacant?: boolean;
  glow?: boolean;
  /** Name unter dem Pokal (Standard: ab "lg"). */
  ribbon?: boolean;
  className?: string;
  title?: string;
}

export default function WanderpokalEmblem({ trophy, size = "md", vacant = false, glow = false, ribbon, className = "", title }: Props) {
  const def = getWanderpokal(trophy);
  const src = crystalTrophySrc(trophy, size === "xs" || size === "sm");
  if (!def || !src) return null;
  const px = PX[size];
  const label = title ?? `Wanderpokal ${def.title}`;
  const image = (
    // eslint-disable-next-line @next/next/no-img-element -- statisches SVG, next/image bringt hier nichts
    <img src={src} width={px} height={px} alt={label} title={label} className={`h-auto max-w-full shrink-0 ${className}`}
      style={vacant ? { filter: "grayscale(0.85) brightness(0.85)", opacity: 0.7 }
        : glow ? { filter: "drop-shadow(0 0 8px rgba(251,191,36,0.55))" } : undefined} />
  );
  if (!(ribbon ?? (size === "lg" || size === "xl"))) return image;
  return (
    <span className="inline-flex shrink-0 flex-col items-center">
      {image}
      <span aria-hidden className={`whitespace-nowrap font-bold leading-tight ${size === "xl" ? "text-base" : "text-[11px]"} ${vacant ? "text-muted" : "text-amber-200"}`}>
        {def.title}
      </span>
    </span>
  );
}
