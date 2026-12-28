import Link from "next/link";
import { Gamepad2, Heart, LayoutGrid, Server, ShoppingBag, Swords } from "@/components/icons";
import { AREAS } from "./look";

export type GamesSection = "uebersicht" | "gameswipe" | "blocks" | "omageddon" | "gameserver" | "shop";

const TABS = [
  { key: "uebersicht", href: "/games", label: "Übersicht", icon: LayoutGrid, color: "#2dd4bf" },
  { key: "gameswipe", href: "/spiele", label: "Swipe", title: "GameSwipe", icon: Heart, color: AREAS.gameSwipe.color },
  { key: "blocks", href: "/games/blocks", label: "Blocks", icon: Gamepad2, color: AREAS.blocks.color },
  { key: "omageddon", href: "/games/omageddon", label: "OMAged.", title: "OMAgeddon", icon: Swords, color: AREAS.omageddon.color },
  { key: "gameserver", href: "/servers", label: "Server", title: "Gameserver", icon: Server, color: AREAS.server.color },
  { key: "shop", href: "/shop", label: "Shop", icon: ShoppingBag, color: AREAS.shop.color },
] as const;

/**
 * Reiter des Games-Bereichs — nur am Handy/Tablet, alle sechs passen ohne Schieben nebeneinander. Ab lg stehen dieselben
 * Einträge als Untermenü unter "Games" in der Seitenleiste (nav-config GAMES_SUBNAV). OMAgeddon öffnet gleich das Spiel.
 */
export default function GamesSectionTabs({ active }: { active: GamesSection }) {
  return (
    <nav aria-label="Games-Bereich" className="grid grid-cols-6 gap-0.5 rounded-card border border-line bg-surface p-1 lg:hidden">
      {TABS.map(({ key, href, label, icon: Icon, color, ...t }) => {
        const on = key === active;
        return (
          <Link key={key} href={href} aria-current={on ? "page" : undefined} aria-label={"title" in t ? t.title : label}
            className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-control text-[0.68rem] font-bold transition-colors ${on ? "bg-surface-3 text-fg" : "text-muted hover:text-fg"}`}>
            <Icon className="size-4.5" style={{ color, opacity: on ? 1 : 0.8 }} />{label}
          </Link>
        );
      })}
    </nav>
  );
}
