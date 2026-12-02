import Link from "next/link";
import GameCover from "@/components/GameCover";
import { ChevronRight, Heart, Tag } from "@/components/icons";
import type { listGamesOnSale } from "@/lib/games/service";
import { formatPrice } from "@/lib/games/options";

/** „Gerade im Angebot“: Spiele der Spieleliste, die bei Steam reduziert sind und die jemand holen würde
 *  („Würde ich holen“; Preise täglich abgeglichen). Eigene Wunschspiele zuerst, eigene „Am Start“-Spiele fehlen. Ohne Angebote wird nichts angezeigt.
 *  Daten: listGamesOnSale (lädt die Seite, die auch die Zahlen für den Angebots-Knopf in GameSwipe braucht). */
export default function GameSalesStrip({ sale }: { sale: Awaited<ReturnType<typeof listGamesOnSale>> }) {
  const { total, games } = sale;
  if (games.length === 0) return null;

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-fg">
          <Tag className="w-4 h-4 text-rose-300" /> Gerade im Angebot
        </h2>
        <Link href="/spiele?sort=sale" className="flex items-center gap-0.5 text-xs font-semibold text-primary-fg hover:text-primary-fg shrink-0">
          Alle Spiele nach Rabatt <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>
      <div className="flex gap-2.5 overflow-x-auto pb-1 -mx-3 px-3 sm:mx-0 sm:px-0 snap-x">
        {games.map((g) => {
          const price = formatPrice(g.priceCents, g.priceCurrency);
          const before = formatPrice(g.priceInitialCents, g.priceCurrency);
          return (
            <Link
              key={g.slug}
              href={`/spiele/${g.slug}`}
              className={`group snap-start shrink-0 w-40 rounded-control overflow-hidden border bg-surface-2 hover:bg-line transition-colors ${
                g.onMyList ? "border-rose-400/40" : "border-line hover:border-line-strong"
              }`}
            >
              <div className="relative">
                <GameCover game={g.name} coverUrl={g.coverUrl} className="w-full aspect-[16/9]" rounded="rounded-none" fallbackVariant="plain" />
                <span className="absolute top-1.5 left-1.5 rounded-md bg-rose-600 px-1.5 py-0.5 text-xs font-extrabold text-fg tabular-nums">
                  −{g.discountPercent} %
                </span>
              </div>
              <div className="p-2 space-y-0.5">
                <p className="text-xs font-semibold text-fg truncate group-hover:text-primary-fg transition-colors">{g.name}</p>
                {price && (
                  <p className="text-xs tabular-nums">
                    <span className="text-fg font-semibold">{price}</span>
                    {before && <span className="ml-1.5 text-subtle line-through">{before}</span>}
                  </p>
                )}
                <p className={`flex items-center gap-1 text-xs ${g.onMyList ? "text-rose-300" : "text-subtle"}`}>
                  <Heart className="w-2.5 h-2.5 shrink-0" />
                  {g.onMyList
                    ? g.wishCount > 1 ? `Wunschliste · mit ${g.wishCount - 1} weiteren` : "Auf deiner Wunschliste"
                    : `${g.wishCount} ${g.wishCount === 1 ? "würde" : "würden"} es holen`}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
