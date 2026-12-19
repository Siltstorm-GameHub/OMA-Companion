import {
  Sparkles, Tv2, Swords, LayoutGrid, Table2, Trophy, Users, TrendingUp, CalendarClock, Clapperboard, Radio,
  Megaphone, Link2, Monitor, Info, Heart, Star, Target, Camera, User, AtSign,
} from "@/components/icons";
import type { EditorElementOption } from "./LayoutEditor";
import type { ElementKey, ProfileElementKey } from "./types";
import type { PauseElementKey, ClipElementKey } from "./sceneLayouts";
import type { TwitchElementKey } from "./twitchTypes";
import { CAMERA_WIDTH, type FrameElementKey } from "./frames";

/** Elemente des Layout-Editors — gemeinsam für Overlay-Einstellungen und Live-Steuerung. */

export const EVENT_EDITOR_OPTIONS: EditorElementOption<ElementKey>[] = [
  { key: "brand",        label: "OMA-Logo & Ich",       icon: Sparkles,   fixed: true },
  { key: "liveinfo",     label: "Live / Event / Spiel", icon: Tv2 },
  { key: "ticker",       label: "Aktuelles Match",      icon: Swords },
  { key: "bracket",      label: "Turnierbaum",          icon: LayoutGrid, hint: "nur K.-o.-Turniere" },
  { key: "table",        label: "Tabelle",              icon: Table2,     hint: "Liga, Matches, FFA" },
  { key: "seriesTable",  label: "Reihentabelle",        icon: Trophy,     hint: "nur Eventreihen" },
  { key: "participants", label: "Teilnehmer",           icon: Users },
];

export const PROFILE_EDITOR_OPTIONS: EditorElementOption<ProfileElementKey>[] = [
  { key: "brand",       label: "OMA-Logo & Ich", icon: Sparkles, fixed: true },
  { key: "rank",        label: "Rang",           icon: TrendingUp },
  { key: "nextEvent",   label: "Nächstes Event", icon: CalendarClock, hint: "passend zu deinem Spiel zuerst" },
  { key: "community",   label: "Clips",          icon: Clapperboard,  hint: "Clip des Monats, Umfrage, Wanderpokal" },
  { key: "liveMembers", label: "Gerade live",    icon: Radio,         hint: "Raid-Tipps" },
];

export const PAUSE_EDITOR_OPTIONS: EditorElementOption<PauseElementKey>[] = [
  { key: "title",     label: "Titel",                icon: Megaphone,    hint: "Logo, Pausentext, Kanal" },
  { key: "main",      label: "Turnier / Events",     icon: LayoutGrid,   hint: "Tabelle bzw. Turnierbaum, ohne Event: nächste Events" },
  { key: "info",      label: "Live / Event / Spiel", icon: Tv2,          hint: "nur während Events" },
  { key: "match",     label: "Aktuelles Match",      icon: Swords,       hint: "nur während Events" },
  { key: "series",    label: "Reihentabelle",        icon: Trophy,       hint: "nur Eventreihen" },
  { key: "community", label: "Clips",                icon: Clapperboard, hint: "nur ohne Event" },
  { key: "live",      label: "Gerade live",          icon: Radio,        hint: "nur ohne Event" },
  { key: "clips",     label: "Community-Clips",      icon: Monitor,      hint: "Clip-Loop mitten in der Pause; ohne andere Inhalte automatisch" },
  { key: "footer",    label: "Fußzeile",             icon: Link2,        hint: "Link zur App bzw. gemeinsam Streamende" },
];

/** Twitch-Kacheln — nur sichtbar mit Twitch-Login im Profil (Follower/Subs). */
export const TWITCH_EDITOR_OPTIONS: EditorElementOption<TwitchElementKey>[] = [
  { key: "lastFollower", label: "Letzter Follower", icon: Heart },
  { key: "lastSub",      label: "Letzter Sub",      icon: Star,   hint: "auch Geschenk-Subs" },
  { key: "followGoal",   label: "Follower-Ziel",    icon: Target, hint: "Ziel unter „Alerts“ festlegen" },
];

export const CLIP_EDITOR_OPTIONS: EditorElementOption<ClipElementKey>[] = [
  { key: "title",   label: "Titel",        icon: Megaphone, hint: "Text, Countdown, Kanal" },
  { key: "player",  label: "Clip-Player",  icon: Monitor,   hint: "inkl. Logo-Karte zwischen den Clips" },
  { key: "caption", label: "Clip-Info",    icon: Info,      hint: "Titel, Kanal, Spiel" },
  { key: "live",    label: "Raid-Tipps",   icon: Radio,     hint: "nur im Outro: wer aus der Community gerade live ist" },
  { key: "footer",  label: "Fußzeile",     icon: Link2,     hint: "nächstes Event, sonst Link zur App" },
];

/** Rahmen-Ebene (Spiel- und Pausen-Szene) — standardmäßig alles aus. */
export const FRAME_EDITOR_OPTIONS: EditorElementOption<FrameElementKey>[] = [
  { key: "camera",    label: "Kamera-Rahmen", icon: Camera, hint: "innen durchsichtig – Kamera in OBS darunter", resizable: CAMERA_WIDTH },
  { key: "nameplate", label: "Name & Kanal",  icon: User },
  { key: "socials",   label: "Social-Leiste", icon: AtSign, hint: "Einträge oben festlegen" },
];
