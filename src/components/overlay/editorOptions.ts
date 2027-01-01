import {
  Sparkles, Tv2, Swords, LayoutGrid, Table2, Trophy, Users, TrendingUp, CalendarClock, Clapperboard, Radio,
  Heart, Star, Target, Camera, User, AtSign,
} from "@/components/icons";
import type { CanvasElementOption } from "./PositionCanvas";
import type { ClipSource, ElementKey, ProfileElementKey } from "./types";
import type { TwitchElementKey } from "./twitchTypes";
import { CAMERA_WIDTH, type FrameElementKey } from "./frames";

/** Elemente des Overlay-Editors in OMA Hub Studio. */
export type EditorElementOption<K extends string> = CanvasElementOption<K> & {
  /** Kurzer Hinweis unter dem Schalter, z.B. "nur bei K.-o.-Turnieren". */
  hint?: string;
  /** Frei wählbare Breite in px (Regler statt der fünf Größenstufen) — z.B. der Kamera-Rahmen. */
  resizable?: { min: number; max: number; default: number };
};

export const EVENT_EDITOR_OPTIONS: EditorElementOption<ElementKey>[] = [
  { key: "brand",        label: "Logo & Kanal",       icon: Sparkles,   fixed: true },
  { key: "liveinfo",     label: "Live / Event / Spiel", icon: Tv2 },
  { key: "ticker",       label: "Aktuelles Match",      icon: Swords },
  { key: "bracket",      label: "Turnierbaum",          icon: LayoutGrid, hint: "nur K.-o.-Turniere" },
  { key: "table",        label: "Tabelle",              icon: Table2,     hint: "Liga, Matches, FFA" },
  { key: "seriesTable",  label: "Reihentabelle",        icon: Trophy,     hint: "nur Eventreihen" },
  { key: "participants", label: "Teilnehmer",           icon: Users },
];

export const PROFILE_EDITOR_OPTIONS: EditorElementOption<ProfileElementKey>[] = [
  { key: "brand",       label: "Logo & Kanal", icon: Sparkles, fixed: true },
  { key: "rank",        label: "Rang",           icon: TrendingUp },
  { key: "nextEvent",   label: "Nächstes Event", icon: CalendarClock, hint: "passend zu deinem Spiel zuerst" },
  { key: "community",   label: "Clips",          icon: Clapperboard,  hint: "Clip des Monats, Umfrage, Wanderpokal" },
  { key: "liveMembers", label: "Gerade live",    icon: Radio,         hint: "Raid-Tipps" },
];

/** Twitch-Kacheln — nur sichtbar mit Twitch-Login im Profil (Follower/Subs). */
export const TWITCH_EDITOR_OPTIONS: EditorElementOption<TwitchElementKey>[] = [
  { key: "lastFollower", label: "Letzter Follower", icon: Heart },
  { key: "lastSub",      label: "Letzter Sub",      icon: Star,   hint: "auch Geschenk-Subs" },
  { key: "followGoal",   label: "Follower-Ziel",    icon: Target, hint: "Ziel unter Aussehen → Feinschliff → Alerts" },
];

/** Rahmen-Ebene (Spiel- und Pausen-Szene) — standardmäßig alles aus. */
export const FRAME_EDITOR_OPTIONS: EditorElementOption<FrameElementKey>[] = [
  { key: "camera",    label: "Kamera-Rahmen", icon: Camera, hint: "innen durchsichtig – Kamera in OBS darunter", resizable: CAMERA_WIDTH },
  { key: "nameplate", label: "Logo & Kanal",  icon: User },
  { key: "socials",   label: "Social-Leiste", icon: AtSign, hint: "Einträge oben festlegen" },
];

/** Im Spiel steht „Logo & Kanal“ schon bei den Kacheln. */
export const GAME_FRAME_OPTIONS = FRAME_EDITOR_OPTIONS.filter(o => o.key !== "nameplate");

/** Auswahl der Community-Clips für Intro, Clip-Pause und Outro. */
export const CLIP_SOURCE_OPTIONS: { key: ClipSource; label: string; hint: string }[] = [
  { key: "all",    label: "Alle",            hint: "alle Clips der Community, bunt gemischt" },
  { key: "top",    label: "Beliebteste",     hint: "meistgesehene Clips der letzten 90 Tage" },
  { key: "recent", label: "Neueste",         hint: "frische Clips der letzten 30 Tage" },
  { key: "game",   label: "Aktuelles Spiel", hint: "passend zu deinem Twitch-Spiel, sonst Beliebteste" },
];
