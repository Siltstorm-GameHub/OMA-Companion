/**
 * OMA Soundtrack (/hub/soundtrack): Reihenfolge, Bild und Herkunft der Lieder.
 *
 * Wichtig: Die Lieder dürfen wir abspielen und einbauen, aber NICHT als Datei zum Herunterladen anbieten. Die Lizenz von
 * Pixabay verbietet die Weitergabe unveränderter Inhalte für sich allein („Standalone“, pixabay.com/service/license-summary).
 * Der Download führt deshalb zum Original (`original.url`), das dort für alle kostenlos ist.
 */
import { songLabel, type SongKey } from "./event-song";
import { TRACKS } from "./tracks";

/** So lange blendet die Soundtrack-Seite ein Lied am Ende aus (die Dateien enden für die Schleife ohne Schluss) */
export const FADE_OUT = 4;

export interface SoundtrackSong {
  key: SongKey;
  /** Wo es in der Community läuft */
  use: string;
  mood: string;
  /** Hintergrund aus public/overlay/pause */
  image: string;
  color: string;
  original: { title: string; artist: string; url: string };
}

const px = (path: string) => `https://pixabay.com/music/${path}/`;

export const SOUNDTRACK: SoundtrackSong[] = [
  { key: "epic", use: "Competitive-Events", mood: "Baut sich langsam auf, dann episch", image: "esports", color: "#2dd4bf",
    original: { title: "Hard Rock Sport", artist: "331music", url: px("hard-rock-hard-rock-sport-603074") } },
  { key: "funRock", use: "Fun-Events", mood: "Rock mit guter Laune", image: "rooftop", color: "#ffb454",
    original: { title: "Indie Energy Fun Rock", artist: "331music", url: px("rock-indie-energy-fun-rock-598341") } },
  { key: "extreme", use: "Specials", mood: "Treibend und sportlich", image: "racing", color: "#ff6b6b",
    original: { title: "Extreme Sport Rock", artist: "bearstockmusic", url: px("hard-rock-extreme-sport-rock-603564") } },
  { key: "punkRock", use: "Level-UP-League", mood: "Laut, schnell, dreckig", image: "neonstreet", color: "#b6f23a",
    original: { title: "Garage Punk Rock", artist: "331music", url: px("old-school-hip-hop-garage-punk-rock-627770") } },
  { key: "classicRock", use: "Training", mood: "Klassischer Rock mit altem Riff", image: "lounge", color: "#5eead4",
    original: { title: "Classic Old School Riff", artist: "331music", url: px("rock-classic-old-school-riff-652294") } },
  { key: "blocks", use: "OMA Blocks", mood: "Flüssiger Drum and Bass", image: "synthwave", color: "#c4b5fd",
    original: { title: "Liquid Drum and Bass", artist: "AudioDollar", url: px("drum-n-bass-liquid-drum-and-bass-477325") } },
  { key: "chill", use: "Pause, Rewind und Replay", mood: "Ruhiger Drum and Bass", image: "mountains", color: "#ffc9a3",
    original: { title: "Neon Sky", artist: "Musinova", url: px("drum-n-bass-neon-sky-liquid-jungle-breakbeat-drum-and-bass-no-vocal-samples-356501") } },
];

export const songTitle = (s: SoundtrackSong): string => songLabel(s.key);
export const songSeconds = (s: SoundtrackSong): number => TRACKS[s.key].end;

/** 83.4 → "1:23" */
export const formatTime = (sec: number): string => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

/** Lautstärke 0..1 an der Stelle `t`: erst am Ende leiser */
export const fadeAt = (t: number, seconds: number): number => Math.max(0, Math.min(1, (seconds - t) / FADE_OUT));
