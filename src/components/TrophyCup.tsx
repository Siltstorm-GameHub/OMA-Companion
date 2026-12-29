import { crystalTrophySrc, goldTrophySrc, type GoldKind } from "@/lib/trophy-art";

/**
 * Pokal fürs Trophäenregal im Profil. Das Material zeigt, was er wert ist: Gold bleibt für immer
 * (Turnier; Saison mit Lorbeer und größerem Sockel), Kristall ist ein Wanderpokal.
 * motif = Spielart (Schlüssel aus lib/wanderpocal.ts), `faded` = früher gehaltener Wanderpokal.
 */
interface Props {
  motif: string | null;
  kind: GoldKind | "wander";
  size?: number;
  faded?: boolean;
  className?: string;
}

export default function TrophyCup({ motif, kind, size = 88, faded = false, className = "" }: Props) {
  const src = (kind === "wander" ? crystalTrophySrc(motif ?? "") : null) ?? goldTrophySrc(motif, kind === "season" ? "season" : "tournament");
  return (
    // eslint-disable-next-line @next/next/no-img-element -- statisches SVG, next/image bringt hier nichts
    <img src={src} width={size} height={size} alt="" className={`shrink-0 ${className}`}
      style={faded ? { filter: "grayscale(0.85) brightness(0.85)", opacity: 0.75 } : undefined} />
  );
}
