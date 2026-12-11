import Image from "next/image";
import PlaceMedal from "@/components/PlaceMedal";
import { Tv2 } from "@/components/icons";
import type { PlacementReward } from "@/lib/placement-rewards";

type StreamingPartner = { partner: { id: string; name: string; twitchLogin: string; logoUrl: string } };

/**
 * Zusatzzeile der Reihen-Kacheln: Streaming-Partner und die Münzen für Platz 1–3 dieses Termins
 * (feste Regeln, lib/reward-rules.ts — werden direkt nach dem Termin ausgezahlt).
 */
export default function SeriesEventExtras({
  partners, bonus,
}: {
  partners: StreamingPartner[];
  /** eventPayout(ev).placements — angezeigt werden die Münzen von Platz 1–3 */
  bonus: PlacementReward[];
}) {
  const coinPlaces = bonus.filter(b => b.coins > 0);
  if (partners.length === 0 && coinPlaces.length === 0) return null;

  return (
    <>
      {partners.length > 0 && <Tv2 className="w-3 h-3 text-[#9146ff] shrink-0" aria-label="Wird gestreamt von" />}
      {partners.map(sp => (
        <a key={sp.partner.id} href={`https://twitch.tv/${sp.partner.twitchLogin}`} target="_blank" rel="noopener noreferrer"
          className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-semibold border border-[#9146ff]/30 bg-[#9146ff]/15 text-[#c4a3ff] hover:bg-[#9146ff]/25 transition-colors">
          <Image src={sp.partner.logoUrl} alt="" width={12} height={12} className="rounded-full shrink-0" />
          {sp.partner.name}
        </a>
      ))}
      {coinPlaces.length > 0 && (
        <span className="flex items-center gap-1.5 text-xs px-1.5 py-0.5 rounded-full bg-coin-soft text-coin font-semibold"
          title="Münzen für Platz 1–3: gibt es direkt nach diesem Termin (dazu Rang-Punkte für Platz 1–10)">
          {bonus.filter(b => b.coins > 0).slice(0, 3).map(b => (
            <span key={b.place} className="flex items-center gap-0.5">
              <PlaceMedal place={b.place} />
              <Image src="/Muenze Icon.png" alt="Münzen" width={10} height={10} className="object-contain" />
              {b.coins}
            </span>
          ))}
        </span>
      )}
    </>
  );
}
