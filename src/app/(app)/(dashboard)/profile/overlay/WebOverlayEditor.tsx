"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Bell, CalendarClock, Check, Clapperboard, Heart, LayoutGrid, Send, Sparkles, Table2, Trophy } from "@/components/icons";
import { rescaled } from "@/components/overlay/layout";
import PositionCanvas, { type CanvasElementOption, type Pos } from "@/components/overlay/PositionCanvas";
import { SaveStatusBar, type SaveStatus } from "@/components/overlay/useOverlayAutoSave";
import { ELEMENT_SIZE, PROFILE_ELEMENT_SIZE, SCALE_STEPS, snapScale } from "@/components/overlay/types";
import { TWITCH_ELEMENT_SIZE } from "@/components/overlay/twitchTypes";
import { toggleWebTile, webPosition, WEB_TILES, type WebOverlay, type WebTileKey, type WebTiles, type WebView } from "@/components/overlay/webOverlay";
import { DEFAULT_MUSIC } from "@/components/overlay/sceneMusic";
import { activeSetup, applySetup, WEB_SETUPS, type WebSetup } from "@/components/overlay/webSetups";
import MyClipsPanel from "./MyClipsPanel";
import StudioAppCard from "./StudioAppCard";

const SIZES = { ...PROFILE_ELEMENT_SIZE, ...ELEMENT_SIZE, ...TWITCH_ELEMENT_SIZE } as Record<WebTileKey, { width: number; height: number }>;
const TILES: Record<WebTileKey, CanvasElementOption<WebTileKey> & { hint?: string }> = {
  brand: { key: "brand", label: "Logo & Kanal", icon: Sparkles, fixed: true },
  lastFollower: { key: "lastFollower", label: "Letzter Follower", icon: Heart, fixed: true },
  nextEvent: { key: "nextEvent", label: "Nächstes Event", icon: CalendarClock },
  community: { key: "community", label: "Clips", icon: Clapperboard },
  bracket: { key: "bracket", label: "Turnierbaum", icon: LayoutGrid, hint: "nur K.-o.-Turniere" },
  table: { key: "table", label: "Tabelle", icon: Table2, hint: "Liga, Matches, FFA" },
  seriesTable: { key: "seriesTable", label: "Reihentabelle", icon: Trophy, hint: "nur Eventreihen" },
};
const LOGIN_URL = `/api/twitch/broadcaster/login?returnTo=${encodeURIComponent("/profile/overlay?tab=anpassen")}`;
const title = "text-xs font-semibold text-gray-400 uppercase tracking-wide";
const chip = (on: boolean) => `flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-xl border font-medium transition-all ${
  on ? "bg-teal-500/15 border-teal-500/40 text-teal-300" : "border-white/[0.08] text-gray-500 hover:text-gray-300 hover:border-white/20"}`;

async function testAlert() {
  const res = await fetch("/api/profile/overlay/control", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ testAlert: "follow" }) }).catch(() => null);
  if (res?.ok) toast.success("Test-Alert geschickt – erscheint gleich in OBS"); else toast.error("Test-Alert fehlgeschlagen");
}

/** Das einfache Overlay für OBS: Setup wählen, Kacheln schalten, verschieben, Größe. Der Stil ist immer OMA Glas. */
export default function WebOverlayEditor({ value: web, onChange, overlayUrl, twitchConnected, status, initialView }: {
  value: WebOverlay; onChange: (next: WebOverlay) => void; overlayUrl: string; twitchConnected: boolean; status: SaveStatus; initialView: WebView;
}) {
  const [view, setView] = useState<WebView>(initialView);
  const [demo, setDemo] = useState<"liga" | "ko">("liga");
  const [picked, setPicked] = useState<WebTileKey | null>(null);
  // Plätze ausgeschalteter Kacheln, damit Aus- und Einschalten sie nicht zurücksetzt
  const [parked, setParked] = useState<Record<WebView, WebTiles>>({ profile: {}, event: {} });
  const tiles = web[view];
  const keys = WEB_TILES[view];
  const active = keys.filter(k => tiles[k]);
  const selected = picked && tiles[picked] ? picked : null;
  const setup = activeSetup(web);

  const src = (() => {
    const u = new URL(overlayUrl);
    u.searchParams.set("scene", "gameplay");
    u.searchParams.set("preview", view);
    if (view === "event") u.searchParams.set("demo", demo);
    return u.toString();
  })();
  const same = (a: Pos, b: Pos) => a.x.toFixed(1) === b.x.toFixed(1) && a.y.toFixed(1) === b.y.toFixed(1);

  function toggle(key: WebTileKey) {
    const on = !tiles[key];
    if (!on) setParked(p => ({ profile: { ...p.profile, ...(web.profile[key] ? { [key]: web.profile[key] } : {}) }, event: { ...p.event, ...(web.event[key] ? { [key]: web.event[key] } : {}) } }));
    onChange(toggleWebTile(web, view, key, on, parked));
    setPicked(on ? key : null);
  }
  function move(key: WebTileKey, pos: Pos) {
    onChange({ ...web, [view]: { ...tiles, [key]: { ...tiles[key]!, x: pos.x, y: pos.y, ...(pos.scale !== undefined ? { scale: pos.scale } : {}) } } });
  }
  /** Gestapelte Kacheln haben dieselbe Größe. */
  function resize(key: WebTileKey, scale: number) {
    const at = tiles[key]!;
    const next = rescaled(at, scale, SIZES[key]);
    onChange({ ...web, [view]: Object.fromEntries(Object.entries(tiles).map(([k, e]) => [k, k === key || (!TILES[key].fixed && !TILES[k as WebTileKey].fixed && same(e!, at)) ? { ...e!, ...next } : e])) });
  }

  return (
    <>
      <div className="glass rounded-2xl p-5 space-y-3">
        <h2 className={title}>Fertiges Setup</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {WEB_SETUPS.map(s => <SetupButton key={s.key} setup={s} view={view} active={setup === s.key} onPick={() => { onChange(applySetup(web, s)); setPicked(null); }} />)}
        </div>
        <p className="text-xs text-gray-500">Der Stil ist immer OMA Glas. Hat ein Event einen eigenen Look, wechselt dein Overlay dafür von selbst.</p>
      </div>

      <div className="glass rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className={title}>Kacheln</h2>
          <span className="grow" />
          {view === "event" && <Segment label="Beispiel" value={demo} options={[["liga", "Liga"], ["ko", "K.-o."]]} onChange={setDemo} />}
          <Segment label="Ansicht" value={view} options={[["profile", "Normal"], ["event", "Turnier"]]} onChange={v => { setView(v); setPicked(null); }} />
        </div>
        <div className="flex flex-wrap gap-2">
          {keys.map(k => {
            const { icon: Icon, label, hint } = TILES[k];
            return (
              <button key={k} type="button" aria-pressed={!!tiles[k]} onClick={() => toggle(k)} className={chip(!!tiles[k])}>
                <Icon className="w-3.5 h-3.5" /> {label}
                {hint && <span className="text-[10px] font-normal opacity-60">· {hint}</span>}
              </button>
            );
          })}
        </div>
        <PositionCanvas<WebTileKey>
          key={view} previewSrc={src} options={keys.map(k => TILES[k])} elementSize={SIZES} activeElements={active}
          positions={Object.fromEntries(keys.map(k => [k, tiles[k] ?? webPosition(view, k)])) as Record<WebTileKey, Pos>}
          onChange={move} selected={selected} onSelect={setPicked}
        />
        {selected ? (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-medium text-gray-200">{TILES[selected].label}</span>
            <span className="flex rounded-lg border border-white/[0.08] overflow-hidden" role="group" aria-label="Größe">
              {SCALE_STEPS.map(s => (
                <button key={s.value} type="button" title={s.title} aria-pressed={snapScale(tiles[selected]!.scale ?? 1) === s.value} onClick={() => resize(selected, s.value)}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors ${snapScale(tiles[selected]!.scale ?? 1) === s.value ? "bg-teal-500/20 text-teal-200" : "text-gray-400 hover:text-gray-200"}`}>
                  {s.label}
                </button>
              ))}
            </span>
          </div>
        ) : (
          <p className="text-xs text-gray-500">Zum Verschieben ziehen, für die Größe antippen.{view === "event" && " Turnierkacheln auf demselben Platz wechseln sich ab."}</p>
        )}
        {!twitchConnected && tiles.lastFollower && (
          <p className="text-xs text-amber-300">„Letzter Follower“ erscheint erst, wenn du dich <a href={LOGIN_URL} className="underline underline-offset-2">mit Twitch anmeldest</a>.</p>
        )}
      </div>

      <div className="glass rounded-2xl p-5 space-y-4">
        <h2 className={title}>Einstellungen</h2>
        <Option checked={web.alerts} onChange={alerts => onChange({ ...web, alerts })} label="Alerts" hint="Meldet neue Follower, Subs, Bits und Raids im Stream.">
          {web.alerts && (twitchConnected ? (
            <button type="button" onClick={testAlert} className="inline-flex items-center gap-1.5 text-xs text-teal-300 hover:text-teal-200"><Send className="w-3.5 h-3.5" /> Test-Alert in den Stream schicken</button>
          ) : (
            <a href={LOGIN_URL} className="inline-flex items-center gap-1.5 text-xs text-amber-300 underline underline-offset-2"><Bell className="w-3.5 h-3.5" /> Dafür mit Twitch anmelden</a>
          ))}
        </Option>
        <Option checked={web.sceneTransitions} onChange={sceneTransitions => onChange({ ...web, sceneTransitions })} label="Übergänge und Einflug" hint="Kurze Blende beim Szenenwechsel, Kacheln fliegen herein." />
        <Option checked={web.music > 0} onChange={on => onChange({ ...web, music: on ? DEFAULT_MUSIC : 0 })} label="Musik in Pause, Intro, Outro und Rewind" hint="Gilt für deinen OBS-Link, OMA Hub Studio hat eine eigene Einstellung. Ruhiger Drum and Bass („OMA Chill“). Streamst du ein Event, läuft in Intro, Pause und zur Siegerehrung der Event-Song. In der Clip-Szene kommen kurze Klänge zwischen den Clips dazu. Mach deine eigene Musik in diesen Szenen aus, sonst läuft beides.">
          {web.music > 0 && (
            <label className="flex min-h-11 items-center gap-3 text-xs text-gray-400">
              Lautstärke
              <input type="range" min={5} max={100} step={5} value={web.music} onChange={e => onChange({ ...web, music: Number(e.target.value) })} className="w-full max-w-xs accent-teal-400" />
              <span className="w-10 tabular-nums">{web.music} %</span>
            </label>
          )}
        </Option>
        <Option checked={web.lite} onChange={lite => onChange({ ...web, lite })} label="Leicht-Modus" hint="Ohne Glas-Effekte und Dauer-Animationen. Hilft, wenn dein Stream ruckelt." />
      </div>

      <MyClipsPanel />
      <StudioAppCard />
      <SaveStatusBar status={status} />
    </>
  );
}

function SetupButton({ setup, view, active, onPick }: { setup: WebSetup; view: WebView; active: boolean; onPick: () => void }) {
  return (
    <button type="button" onClick={onPick} aria-pressed={active}
      className={`text-left rounded-xl p-2 border transition-all ${active ? "border-teal-400/60 bg-teal-500/10" : "border-white/[0.08] hover:border-white/25"}`}>
      <span className="relative block w-full rounded-md overflow-hidden bg-black/40 border border-white/[0.06]" style={{ aspectRatio: "16 / 9" }}>
        {Object.entries(setup[view]).map(([k, e]) => {
          const size = SIZES[k as WebTileKey];
          return (
            <span key={k} className={`absolute rounded-[2px] ${k === "brand" ? "bg-violet-400/60" : "bg-teal-400/50"}`} style={{
              left: `${e!.x}%`, top: `${e!.y}%`, width: `${(size.width * (e!.scale ?? 1)) / 19.2}%`, height: `${(size.height * (e!.scale ?? 1)) / 10.8}%`,
            }} />
          );
        })}
        {active && <Check className="absolute bottom-1 right-1 w-3.5 h-3.5 text-teal-300" />}
      </span>
      <span className={`block mt-1.5 text-sm font-medium ${active ? "text-teal-200" : "text-gray-200"}`}>{setup.label}</span>
      <span className="block text-[11px] text-gray-500 leading-snug">{setup.hint}</span>
    </button>
  );
}

function Segment<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <span className="flex rounded-lg border border-white/[0.08] overflow-hidden text-xs" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}
          className={`px-2.5 py-1.5 transition-colors ${value === key ? "bg-teal-500/20 text-teal-200" : "text-gray-400 hover:text-gray-200"}`}>{text}</button>
      ))}
    </span>
  );
}

function Option({ checked, onChange, label, hint, children }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string; children?: React.ReactNode }) {
  return (
    <div>
      <label className="flex items-start gap-3 cursor-pointer">
        <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="accent-teal-400 mt-1" />
        <span>
          <span className="block text-sm text-gray-200 font-medium">{label}</span>
          <span className="block text-xs text-gray-500">{hint}</span>
        </span>
      </label>
      {children && <div className="ml-7 mt-1">{children}</div>}
    </div>
  );
}
