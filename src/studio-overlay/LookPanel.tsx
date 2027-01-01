import { Check } from "@/components/icons";
import BackgroundPicker from "@/components/overlay/BackgroundPicker";
import { CAMERA_STYLES } from "@/components/overlay/frames";
import { CameraStylePicker } from "@/components/overlay/FrameSettingsPanel";
import { PAUSE_BACKGROUNDS, getPauseBackground, pauseThumbnail } from "@/components/overlay/pauseBackgrounds";
import { DEFAULT_THEME, THEME_FONT_LABELS, THEME_PRESETS, resolveTheme, type OverlayTheme, type ThemePresetKey } from "@/components/overlay/theme";
import { ThemeDetails, ThemePresetPicker, themeCustomized } from "@/components/overlay/ThemeEditor";
import type { ThemeRule } from "@/components/overlay/themeRules";
import type { Draft } from "./draft";
import { applyPack, lookOf, packActive, patchScene, setBackground, setTheme, type StudioInfo, type StudioScene } from "./studio";
import { Card, Fold, ResetButton } from "./ui";

/** Fertige Looks: Stil, Hintergrund und Übergang in einem. */
export function PackGrid({ draft, change, info }: { draft: Draft; change: (fn: (d: Draft) => Draft) => void; info: StudioInfo }) {
  return (
    <div className="ed-packs">
      {info.packs.map(p => {
        const on = packActive(draft, p);
        const bg = getPauseBackground(p.background);
        return (
          <button key={p.id} type="button" aria-pressed={on} title={`${THEME_PRESETS[p.preset as ThemePresetKey]?.label ?? p.preset} · ${bg.label}, mit passendem Übergang`} onClick={() => change(d => applyPack(d, p))}>
            <span className="ed-pack-pic" style={{ backgroundImage: bg.image ? `url(${pauseThumbnail(bg)})` : undefined }}><i style={{ background: resolveTheme({ ...DEFAULT_THEME, preset: p.preset as ThemePresetKey }).accent }} />{on && <em><Check className="w-3.5 h-3.5" /></em>}</span>
            <strong>{p.name}</strong>
          </button>
        );
      })}
    </div>
  );
}

const bgLabel = (key: string) => (key === "auto" ? "Passend zum Stil" : PAUSE_BACKGROUNDS.find(b => b.key === key)?.label ?? key);

export default function LookPanel({ draft, change, info, studioScene, rule, onRuleTheme, onRuleDone, fold, onFold, onBackground }: {
  draft: Draft; change: (fn: (d: Draft) => Draft) => void; info: StudioInfo; studioScene: StudioScene | null;
  /** Regel, deren Stil gerade bearbeitet wird. */
  rule: ThemeRule | null; onRuleTheme: (t: OverlayTheme) => void; onRuleDone: () => void;
  fold: string | null; onFold: (id: string | null) => void;
  /** Ein Hintergrund wurde gewählt: dazu eine Szene zeigen, in der man ihn sieht. */
  onBackground: () => void;
}) {
  const look = lookOf(draft, studioScene);
  const theme = rule?.theme ?? look.theme;
  const background = look.background;
  const own = studioScene?.look;
  const styleLabel = THEME_PRESETS[theme.preset].label;

  if (studioScene && own) return (
    <>
      <Fold id="stil" title="Stil" value={own.preset ? styleLabel : "Wie in allen Szenen"} changed={!!own.preset} open={fold} onOpen={onFold}
        action={own.preset && <ResetButton label="Wie in allen Szenen" onClick={() => change(d => patchScene(d, studioScene.id, { look: { ...own, preset: "" } }))} />}>
        <ThemePresetPicker active={theme.preset} onPick={preset => change(d => patchScene(d, studioScene.id, { look: { ...own, preset } }))} />
      </Fold>
      <Fold id="hintergrund" title="Hintergrund" value={own.background ? bgLabel(own.background) : "Wie in allen Szenen"} changed={!!own.background} open={fold} onOpen={onFold}
        action={own.background && <ResetButton label="Wie in allen Szenen" onClick={() => change(d => patchScene(d, studioScene.id, { look: { ...own, background: "" } }))} />}>
        <BackgroundPicker value={background} preset={theme.preset} onChange={key => change(d => patchScene(d, studioScene.id, { look: { ...own, background: key } }))} />
      </Fold>
      <p className="ed-hint">Farben und Schrift gelten für alle Szenen mit demselben Stil.</p>
    </>
  );

  const pick = (t: OverlayTheme) => (rule ? onRuleTheme(t) : change(d => setTheme(d, t)));
  const resolved = resolveTheme(theme);
  return (
    <>
      {rule ? (
        <div className="ed-note">
          <p>Stil für <strong>{rule.label}</strong>. {rule.kind === "game" ? "Er gilt, wenn du dieses Spiel streamst." : "Er gilt bei Events dieser Reihe."}</p>
          <button type="button" className="ed-btn" onClick={onRuleDone}>Fertig</button>
        </div>
      ) : info.packs.length > 0 && (
        <Card title="Fertige Looks" hint="Ein Klick stellt Stil, Hintergrund und Übergang zusammen ein."><PackGrid draft={draft} change={change} info={info} /></Card>
      )}
      <Fold id="stil" title="Stil" value={styleLabel} open={fold} onOpen={onFold}>
        <ThemePresetPicker active={theme.preset} onPick={preset => pick({ ...DEFAULT_THEME, preset })} />
      </Fold>
      {!rule && (
        <Fold id="hintergrund" title="Hintergrund" value={bgLabel(background)} changed={background !== "auto"} open={fold} onOpen={onFold}>
          <p className="ed-hint">Für Pause, Kamera, Intro, Clips und Outro.</p>
          <BackgroundPicker value={background} preset={theme.preset} onChange={key => { change(d => setBackground(d, key)); onBackground(); }} />
        </Fold>
      )}
      <Fold id="farben" title="Farben, Schrift & Ecken" changed={themeCustomized(theme)} open={fold} onOpen={onFold}
        value={<><i className="ed-swatch" style={{ background: resolved.accent }} /><i className="ed-swatch" style={{ background: resolved.accent2 }} />{THEME_FONT_LABELS[resolved.font].label}</>}
        action={themeCustomized(theme) && <ResetButton label="Wieder wie der Stil" onClick={() => pick({ ...DEFAULT_THEME, preset: theme.preset })} />}>
        <ThemeDetails value={theme} onChange={pick} />
      </Fold>
      {!rule && (
        <Fold id="rahmen" title="Kamera-Rahmen" value={CAMERA_STYLES.find(s => s.key === draft.frames.style)?.label} changed={draft.frames.style !== "theme"} open={fold} onOpen={onFold}>
          <CameraStylePicker value={draft.frames.style} onChange={style => change(d => ({ ...d, frames: { ...d.frames, style } }))} />
        </Fold>
      )}
    </>
  );
}
