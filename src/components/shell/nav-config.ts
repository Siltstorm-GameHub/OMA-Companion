import type { LucideIcon } from "lucide-react";
import type { OmaProduct } from "@/components/OmaWordmark";
import {
  CalendarDays, Gamepad2, Handshake, Heart, Home, Lightbulb, Trophy, User, Users,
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
  /** Punkt "Neu seit deinem letzten Besuch" (nur Funktionen — neue Einträge im Änderungsprotokoll) */
  newDot?: boolean;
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
  /** Zahl offener Aufgaben bzw. Punkt für Neues am Eintrag (wird in der Seitenleiste nachgeladen) */
  count?: "eventManage" | "officeNew" | "roadmapNew";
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
// /games = Übersicht mit den OMA-Produkten, /spiele = OMA GameSwipe, /games/blocks = OMA Blocks.
export const GAMES_SUBNAV: NavChild[] = [
  { href: "/games", label: "Übersicht", exact: true },
  { href: "/spiele", label: "GameSwipe", brand: "gameSwipe" },
  { href: "/games/blocks", label: "Blocks", brand: "blocks" },
  { href: "/games/omageddon", label: "OMAgeddon", brand: "omageddon" },
  { href: "/servers", label: "Gameserver" },
  { href: "/shop", label: "Shop" },
];

/** Unterseiten des Community-Boards (Seitenleiste; am Handy: components/community/BoardSectionNav) */
// Clips (Clip des Monats/Jahres, Galerie, einzelne Clips) und Funktionen gehören seit 2026-12 zum Board.
export const BOARD_SUBNAV: NavChild[] = [
  { href: "/community-board", label: "Feed", exact: true, alsoActiveOn: ["/community-board/report", "/community-board/idea", "/community-board/album", "/interviews"] },
  { href: "/clip-galerie", label: "Clips", alsoActiveOn: ["/clip-des-monats", "/clip-des-jahres", "/community-board/clip"] },
  { href: "/funktionen", label: "Funktionen", auth: true, count: "roadmapNew" },
  { href: "/community-board/buero", label: "Büro", auth: true, count: "officeNew" },
];

/** Unterseiten des OMA Hubs (Seitenleiste; am Handy: components/hub/HubSectionNav) */
export const HUB_SUBNAV: NavChild[] = [
  { href: "/hub", label: "Spendenpool", exact: true, alsoActiveOn: ["/hub/spendenpool"] },
  { href: "/hub/fanshop", label: "Fanshop" },
  // Wallpaper-Studio und Soundtrack haben keinen eigenen Eintrag: Die Downloads-Seite verlinkt groß darauf.
  { href: "/hub/downloads", label: "Downloads", alsoActiveOn: ["/hub/wallpaper", "/hub/soundtrack"] },
];

export function isChildActive(pathname: string, child: NavChild): boolean {
  const hit = (p: string) => pathname === p || pathname.startsWith(`${p}/`);
  if (child.exact ? pathname === child.href : hit(child.href)) return true;
  return (child.alsoActiveOn ?? []).some(hit);
}

const CLIP_PATHS = ["/clip-galerie", "/clip-des-monats", "/clip-des-jahres"];
const COMMUNITY_BOARD_PATHS = ["/interviews", "/funktionen", ...CLIP_PATHS];

export const MAIN_NAV: NavItem[] = [
  { href: "/dashboard", label: "Übersicht", icon: Home },
  { href: "/events", label: "Events", icon: CalendarDays, alsoActiveOn: ["/tournament"], pollBadge: true, children: EVENTS_SUBNAV },
  { href: "/games", label: "Games", icon: Gamepad2, alsoActiveOn: ["/spiele", "/shop", "/servers"], children: GAMES_SUBNAV },
  { href: "/leaderboard", label: "Rangliste", icon: Trophy },
];

// Aufgeräumt 2026-12: Clips und Funktionen stehen unter dem Board, Gameserver unter Games. OMA Rewind hat keinen
// eigenen Eintrag (monatliche Ausgabe — Kachel auf der Übersicht, Push, am Handy "Gerade los" auf /community).
export const COMMUNITY_NAV: NavItem[] = [
  // newDot: neue Einträge im Änderungsprotokoll (Funktionen) — sichtbar, solange das Board zugeklappt ist
  { href: "/community-board", label: "Community-Board", icon: Lightbulb, alsoActiveOn: COMMUNITY_BOARD_PATHS, children: BOARD_SUBNAV, newDot: true },
  { href: "/teams", label: "Teams", icon: Users },
  { href: "/hub", label: "OMA Hub", icon: Heart, children: HUB_SUBNAV },
];

export const MOBILE_NAV: NavItem[] = [
  { href: "/dashboard", label: "Übersicht", icon: Home },
  { href: "/events", label: "Events", icon: CalendarDays, alsoActiveOn: ["/tournament"], pollBadge: true },
  { href: "/games", label: "Games", icon: Gamepad2, alsoActiveOn: ["/spiele", "/shop", "/servers"] },
  {
    href: "/community",
    label: "Community",
    icon: Handshake,
    alsoActiveOn: ["/leaderboard", "/community-board", "/teams", "/rewind", "/replay", "/wir", "/hub", ...COMMUNITY_BOARD_PATHS],
  },
  { href: "/profile", label: "Ich", icon: User, alsoActiveOn: ["/quests", "/points", "/benachrichtigungen"] },
];

function matches(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function isActive(pathname: string, item: NavItem): boolean {
  return matches(pathname, item.href) || (item.alsoActiveOn ?? []).some((p) => matches(pathname, p));
}
