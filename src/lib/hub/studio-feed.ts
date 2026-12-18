/**
 * Daten für die Desktop-App "OMA Hub Studio" (öffentlich, ohne Login): GET /api/hub/studio
 *
 * Die App lädt diese Adresse beim Start und alle 30 Minuten als "Community-Datei":
 *  - app:      neueste veröffentlichte Setup-Datei aus HUB → Downloads (Version, Download-Link, SHA-256)
 *              → die App bietet damit das Ein-Klick-Update an und prüft die Datei vor dem Start.
 *  - omaGames: die freigegebenen Spiele der Community (Name, Schreibweisen, Steam-ID, Cover, "Am Start")
 *              → die App ordnet das gerade laufende Spiel zu und zeigt, wie viele Mitglieder es spielen.
 *  - vision:   Dateien des optionalen Bild-Modells (in HUB → Downloads hochgeladen, Dateiname unverändert)
 *              → die App installiert es auf Wunsch und prüft jede Datei gegen fest eingebaute Prüfsummen.
 *
 * Enthält bewusst nur Daten, die ohnehin öffentlich sind (keine Namen von Mitgliedern, keine Events).
 * Reine Funktionen hier, damit sie ohne Datenbank testbar sind (studio-feed.test.ts).
 */

export const STUDIO_SETUP_PATTERN = /oma[\s._-]*hub[\s._-]*studio/i;
const VERSION_RE = /^\d+\.\d+\.\d+$/;

export type SetupCandidate = {
  id: string;
  title: string;
  description: string | null;
  version: string | null;
  fileName: string;
  fileSize: number;
  sha256: string | null;
  createdAt: Date;
};

export type FeedGame = {
  slug: string;
  name: string;
  aliases: string[];
  steamAppId: number | null;
  coverUrl: string | null;
  inCount: number;
  wishCount: number;
};

/** Version aus dem Feld "Version" oder aus dem Dateinamen (OMA-Hub-Studio-Setup-1.2.3.exe) */
export function setupVersion(d: Pick<SetupCandidate, "version" | "fileName">): string | null {
  const v = d.version?.trim().replace(/^v/i, "") ?? "";
  if (VERSION_RE.test(v)) return v;
  const m = d.fileName.match(/(\d+\.\d+\.\d+)(?=[^\d]*$)/);
  return m ? m[1] : null;
}

export function compareVersions(a: string, b: string): number {
  const x = a.split(".").map(Number);
  const y = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
}

/** Neueste Setup-Datei von OMA Hub Studio (Titel oder Dateiname enthält den Namen, .exe, gültige Version) */
export function pickLatestSetup<T extends SetupCandidate>(downloads: T[]): (T & { parsedVersion: string }) | null {
  let best: (T & { parsedVersion: string }) | null = null;
  for (const d of downloads) {
    if (!/\.exe$/i.test(d.fileName)) continue;
    if (!STUDIO_SETUP_PATTERN.test(d.title) && !STUDIO_SETUP_PATTERN.test(d.fileName)) continue;
    const v = setupVersion(d);
    if (!v) continue;
    if (!best || compareVersions(v, best.parsedVersion) > 0
      || (compareVersions(v, best.parsedVersion) === 0 && d.createdAt > best.createdAt)) {
      best = { ...d, parsedVersion: v };
    }
  }
  return best;
}

/** Dateien des Bild-Modells: Modell/Projektor (.gguf) und die llama.cpp-Laufzeit (llama-b1234-bin-win-vulkan-x64.zip) */
export const VISION_FILE_PATTERN = /^(?:[\w.+-]+\.gguf|llama-b\d+-bin-win-[\w-]+\.zip)$/i;

export type VisionCandidate = { id: string; fileName: string; fileSize: number; createdAt: Date };

/** Je Dateiname die neueste veröffentlichte Datei */
export function pickVisionFiles<T extends VisionCandidate>(downloads: T[]): T[] {
  const byName = new Map<string, T>();
  for (const d of downloads) {
    if (!VISION_FILE_PATTERN.test(d.fileName)) continue;
    const key = d.fileName.toLowerCase();
    const prev = byName.get(key);
    if (!prev || d.createdAt > prev.createdAt) byName.set(key, d);
  }
  return [...byName.values()].sort((a, b) => a.fileName.localeCompare(b.fileName));
}

const isHttps = (u: string | null | undefined): u is string => typeof u === "string" && /^https:\/\/\S+$/i.test(u);

export function buildStudioFeed({ origin, setup, games, vision = [], now = new Date() }: {
  origin: string;
  setup: (SetupCandidate & { parsedVersion: string }) | null;
  games: FeedGame[];
  vision?: VisionCandidate[];
  now?: Date;
}) {
  return {
    title: "Old Masters Allies",
    updated: now.toISOString(),
    site: origin,
    app: setup
      ? {
          latestVersion: setup.parsedVersion,
          // über die vorhandene Download-Route: zählt den Download mit und leitet auf die Datei weiter
          downloadUrl: `${origin}/api/hub/downloads/${encodeURIComponent(setup.id)}`,
          notes: (setup.description ?? "").slice(0, 2000),
          sha256: setup.sha256 && /^[a-f0-9]{64}$/i.test(setup.sha256) ? setup.sha256.toLowerCase() : "",
          size: setup.fileSize,
        }
      : null,
    vision: vision.length
      ? { files: vision.map((d) => ({ name: d.fileName, url: `${origin}/api/hub/downloads/${encodeURIComponent(d.id)}`, size: d.fileSize })) }
      : null,
    omaGames: games.map((g) => ({
      slug: g.slug,
      name: g.name,
      aliases: g.aliases.filter((a) => a.trim()).slice(0, 10),
      steamAppId: g.steamAppId ?? undefined,
      image: isHttps(g.coverUrl) ? g.coverUrl : undefined,
      inCount: g.inCount,
      wishCount: g.wishCount,
    })),
  };
}
