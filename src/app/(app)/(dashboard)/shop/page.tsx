// ============================================
// /shop — Reiter „Shop“ des Games-Bereichs: tägliches Glücksrad und Kosmetik-Shop (Münzen gegen
// Rahmen, Auren, Profil-Hintergründe, Titel und Namensfarben)
// ============================================
// Katalog: lib/cosmetics/catalog.ts · Preise/Verfügbarkeit: /admin/shop · Logik: lib/cosmetics/service.ts
// Das Glücksrad steht als Zeile unter dem Kopf (Home verlinkt auf #gluecksrad) und klappt zum Drehen auf.

import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/roles";
import { getShopState } from "@/lib/cosmetics/service";
import CosmeticsShop from "./CosmeticsShop";
import GamesSectionTabs from "@/components/games/GamesSectionTabs";
import { prisma } from "@/lib/prisma";
import { getShopConfig } from "@/lib/shop-config";
import { spinDateKey } from "@/lib/daily-spin";

export const metadata = {
  title: "Shop | OMA",
};

export default async function ShopPage() {
  const me = await getSessionUser();
  if (!me) redirect("/login?notice=login_required&callbackUrl=/shop");

  const [state, todaySpin, shopConfig] = await Promise.all([
    getShopState(me.id),
    prisma.dailySpin.findUnique({ where: { userId_date: { userId: me.id, date: spinDateKey() } } }).catch(() => null),
    getShopConfig(),
  ]);
  return (
    <div className="px-5 pb-5 pt-0 sm:p-6 max-w-5xl mx-auto w-full min-w-0 space-y-5 animate-fade-in">
      <GamesSectionTabs active="shop" />
      <CosmeticsShop
        userId={me.id}
        displayName={me.username ?? me.name ?? "Du"}
        image={me.image}
        initial={state}
        wheel={{
          alreadySpun: !!todaySpin,
          lastResult: todaySpin ? { prizeLabel: todaySpin.prizeLabel, prizeType: todaySpin.prizeType } : null,
          prizes: shopConfig.wheelPrizes,
        }}
      />
    </div>
  );
}
