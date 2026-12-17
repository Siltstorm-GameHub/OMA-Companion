import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import type { LucideIcon } from "lucide-react";
import { GateLink } from "@/components/GuestGate";
import { ChevronRight, Trophy } from "@/components/icons";
import WhatsAppLogo from "@/components/WhatsAppLogo";
import PwaInstallButton from "@/components/PwaInstallButton";
import { COMMUNITY_NAV } from "@/components/shell/nav-config";
import { WHATSAPP_COMMUNITY_URL } from "@/lib/config";

export const metadata: Metadata = { title: "Community | OMA" };

type Tile = { href: string; label: string; text: string; icon: LucideIcon; tone?: "live" | "coin" };

const DESCRIPTIONS: Record<string, string> = {
  "/community-board": "Berichte, Fotos, Eventvorschläge und Anleitungen",
  "/teams": "Feste Gruppen finden oder gründen",
  "/rewind": "Der Monat der Community als Story – jeden 1. um 18 Uhr",
  "/clip-galerie": "Clip des Monats, Clip des Jahres und die Galerie",
  "/servers": "Unsere Gameserver und Zugänge",
  "/hub": "Spendenpool, Fanshop, Downloads und Wallpaper-Studio",
  "/funktionen": "Alles, was die App kann, Neuigkeiten und dein Feedback",
};

// Rangliste und Support stehen am Desktop in Menü bzw. Seitenleiste — am Handy sammelt diese Seite sie.
const TILES: Tile[] = [
  { href: "/leaderboard", label: "Rangliste", text: "Rang-Punkte, Saisons und Wanderpokale", icon: Trophy, tone: "coin" },
  ...COMMUNITY_NAV.map((n) => ({
    href: n.href, label: n.label, text: DESCRIPTIONS[n.href] ?? "", icon: n.icon,
    tone: n.href === "/hub" ? ("live" as const) : undefined,
  })),
];

/** Kachel-Übersicht hinter dem Reiter "Community" der unteren Leiste (Handy). */
export default function CommunityPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-4">
      <PageHeader title="Community" description="Alles, was die OMA-Community gemeinsam macht." />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {TILES.map((t) => (
          <GateLink
            key={t.href}
            href={t.href}
            className="card-hover flex min-h-20 items-center gap-3.5 rounded-card border border-line bg-surface p-4"
          >
            <span
              className={`grid size-11 shrink-0 place-items-center rounded-control ${
                t.tone === "live" ? "bg-live-soft text-live" : t.tone === "coin" ? "bg-coin-soft text-coin" : "bg-primary-soft text-primary-fg"
              }`}
            >
              <t.icon className="size-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-fg">{t.label}</span>
              <span className="block text-xs leading-snug text-muted">{t.text}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
          </GateLink>
        ))}
      </div>

      {/* Am Desktop stehen diese beiden als Symbole unten in der Seitenleiste */}
      <section aria-labelledby="community-dranbleiben" className="space-y-2.5">
        <h2 id="community-dranbleiben" className="px-1 text-[0.6875rem] font-bold uppercase tracking-[0.1em] text-subtle">Dranbleiben</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <a
            href={WHATSAPP_COMMUNITY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="card-hover flex min-h-20 items-center gap-3.5 rounded-card border border-line bg-surface p-4"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-control bg-success-soft">
              <WhatsAppLogo className="size-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-fg">WhatsApp-Community</span>
              <span className="block text-xs leading-snug text-muted">Ankündigungen und Absprachen direkt aufs Handy</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
          </a>
          {/* Nur im Handy-Browser, solange die App nicht installiert ist */}
          <PwaInstallButton variant="tile" />
        </div>
      </section>
    </div>
  );
}
