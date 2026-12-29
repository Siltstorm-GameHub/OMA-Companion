// ============================================
// /games/omageddon/workshop/figuren — Beschreibungen der User-Figuren anpassen (nur Admins)
// ============================================

import { WorkshopHeroes } from "@/components/omageddon/workshop/Loader";
import { getHeroTexts } from "@/lib/omageddon/hero-texts-store";
import { requireRole } from "@/lib/roles";

export const metadata = { title: "Figuren | OMAgeddon-Werkstatt | OMA" };

export default async function OmageddonHeroTextsPage() {
  await requireRole("admin");
  return <WorkshopHeroes texts={await getHeroTexts()} />;
}
