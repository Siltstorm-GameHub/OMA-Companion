/**
 * Musikstücke der App als Dateien unter public/music (lizenzfrei von Pixabay, Bearbeiten und Einbau erlaubt).
 * Die Dateien sind aufbereitet: gleich laut, und bei `end` in die Stelle `start` übergeblendet. Der Vorspann läuft so
 * einmal, danach wiederholt sich der Teil dazwischen nahtlos. Neue Datei = neuer Name, sonst spielen Browser die alte.
 */
export interface Track { src: string; /** Sekunden */ start: number; end: number }

export const TRACKS = {
  /** „Liquid Drum and Bass“ von AudioDollar, pixabay.com/music/drum-n-bass-liquid-drum-and-bass-477325 */
  blocks: { src: "/music/blocks-liquid.mp3", start: 24, end: 120 },
  /** „Neon Sky“ von Musinova (pixabay.com), bei uns „OMA Chill“: Rewind, Replay, deren Videos und die Pause im Stream */
  chill: { src: "/music/oma-chill.mp3", start: 10.921, end: 78.2894 },
  // Event-Songs (event-song.ts)
  epic: { src: "/music/event-epic.mp3", start: 24.172, end: 99.172 },
  funRock: { src: "/music/event-fun-rock.mp3", start: 20.8051, end: 99.5551 },
  classicRock: { src: "/music/event-classic-rock.mp3", start: 42.2835, end: 109.4835 },
  extreme: { src: "/music/event-extreme.mp3", start: 24.7757, end: 94.109 },
  punkRock: { src: "/music/event-punk-rock.mp3", start: 30.1859, end: 77.2448 },
} satisfies Record<string, Track>;

/** Kurze Klänge der Karten zwischen den Clips, geschnitten aus „Classic Rock“: Schlussakkord fürs Logo (5,7 s), Einsatz für die Überleitung (2,4 s) */
export const CARD_SOUNDS = { logo: "/music/card-logo.mp3", short: "/music/card-short.mp3" };

export async function loadTrack(ctx: BaseAudioContext, track: Track): Promise<AudioBuffer> {
  const res = await fetch(track.src);
  if (!res.ok) throw new Error(`Musik nicht ladbar: ${track.src}`);
  return ctx.decodeAudioData(await res.arrayBuffer());
}

/** Quelle, die den Vorspann einmal und danach die Schleife spielt */
export function loopSource(ctx: BaseAudioContext, buffer: AudioBuffer, track: Track): AudioBufferSourceNode {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  src.loopStart = track.start;
  src.loopEnd = track.end;
  return src;
}

/** Tonspur für ein Video: genau so lang wie das Video, am Ende ausgeblendet */
export async function renderTrack(track: Track, seconds: number): Promise<AudioBuffer> {
  const rate = 48000, ctx = new OfflineAudioContext(2, Math.max(1, Math.round(seconds * rate)), rate);
  const src = loopSource(ctx, await loadTrack(ctx, track), track), gain = ctx.createGain(), fade = Math.min(2, seconds / 3);
  gain.gain.setValueAtTime(1, Math.max(0, seconds - fade));
  gain.gain.linearRampToValueAtTime(0, seconds);
  src.connect(gain).connect(ctx.destination);
  src.start();
  return ctx.startRendering();
}
