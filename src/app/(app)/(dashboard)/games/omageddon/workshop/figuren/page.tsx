// ============================================
// /games/omageddon/workshop/figuren — Beschreibungen der User-Figuren anpassen (nur Admins)
// ============================================

import Link from "next/link";
import HeroTextEditor from "@/components/omageddon/workshop/HeroTextEditor";
import { ArrowLeft } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { getHeroTexts } from "@/lib/omageddon/hero-texts-store";
import { requireRole } from "@/lib/roles";

export const metadata = { title: "Figuren | OMAgeddon-Workshop | OMA" };

export default async function OmageddonHeroTextsPage() {
  await requireRole("admin");
  const texts = await getHeroTexts();
  return (
    <div className="mx-auto w-full min-w-0 max-w-4xl space-y-5 px-5 pb-5 pt-0 sm:p-6">
      <Link href="/games/omageddon/workshop" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted hover:text-fg"><ArrowLeft className="size-4" /> Zum Workshop</Link>
      <PageHeader title="User-Figuren" description="Diese Figuren basieren auf echten Usern. Hier passt du an, wie das Spiel sie beschreibt. Gespeicherte Änderungen sehen alle sofort." />
      <HeroTextEditor texts={texts} />
    </div>
  );
}
