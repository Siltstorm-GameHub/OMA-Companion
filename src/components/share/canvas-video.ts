/**
 * Macht aus einer Canvas-Animation eine MP4-Datei — für Reels im Teilen-Dialog und die Folien-Videos der News.
 *
 * Bild für Bild kodiert (WebCodecs), nicht in Echtzeit mitgeschnitten: gleichmäßige 30 Bilder je Sekunde und eine
 * gewöhnliche MP4 mit Länge und Sprungmarken im Dateikopf. MediaRecorder liefert dagegen ein gestückeltes MP4 ohne
 * Gesamtlänge — darin lässt sich nicht spulen, und Instagram liest oft nur das erste Stück (die erste Folie).
 * Nur wo WebCodecs fehlt, wird noch mitgeschnitten und die Datei danach in ein gewöhnliches MP4 umgepackt.
 */

export interface CanvasVideo { width: number; height: number; seconds: number; frame: (ctx: CanvasRenderingContext2D, t: number) => void;
  /** Obergrenze der Datei in MB; lange Videos bekommen dafür eine kleinere Bitrate */
  maxMb?: number;
  /** Tonspur in der Länge des Videos. Nur wo canRecordSound() gilt, sonst bleibt das Video stumm */
  sound?: AudioBuffer }
type Progress = (p: number) => void;

const FPS = 30;
const BITRATE = 4_000_000;
const MP4 = "video/mp4";
/** Etwas Luft, weil der Kodierer die Bitrate nur ungefähr trifft */
const bitrateOf = (v: CanvasVideo) => (v.maxMb ? Math.min(BITRATE, Math.floor((v.maxMb * 8_000_000 * 0.85) / v.seconds)) : BITRATE);

/** Bevorzugt MP4 (Instagram, TikTok, YouTube); ältere Browser können nur WebM. */
const MIME_TYPES = ["video/mp4;codecs=avc1.42E01E", MP4, "video/webm;codecs=vp9", "video/webm"];

const canCapture = () => "MediaRecorder" in window && !!HTMLCanvasElement.prototype.captureStream;

export function canRecordVideo(): boolean {
  return typeof window !== "undefined" && ("VideoEncoder" in window || canCapture());
}

export const videoExt = (blob: Blob) => (blob.type.includes("mp4") ? "mp4" : "webm");

const SOUND = { codec: "aac", bitrate: 160_000 } as const;

/** Kann dieser Browser dem Video eine Tonspur geben? (AAC, das nehmen Instagram und TikTok) */
export async function canRecordSound(): Promise<boolean> {
  if (!("VideoEncoder" in window) || !("AudioEncoder" in window)) return false;
  const media = await import("mediabunny");
  return media.canEncodeAudio(SOUND.codec, { numberOfChannels: 2, sampleRate: 48000, bitrate: SOUND.bitrate }).catch(() => false);
}

/** Erstellt das Video. null = abgebrochen. */
export async function recordCanvas(video: CanvasVideo, onProgress: Progress, isCancelled: () => boolean): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = video.width;
  canvas.height = video.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Kein Canvas");

  // Erst beim Aufnehmen laden, sonst käme die Bibliothek mit jeder Seite, die einen Teilen-Knopf hat
  const media = await import("mediabunny");
  if (await media.canEncodeVideo("avc", { width: video.width, height: video.height, bitrate: bitrateOf(video), frameRate: FPS }).catch(() => false)) {
    try {
      return await encode(media, video, canvas, ctx, onProgress, isCancelled);
    } catch (err) {
      if (!canCapture()) throw err;
      console.warn("[video] Kodieren fehlgeschlagen, schneide stattdessen mit", err);
    }
  }
  if (isCancelled()) return null;
  const blob = await capture(video, canvas, ctx, onProgress, isCancelled);
  if (!blob?.type.includes("mp4")) return blob;
  return repack(media, blob).catch(err => { console.warn("[video] Umpacken fehlgeschlagen", err); return blob; });
}

type Media = typeof import("mediabunny");

/** Dem Browser Zeit für Anzeige und Abbrechen-Knopf geben (setTimeout würde im Hintergrund-Tab auf 1 s gebremst) */
const breathe = () => new Promise<void>(resolve => {
  const ch = new MessageChannel();
  ch.port1.onmessage = () => { ch.port1.close(); resolve(); };
  ch.port2.postMessage(0);
});

async function encode(media: Media, video: CanvasVideo, canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, onProgress: Progress, isCancelled: () => boolean): Promise<Blob | null> {
  const target = new media.BufferTarget();
  const output = new media.Output({ format: new media.Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const source = new media.CanvasSource(canvas, { codec: "avc", bitrate: bitrateOf(video), keyFrameInterval: 1 });
  output.addVideoTrack(source, { frameRate: FPS });
  const sound = video.sound && new media.AudioBufferSource(SOUND);
  if (sound) output.addAudioTrack(sound);
  try {
    await output.start();
    if (sound && video.sound) { await sound.add(video.sound); sound.close(); }
    const frames = Math.max(1, Math.round(video.seconds * FPS));
    for (let i = 0; i < frames; i++) {
      if (isCancelled()) { await output.cancel(); return null; }
      video.frame(ctx, i / FPS);
      await source.add(i / FPS, 1 / FPS);
      onProgress(i / frames);
      await breathe();
    }
    await output.finalize();
  } catch (err) {
    await output.cancel().catch(() => {});
    throw err;
  }
  onProgress(1);
  if (isCancelled()) return null;
  if (!target.buffer) throw new Error("Leeres Video");
  return new Blob([target.buffer], { type: MP4 });
}

/** Gestückeltes MP4 ohne Neukodieren in ein gewöhnliches umschreiben */
async function repack(media: Media, blob: Blob): Promise<Blob> {
  const input = new media.Input({ source: new media.BlobSource(blob), formats: media.ALL_FORMATS });
  const target = new media.BufferTarget();
  const output = new media.Output({ format: new media.Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const conversion = await media.Conversion.init({ input, output });
  if (!conversion.isValid) throw new Error("Video nicht lesbar");
  await conversion.execute();
  if (!target.buffer) throw new Error("Leeres Video");
  return new Blob([target.buffer], { type: MP4 });
}

/** Mitschnitt in Echtzeit, nur für Browser ohne WebCodecs */
async function capture(video: CanvasVideo, canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, onProgress: Progress, isCancelled: () => boolean): Promise<Blob | null> {
  if (!canCapture()) throw new Error("Aufnahme nicht möglich");
  const { seconds, frame } = video;
  const mimeType = MIME_TYPES.find(t => MediaRecorder.isTypeSupported(t)) ?? "";
  const stream = canvas.captureStream(FPS);
  const recorder = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: bitrateOf(video) });
  const chunks: Blob[] = [];
  recorder.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data); };
  const stopped = new Promise<void>(resolve => { recorder.onstop = () => resolve(); });

  frame(ctx, 0);
  recorder.start(1000);
  const start = performance.now();
  await new Promise<void>(resolve => {
    const tick = () => {
      const t = (performance.now() - start) / 1000;
      if (isCancelled() || t >= seconds) { resolve(); return; }
      frame(ctx, t);
      onProgress(t / seconds);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  frame(ctx, seconds - 0.001);
  recorder.stop();
  await stopped;
  stream.getTracks().forEach(tr => tr.stop());
  onProgress(1);
  if (isCancelled()) return null;
  return new Blob(chunks, { type: mimeType.split(";")[0] || "video/webm" });
}
