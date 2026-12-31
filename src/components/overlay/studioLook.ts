/**
 * Look aus OMA Hub Studio: Setups und Szenen in der App können Stil und Hintergrund des Overlays vorgeben. Die App
 * lädt das Overlay selbst (`studio=1`) und teilt ihrer Seite Look und Szene direkt mit (studioBridge.ts) — ohne Umweg
 * über den Server, damit beides im selben Moment wechselt. Am Konto und an OBS-Quellen ändert sich dadurch nichts.
 *
 * Vorrang: OMA Original > Look der Szene > Look eines anderen Events (nach Wahl des Streamers) > Look des Setups >
 * eigene Design-Regeln > Grundstil. Bewusst ohne React (Server, Overlay und Tests nutzen es).
 */
import { DEFAULT_THEME, resolveTheme, THEME_PRESETS, USER_PRESET_KEYS, type OverlayTheme, type ThemePresetKey, type UserPresetKey } from "./theme";
import { getPauseBackground, isPauseBackground, PAUSE_BACKGROUNDS, pauseThumbnail, resolvePauseBackground, AUTO_PAUSE_BACKGROUND } from "./pauseBackgrounds";
import type { StreamerOverlayPayload } from "./types";

export type StudioLook = {
  /** Stil-Vorlage, null = wie auf der Webseite eingestellt. */
  preset: UserPresetKey | null;
  /** Hintergrund von Pause, Intro, Clips, Outro und Kamera, null = wie auf der Webseite eingestellt. */
  background: string | null;
  /** Der Stil gehört ausdrücklich zu dieser Szene (nicht nur zum Setup) und geht deshalb auch vor Event-Looks. */
  own: boolean;
};

export function sanitizeStudioLook(raw: unknown): StudioLook | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const preset = typeof r.preset === "string" && (USER_PRESET_KEYS as string[]).includes(r.preset) ? r.preset as UserPresetKey : null;
  const background = isPauseBackground(r.background) ? r.background : null;
  return preset || background ? { preset, background, own: !!preset && r.own === true } : null;
}

/** Kennung des Looks — steht am Dokument, damit die App weiß, dass er zu sehen ist. */
export const studioLookKey = (look: StudioLook | null) => (look ? `${look.preset ?? ""}|${look.background ?? ""}` : "|");

type LookPayload = Pick<StreamerOverlayPayload, "theme" | "ownTheme" | "themeSource" | "pauseBackground"> & { mode: string; event?: unknown };

/** Overlay-Daten mit dem Look aus dem Studio. Ohne Look (oder bei OMA Originals) unverändert. */
export function withStudioLook<T extends LookPayload>(payload: T, look: StudioLook | null): T {
  if (!look) return payload;
  const eventLook = payload.mode === "event" ? (payload.event as { look?: { original?: boolean } | null } | undefined)?.look : null;
  if (eventLook?.original) return payload;
  const background = look.background ?? payload.pauseBackground;
  if (!look.preset || (payload.themeSource === "event" && !look.own)) return { ...payload, pauseBackground: background };
  // Derselbe Stil wie auf der Webseite: eigene Farben und Schrift behalten, sonst die der Vorlage
  const own = payload.ownTheme ?? payload.theme;
  let theme: OverlayTheme = own?.preset === look.preset ? own : { ...DEFAULT_THEME, preset: look.preset };
  // „Nur die Farben“ des Events gilt weiter
  if (payload.themeSource === "colors") theme = { ...theme, accent: payload.theme.accent, accent2: payload.theme.accent2 };
  return { ...payload, theme, pauseBackground: background };
}

/** Bild, das ein Look braucht (zum Laden, bevor er gezeigt wird), null = keins. */
export function studioLookImage(look: StudioLook | null, preset: ThemePresetKey, background: string): string | null {
  return getPauseBackground(resolvePauseBackground(look?.background ?? background, look?.preset ?? preset)).image;
}

/** Auswahl für die App: Stile mit den Werten für eine kleine Vorschau, dazu alle Hintergründe. */
export function studioLookCatalog(origin: string) {
  const abs = (p: string | null) => (p ? `${origin}${p}` : null);
  return {
    styles: USER_PRESET_KEYS.map(key => {
      const t = resolveTheme({ ...DEFAULT_THEME, preset: key });
      return {
        id: key, label: THEME_PRESETS[key].label, hint: THEME_PRESETS[key].hint,
        accent: t.accent, accent2: t.accent2, surface: t.surface, corners: t.corners, title: t.title,
        // Bild von „Passend zum Stil“ – für die Ersatzansicht der App ohne Internet
        background: resolvePauseBackground(AUTO_PAUSE_BACKGROUND, key),
        thumb: abs(pauseThumbnail(getPauseBackground(resolvePauseBackground(AUTO_PAUSE_BACKGROUND, key)))),
      };
    }),
    backgrounds: PAUSE_BACKGROUNDS.map(b => ({ id: b.key, label: b.label, hint: b.hint, image: abs(b.image), thumb: abs(pauseThumbnail(b)) })),
  };
}
