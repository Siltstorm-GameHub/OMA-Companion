import type { LucideIcon } from "lucide-react";
import type { OmaProduct } from "@/components/OmaWordmark";
import {
  Bell, CalendarDays, Clapperboard, Coins, Gamepad2, Handshake, Heart, Home, Lightbulb, ScrollText, Server, Trophy, User, Users,
} from "@/components/icons";

/**
 * Navigation nach dem Designentwurf (OMA 2.0, docs/specs/00-design.md): eine Gliederung, zwei
 * Darstellungen. Desktop = Seitenleiste (MAIN + COMMUNITY), Handy = untere Leiste (MOBILE).
 *
 * Die URLs bleiben die der laufenden App (/dashboard, /leaderboard, /profile …), weil Bot-Nachrichten,
 * Push-Mitteilungen und geteilte Links darauf zeigen. "Werkbank" und "Ideen-Board" aus dem Entwurf
 * sind hier zusammen das Community-Board; eine eigene Turnier-Liste gibt es nicht (Turniere = Events).
 */
export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Weitere Pfade, bei denen dieser Eintrag als aktiv gilt (Unterseiten mit anderem Präfix). */
  alsoActiveOn?: string[];
  /** Abzeichen für offene Umfragen anzeigen (nur Events). */
  pollBadge?: boolean;
  /** Unterseiten — klappen in der Seitenleiste (ab lg) unter dem Eintrag auf, sobald der Bereich aktiv ist.
   *  Am Handy stehen dieselben Unterseiten als Reiter oben auf der Seite. */
  children?: NavChild[];
}

export interface NavChild {
  href: string;
  label: string;
  /** Weitere Pfade (Präfixe), bei denen der Untereintrag aktiv ist */
  alsoActiveOn?: string[];
  /** Nur genau diese URL (nicht ihre Unterpfade) — z. B. die Liste unter /events */
  exact?: boolean;
  /** Nur für eingeloggte Mitglieder */
  auth?: boolean;
  /** Zahl offener Aufgaben am Eintrag (wird in der Seitenleiste nachgeladen) */
  count?: "eventManage" | "boardOffice" | "roadmapNew";
  /** Eigenes OMA-Produkt: OMA-Logo vor dem Namen in Produktfarbe (components/OmaWordmark.tsx) */
  brand?: OmaProduct;
}

/** Unterseiten des Events-Bereichs (Seitenleiste; am Handy: components/events/EventsSectionNav) */
export const EVENTS_SUBNAV: NavChild[] = [
  { href: "/events", label: "Alle Events", exact: true, alsoActiveOn: ["/tournament", "/events/series"] },
  { href: "/events/vorhersagen", label: "Vorhersagen" },
  { href: "/events/verwalten", label: "Verwalten", auth: true, count: "eventManage" },
];

/** Unterseiten des Games-Bereichs (Seitenleiste; am Handy: components/games/GamesSectionTabs) */
// /games = Übersicht mit beiden OMA-Produkten, /spiele = OMA GameSwipe, /games/blocks = OMA Blocks.
export const GAMES_SUBNAV: NavChild[] = [
  { href: "/games", label: "Übersicht", exact: true },
  { href: "/spiele", label: "GameSwipe", brand: "gameSwipe" },
  { href: "/games/blocks", label: "Blocks", brand: "blocks" },
  { href: "/shop", label: "Shop" },
];

/** Unterseiten des Community-Boards (Seitenleiste; am Handy: components/community/BoardSectionNav) */
export const BOARD_SUBNAV: NavChild[] = [
  { href: "/community-board", label: "Feed", exact: true, alsoActiveOn: ["/community-board/report", "/community-board/idea", "/community-board/album", "/interviews"] },
  { href: "/community-board/buero", label: "Büro", auth: true, count: "boardOffice" },
  { href: "/community-board/roadmap", label: "Roadmap", count: "roadmapNew" },
];

/** Unterseiten des OMA Hubs (Seitenleiste; am Handy: components/hub/HubSectionNav) */
export const HUB_SUBNAV: NavChild[] = [
  { href: "/hub", label: "Spendenpool", exact: true },
  { href: "/hub/fanshop", label: "Fanshop" },
  { href: "/hub/downloads", label: "Downloads" },
  { href: "/hub/wallpaper", label: "Wallpaper-Studio" },
  { href: "/hub/studio", label: "Studio-App" },
];

export function isChildActive(pathname: string, child: NavChild): boolean {
  const hit = (p: string) => pathname === p || pathname.startsWith(`${p}/`);
  if (child.exact ? pathname === child.href : hit(child.href)) return true;
  return (child.alsoActiveOn ?? []).some(hit);
}

const CLIP_PATHS = ["/clip-des-monats", "/clip-des-jahres"];
const COMMUNITY_BOARD_PATHS = ["/interviews"];

export const MAIN_NAV: NavItem[] = [
  { href: "/dashboard", label: "Übersicht", icon: Home },
  { href: "/events", label: "Events", icon: CalendarDays, alsoActiveOn: ["/tournament"], pollBadge: true, children: EVENTS_SUBNAV },
  { href: "/games", label: "Games", icon: Gamepad2, alsoActiveOn: ["/spiele", "/shop"], children: GAMES_SUBNAV },
  { href: "/leaderboard", label: "Rangliste", icon: Trophy },
];

export const COMMUNITY_NAV: NavItem[] = [
  { href: "/community-board", label: "Community-Board", icon: Lightbulb, alsoActiveOn: COMMUNITY_BOARD_PATHS, children: BOARD_SUBNAV },
  { href: "/squads", label: "Squads", icon: Users },
  { href: "/clip-galerie", label: "Clips", icon: Clapperboard, alsoActiveOn: CLIP_PATHS },
  { href: "/servers", label: "Gameserver", icon: Server },
  { href: "/hub", label: "OMA Hub", icon: Heart, children: HUB_SUBNAV },
];

/** Persönliche Bereiche: am Desktop im Avatar-Menü, am Handy unter "Ich". */
export const ME_NAV: NavItem[] = [
  { href: "/profile", label: "Mein Profil", icon: User },
  { href: "/quests", label: "Quests", icon: ScrollText },
  { href: "/points", label: "Münzen-Verlauf", icon: Coins },
  { href: "/benachrichtigungen", label: "Benachrichtigungen", icon: Bell },
];

export const MOBILE_NAV: NavItem[] = [
  { href: "/dashboard", label: "Übersicht", icon: Home },
  { href: "/events", label: "Events", icon: CalendarDays, alsoActiveOn: ["/tournament"], pollBadge: true },
  { href: "/games", label: "Games", icon: Gamepad2, alsoActiveOn: ["/spiele", "/shop"] },
  {
    href: "/community",
    label: "Community",
    icon: Handshake,
    alsoActiveOn: ["/leaderboard", "/community-board", "/squads", "/clip-galerie", "/servers", "/hub", ...CLIP_PATHS, ...COMMUNITY_BOARD_PATHS],
  },
  { href: "/profile", label: "Ich", icon: User, alsoActiveOn: ["/quests", "/points", "/benachrichtigungen"] },
];

function matches(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function isActive(pathname: string, item: NavItem): boolean {
  return matches(pathname, item.href) || (item.alsoActiveOn ?? []).some((p) => matches(pathname, p));
}
