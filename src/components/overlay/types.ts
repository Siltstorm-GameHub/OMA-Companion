/**
 * Gemeinsame Typen und Maße der OBS-Overlays (Event-, Profil- und Streamer-Overlay). Bewusst ohne
 * "use client" und ohne React-Abhängigkeit, damit auch Server-Code (Streams, Layout-Parser,
 * Speichern der Einstellungen) dieselben Definitionen nutzt.
 */
import type { SongKey } from "@/lib/music/event-song";
import type { SeriesRankingRow } from "@/lib/seriesRanking";
import type { PauseWidgets, ClipWidgets, CameraScene } from "./sceneLayouts";
import type { TwitchElementKey, OverlayTwitch, AlertConfig } from "./twitchTypes";
import type { OverlayTheme } from "./theme";
import type { EventLook } from "./eventLook";
import type { FrameElementKey, FrameConfig } from "./frames";

export type OverlayEntry = {
  id: string;
  userId: string | null;
  teamId: string | null;
  placement: number | null;
  score: number | null;
  statsJson: string | null;
};

export type OverlayMatch = {
  id: string;
  round: number;
  position: number;
  title: string | null;
  player1Id: string | null;
  player2Id: string | null;
  winnerId: string | null;
  score1: number | null;
  score2: number | null;
  playedAt: string | null;
  entries: OverlayEntry[];
  /** Nur "Gruppenphase + K.O.": Gruppe des Gruppenspiels, null = K.O.-Runde */
  groupIndex?: number | null;
  /** Spiel um Platz 3 (K.O.-Runde) */
  isThirdPlace?: boolean;
  /** K.O.-Runde mit Hin- und Rückspiel: 1 = Hinspiel, 2 = Rückspiel */
  leg?: number | null;
  /** Vom Admin als "läuft gerade" markiert */
  startedAt?: string | Date | null;
};

export type OverlayUser = { id: string; name: string | null; username: string | null; image: string | null; rankPoints: number };
export type OverlayParticipant = { userId: string; user: OverlayUser };

/** In diesem Projekt hält `name` die rohe (meist kleingeschriebene) Discord-Login-Kennung,
 *  `username` den vom User selbst gepflegten Anzeigenamen mit korrekter Groß-/Kleinschreibung —
 *  daher hier wie im Rest der App `username` zuerst. */
export function displayName(u: OverlayUser | undefined | null): string {
  return u?.username ?? u?.name ?? "Unbekannt";
}

export type OverlayStreamer = {
  id: string;
  name: string | null;
  username: string | null;
  image: string | null;
  rankPoints: number;
  twitchLogin: string | null;
};

export type SeriesTable = { seriesName: string; ranking: SeriesRankingRow[] };

/** Inhalt des Event-Overlays, so wie ihn der Stream liefert (siehe lib/overlay-state.ts). */
export type EventOverlayState = {
  id: string;
  title: string;
  status: string;
  format: string | null;
  tournamentStatus: string | null;
  game: string | null;
  statFields: string | null;
  /** Nur avg_stats: höchster oder niedrigster Ø gewinnt (siehe resolveAvgDirection) — fehlt = "high" */
  avgDirection?: "high" | "low";
  /** Nur avg_stats: "Endplatzierung tracken" an — der Ø Platz entscheidet (siehe avg-stats.ts) */
  avgPlacement?: boolean;
  matches: OverlayMatch[];
  participants: OverlayParticipant[];
  /** Profildaten des Streamers, dem dieses Overlay gehört — null bei Event-Links ohne
   *  `streamer`-Parameter oder wenn der User seither gelöscht wurde. */
  streamer: OverlayStreamer | null;
  /** Tabellenpunkte je User, die dieses Event zu seiner Eventreihe beiträgt — leer, wenn das Event
   *  zu keiner Reihe gehört oder die Spielphase noch nicht abgeschlossen ist. */
  ligaPunkteByUser: Record<string, number>;
  /** Nur FFA-Formate: Eventpunkte je User (Stats × Punkte + Punkte je Rundenplatz) — bestimmen wie
   *  auf der Turnierseite die Reihenfolge des Gesamtrankings. Leer/fehlt = keine Eventpunkte. */
  eventPointsByUser?: Record<string, number>;
  /** Team-Events: Team-Meldung je Spieler (steht im Spielplan statt der User-ID) — fehlt bei Einzel-Events. */
  teamByUser?: Record<string, string>;
  /** Reihentabelle (separat von der Einzelevent-"table") — null, wenn das Event
   *  zu keiner Reihe gehört. */
  seriesTable: SeriesTable | null;
  /** Live-Steuerung durchs Touchscreen-Widget (Event.overlayControlJson, siehe schema.prisma) —
   *  `hidden` blendet Elemente unabhängig vom Layout aus, `zoom` zeigt genau ein Element als
   *  Vollbild-Kachel, `scene` = "Pause für alle", `announcement` = Durchsage. */
  control: EventControl;
  /** Erster Abschluss (ISO) — null, solange das Event läuft. Treibt die Siegerehrung. */
  completedAt: string | null;
  /** Overlay-Look des Events bzw. seiner Reihe — null = keiner (siehe eventLook.ts). */
  look?: EventLook | null;
  /** Event-Song für Intro, Pause und Siegerehrung (lib/music/event-song.ts) — fehlt bei älteren Servern. */
  song?: SongKey;
  /** Eventreihe des Events (für eigene Design-Regeln je Reihe, siehe themeRules.ts). */
  seriesId?: string | null;
  /** Endergebnis fürs Overlay (Siegerehrung) — null, solange das Event nicht abgeschlossen ist. */
  ceremony: OverlayCeremony | null;
};

/** Durchsage des Veranstalters (Widget) — erscheint als Laufband in allen Overlays des Events. */
export type OverlayAnnouncement = {
  /** Wechselt bei jeder neuen Durchsage — lässt das Banner neu einfliegen. */
  id: string;
  text: string;
  /** Ende der Anzeige (ms seit Epoch), null = bis zum Zurücknehmen. */
  until: number | null;
  /** Restzeit bis `until` als Countdown im Banner zeigen. */
  countdown: boolean;
};

/** Event-weite Live-Steuerung (Event.overlayControlJson). */
export type EventControl = {
  hidden: ElementKey[];
  zoom: ElementKey | null;
  /** "pause" = alle Overlays des Events zeigen die Pausen-Szene, null = normal. */
  scene: "pause" | null;
  announcement: OverlayAnnouncement | null;
};

export const EMPTY_EVENT_CONTROL: EventControl = { hidden: [], zoom: null, scene: null, announcement: null };
export const ANNOUNCEMENT_MAX_LENGTH = 120;

/** Siegerehrung: Platzierungen (gleichplatzierte in einer Gruppe), MVP. */
export type OverlayCeremony = {
  /** Platzierungen von oben, je Platz eine Liste (Gleichstand = mehrere User). */
  placements: string[][];
  mvpUserId: string | null;
};

/** Wie lange die Siegerehrung nach dem Abschluss läuft und wie lange das Streamer-Overlay das
 *  beendete Event danach noch zeigt (Siegerehrung + Endstand), bevor es ins Profil wechselt. */
export const CEREMONY_MS = 60_000;
export const COMPLETED_HOLD_MS = 4 * 60_000;

export type UpcomingEvent = {
  id: string; title: string; startAt: string; game: string | null; coverUrl: string | null;
  /** Spiel passt zu dem, was der Streamer gerade auf Twitch spielt — wird zuerst gezeigt. */
  matchesCurrentGame: boolean;
};

/** Ein Eintrag der Community-Kachel (rotiert intern durch alle vorhandenen). */
export type CommunityItem =
  | { kind: "clip"; label: string; title: string; thumbnailUrl: string | null; by: string | null }
  | { kind: "poll"; question: string; options: { label: string; percent: number }[]; totalVotes: number; ended: boolean }
  | { kind: "wanderpokal"; holders: { title: string; name: string; image: string | null; winCount: number }[] };

/** Ein gerade live streamendes Community-Mitglied (Raid-Tipp). */
export type LiveMember = { userId: string; name: string; image: string | null; twitchLogin: string; game: string; viewers: number; title: string };

/** Inhalt des persönlichen Profil-Overlays (kein Turnierkontext). */
export type ProfileOverlayState = {
  id: string;
  name: string | null;
  username: string | null;
  image: string | null;
  twitchLogin: string | null;
  rankPoints: number;
  rankLabel: string;
  /** Spiel, das der Streamer gerade auf Twitch eingestellt hat (null = nicht live). */
  currentGame: string | null;
  upcomingEvents: UpcomingEvent[];
  community: CommunityItem[];
  liveMembers: LiveMember[];
};

// ── Layout ────────────────────────────────────────────────────────────────────

/** `cycle` lässt ein Element abwechselnd für `onSec` sichtbar und für `offSec` unsichtbar
 *  sein statt dauerhaft zu stehen — z.B. um Platz mit dem Gameplay zu teilen, ohne zu stapeln. */
export type ElementCycle = { onSec: number; offSec: number };
/** Position in Prozent von 1920×1080 (oben links des Elements), optional Größe und Zyklus. */
/** `w` = feste Breite in px (nur frei skalierbare Bausteine wie der Kamera-Rahmen; ersetzt `scale`). */
export type LayoutEntry = { x: number; y: number; scale?: number; cycle?: ElementCycle; w?: number };
export type LayoutPositions<K extends string> = Partial<Record<K, LayoutEntry>>;

/** Ein vollständiges Layout: welche Elemente wo stehen plus Rotationstakt gestapelter Elemente. */
export type OverlayLayout<K extends string> = { elements: LayoutPositions<K>; rotateSeconds: number };

/** Frei platzierbare Elemente des Event-Overlays. "brand" ist als einziges fix und nie Teil
 *  eines Stapels (siehe STACKABLE_ELEMENTS) — alle anderen dürfen sich zu einer rotierenden
 *  Gruppe stapeln, wenn der Streamer sie in den Einstellungen aufeinander zieht. */
export type ElementKey = "brand" | "liveinfo" | "ticker" | "bracket" | "table" | "seriesTable" | "participants";
export const ELEMENT_KEYS: ElementKey[] = ["brand", "liveinfo", "ticker", "bracket", "table", "seriesTable", "participants"];
export const STACKABLE_ELEMENTS: ElementKey[] = ["liveinfo", "ticker", "bracket", "table", "seriesTable", "participants"];

/** Elemente des persönlichen Profil-Overlays — kleinerer Satz, da kein Turnierkontext existiert. */
export type ProfileElementKey = "brand" | "rank" | "nextEvent" | "community" | "liveMembers";
export const PROFILE_ELEMENT_KEYS: ProfileElementKey[] = ["brand", "rank", "nextEvent", "community", "liveMembers"];
export const PROFILE_STACKABLE: ProfileElementKey[] = ["rank", "nextEvent", "community", "liveMembers"];

/** Nominelle Kachelgrößen (px bei 1920×1080) — für die Kollisionsvermeidung beim Ziehen in
 *  den Einstellungen und für die Breite der jeweils aktiven Kachel im Overlay selbst. Etwas
 *  großzügiger als die tatsächliche Mindestgröße bemessen (Inhalt variiert), damit sich
 *  Elemente in den Einstellungen auch bei mehr Inhalt nie ungewollt berühren. */
/** Einheitliche Kachelmaße: EINE Breite, drei Höhen. Gleich große Kacheln lassen sich passgenau
 *  stapeln und rotieren ohne Größensprung; ein gemischter Stapel nimmt fest die größte Höhe an. */
export const TILE_WIDTH = 460;
export const TILE_HEIGHT = { bar: 90, card: 200, panel: 340 } as const;
const BAR = { width: TILE_WIDTH, height: TILE_HEIGHT.bar };
const CARD = { width: TILE_WIDTH, height: TILE_HEIGHT.card };
const PANEL = { width: TILE_WIDTH, height: TILE_HEIGHT.panel };

export const ELEMENT_SIZE: Record<ElementKey, { width: number; height: number }> = {
  brand:        BAR,
  liveinfo:     BAR,
  ticker:       BAR,
  bracket:      PANEL,
  table:        PANEL,
  seriesTable:  PANEL,
  participants: PANEL,
};

export const PROFILE_ELEMENT_SIZE: Record<ProfileElementKey, { width: number; height: number }> = {
  brand:       BAR,
  rank:        CARD,
  nextEvent:   CARD,
  community:   CARD,
  liveMembers: CARD,
};

export const DEFAULT_ROTATE_SECONDS = 14;
export const EDGE_MARGIN = 28;    // Abstand aller Kacheln zum Bildschirmrand
export const PANEL_FADE_MS = 900;
export const CYCLE_FADE_MS = 1000;
export const ZOOM_EXIT_MS = 500; // muss zur oma-zoom-out-Animationsdauer in MotionStyles passen
/** Platz, den der Panel-Rahmen selbst braucht (Innenabstand, Rahmen, Überschrift) — der Rest der
 *  Kachelhöhe gehört dem Inhalt, damit Listen und Karten die Kachel bis unten ausfüllen. */
export const PANEL_CHROME = 62;
export const PANEL_LIST_HEIGHT = TILE_HEIGHT.panel - PANEL_CHROME; // Listen scrollen intern statt die Kachel wachsen zu lassen
export const PANEL_LIST_HEIGHT_COMPACT = PANEL_LIST_HEIGHT;
/** Inhaltshöhe der Karten (Nächstes Event, Clips, Gerade live). */
export const CARD_BODY_HEIGHT = TILE_HEIGHT.card - PANEL_CHROME;

/** Die fünf Größenstufen der Kacheln (Editor und Live-Steuerung) — klein bis groß. */
export const SCALE_STEPS = [
  { value: 0.7, label: "XS", title: "Sehr klein" },
  { value: 0.85, label: "S", title: "Klein" },
  { value: 1, label: "M", title: "Normal" },
  { value: 1.15, label: "L", title: "Groß" },
  { value: 1.3, label: "XL", title: "Sehr groß" },
] as const;

/** Nächstgelegene Größenstufe (ältere Layouts hatten stufenlose Werte). */
export function snapScale(scale: number | undefined): number {
  const s = scale ?? 1;
  return SCALE_STEPS.reduce((best, step) => (Math.abs(step.value - s) < Math.abs(best - s) ? step.value : best), 1 as number);
}
export const TICKER_ENTRIES_WIDTH = 400; // Feste Breite für die FFA-Mitspielerliste im Match-Ticker

/** Payload des festen Streamer-Links: zeigt das gerade gestreamte Event, sonst das Profil. */
export type StreamerOverlayPayload = (
  | { mode: "event"; eventId: string; event: EventOverlayState; layout: OverlayLayout<ElementKey> }
  | {
      mode: "profile"; profile: ProfileOverlayState; layout: OverlayLayout<ProfileElementKey>;
      /** Eigene Live-Steuerung, aufs Profil-Overlay zugeschnitten (im Event-Modus steckt sie in event.control). */
      profileControl: { hidden: ProfileElementKey[]; zoom: ProfileElementKey | null };
    }
) & {
  /** Daten des Streamers selbst — braucht auch die Pausen-Szene im Event-Modus. */
  streamer: OverlayStreamer;
  /** Text der Pausen-Szene (null = Standardtext). */
  pauseText: string | null;
  /** Leicht-Modus: keine Unschärfe-/Glas-Effekte, keine Dauer-Animationen. */
  lite: boolean;
  /** Übergänge beim Szenenwechsel und Einflug der Kacheln (Einstellung, Standard an). */
  sceneTransitions: boolean;
  /** Per Live-Steuerung gewählte Szene — gilt für den Link ohne `&scene=`. */
  scene: OverlayScene;
  /** Hintergrund der Pausen-Szene (Schlüssel aus pauseBackgrounds.ts). */
  pauseBackground: string;
  /** Einstellungen der Clip-Szenen (Intro, Clips, Outro). */
  clips: ClipSceneConfig;
  /** Ende des Intro-Countdowns (ms seit Epoch), per Live-Steuerung gestartet — null = kein Countdown. */
  countdownUntil: number | null;
  /** "Nächster Clip" aus der Live-Steuerung (Zeitstempel, jede Änderung = weiterspringen). */
  clipSkip: number | null;
  /** Widgets der Pausen- und der Clip-Szenen (gespeichert oder Standard). */
  pauseLayout: PauseWidgets;
  clipLayout: ClipWidgets;
  /** Kamera-Szene: Variante, Widgets, Leisten (gespeichert oder Standard). */
  cameraScene: CameraScene;
  /** "Zusammen ansehen": laufende Einladungs-Session oder Mitstreamer im selben Event (null = keins). */
  together: OverlayTogether | null;
  /** Hinweis "Gemeinsam mit …" in der Marken-Kachel zeigen (Einstellung, Standard an). */
  togetherHint: boolean;
  /** Eigenen Turnierstand in „Logo & Kanal“ zeigen (fehlt bei älteren Servern = ja). */
  statusHint?: boolean;
  /** Andere Community-Mitglieder, die gerade live sind (Raid-Tipps fürs Outro), höchstens 4. */
  raidTips: LiveMember[];
  /** Chats anderer Community-Kanäle, die gerade live sind und dazugeschaltet sind (Einstellung „Chat“). */
  communityChat: { login: string; name: string }[];
  /** Nur im OMA Hub Studio: Den Chat zeigt dort der Multichat des Programms. true = er liegt im Rahmen der Kamera-Szene, false = nicht. */
  studioChat?: boolean;
  /** Twitch-Kanallogos der Chat-Kanäle (Login → Bild-URL), für die Markierung im Overlay-Chat. */
  chatLogos: Record<string, string>;
  /** Twitch-Daten (nur mit Twitch-Login im Profil, sonst null). */
  twitch: OverlayTwitch | null;
  twitchLayout: OverlayLayout<TwitchElementKey>;
  /** Per Live-Steuerung ausgeblendete Twitch-Kacheln. */
  twitchHidden: TwitchElementKey[];
  alerts: AlertConfig;
  /** Design des Overlays (Stil-Vorlage + eigene Regler), siehe theme.ts. */
  theme: OverlayTheme;
  /** Grundstil des Streamers ohne Event-Look und Regeln – für Looks aus dem Studio (studioLook.ts). */
  ownTheme?: OverlayTheme;
  /** Woher das Design kommt (eigenes, Event-Look, eigener Stil in Event-Farben) — nur zur Anzeige. */
  themeSource?: "own" | "event" | "colors";
  /** Rahmen-Ebene (Kamera-Rahmen, Namensbanner, Social-Leiste) der Spiel- und der Pausen-Szene. */
  frameLayout: OverlayLayout<FrameElementKey>;
  pauseFrameLayout: OverlayLayout<FrameElementKey>;
  frames: FrameConfig;
};

/** Gemeinsames Streamen — Grundlage für den Overlay-Hinweis und die OBS-Chat-Quelle. */
export type OverlayTogether = {
  /** Mitstreamer, die gerade live sind — leer = kein Hinweis im Overlay. */
  partners: string[];
  /** Kanäle des gemeinsamen Chats, der eigene zuerst. */
  channels: { login: string; name: string }[];
  /** Link für Zuschauer ohne https://, z.B. "oma-app.de/z/abcd2345". */
  link: string;
};

/** Szenen des festen Streamer-Links (`&scene=…`) — je OBS-Szene eine eigene Browser-Quelle. */
// "rewind": die neueste Ausgabe von OMA Rewind als Folien-Schleife (components/news/NewsOverlayView.tsx)
export type OverlayScene = "gameplay" | "pause" | "camera" | "intro" | "clips" | "outro" | "rewind";
export const OVERLAY_SCENES: OverlayScene[] = ["gameplay", "pause", "camera", "intro", "clips", "outro", "rewind"];
export const DEFAULT_PAUSE_TEXT = "Gleich geht's weiter";
export const DEFAULT_INTRO_TEXT = "Stream startet gleich";
export const DEFAULT_OUTRO_TEXT = "Danke fürs Zuschauen!";

/** Welche Community-Clips der Loop zeigt. */
export type ClipSource = "all" | "top" | "recent" | "game";
export const CLIP_SOURCES: ClipSource[] = ["all", "top", "recent", "game"];

export const SCENE_LABELS: Record<OverlayScene, string> = {
  gameplay: "Spiel", pause: "Pause", camera: "Kamera", intro: "Intro", clips: "Clips", outro: "Outro", rewind: "Rewind",
};

export type ClipSceneConfig = {
  source: ClipSource;
  /** Clips stumm abspielen — schützt vor Problemen mit Musik in fremden Clips. */
  muted: boolean;
  /** Clips mit Alters-Hinweis (Spiele ab 18, gekennzeichnete Kanäle) im eigenen Overlay zeigen, Standard an. */
  mature: boolean;
  /** Lautstärke der OMA-Musik in Pause, Intro, Outro und Rewind, 0 bis 100. Standard 0 = aus. */
  music: number;
  /** Eigener Text der Intro- bzw. Outro-Szene, null = Standardtext. */
  introText: string | null;
  outroText: string | null;
};

/** Ein Clip im Community-Clip-Loop (Twitch-Clip, normal über den offiziellen Player eingebettet). */
export type OverlayClip = {
  id: string;
  /** Der Twitch-Player zeigte nur den Alters-Hinweis, der Kanal erlaubt aber das Abspielen als Video. */
  direct?: boolean;
  title: string;
  /** Anzeigename und Login des Kanals, auf dem der Clip entstand. */
  channel: string;
  channelLogin: string;
  /** Wer den Clip geschnitten hat. */
  creator: string;
  durationSec: number;
  views: number;
  game: string | null;
  /** Twitch-Game-ID — für die Erkennung von Spielen ab 18 (Alters-Hinweis im Player). */
  gameId: string | null;
  createdAt: string;
  thumbnailUrl: string;
};

/** Einstellungsseite des festen Streamer-Links (in der App, Login nötig). */
export const STREAMER_OVERLAY_SETTINGS_PATH = "/profile/overlay";

/** Live-Steuerung des eigenen Streamer-Overlays (User.overlayControlJson). Schlüssel sind
 *  Element-Schlüssel beider Modi (ElementKey bzw. ProfileElementKey). */
export type OverlayControl = {
  hidden: string[];
  zoom: string | null;
  /** Zeitpunkt (ms), ab dem der Zoom automatisch endet — null = bis zum Zurücksetzen. */
  zoomUntil: number | null;
  /** Aktive Szene des Links ohne `&scene=` (Spiel, Pause, Kamera, Intro, Clips, Outro). */
  scene: OverlayScene;
  /** Ende des Intro-Countdowns (ms seit Epoch), null = keiner. */
  countdownUntil: number | null;
  /** Zeitpunkt des letzten "Nächster Clip" (ms) — jede Änderung springt im Clip-Loop weiter. */
  clipSkip: number | null;
  /** Welches laufende Event der Turniermodus zeigt: Event-ID, "none" = keins, null = automatisch. */
  eventChoice: string | null;
};

export const ELEMENT_LABELS: Record<ElementKey, string> = {
  brand: "Logo & Kanal",
  liveinfo: "Live / Event / Spiel",
  ticker: "Aktuelles Match",
  bracket: "Turnierbaum",
  table: "Tabelle",
  seriesTable: "Reihentabelle",
  participants: "Teilnehmer",
};

export const PROFILE_ELEMENT_LABELS: Record<ProfileElementKey, string> = {
  brand: "Logo & Kanal",
  rank: "Rang",
  nextEvent: "Nächstes Event",
  community: "Clips",
  liveMembers: "Gerade live",
};

/** Elemente, die sich groß einblenden lassen — die Marke und die schmalen Info-Kacheln nicht. */
export const ZOOMABLE_ELEMENTS: ElementKey[] = ["ticker", "bracket", "table", "seriesTable", "participants"];
export const ZOOMABLE_PROFILE_ELEMENTS: ProfileElementKey[] = ["nextEvent", "community", "liveMembers", "rank"];
