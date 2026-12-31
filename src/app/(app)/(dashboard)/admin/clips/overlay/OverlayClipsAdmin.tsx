"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2, Search, ShieldAlert, X } from "@/components/icons";
import type { OverlayClip } from "@/components/overlay/types";

type Restriction = "blocked" | "channel" | "game" | null;
type AdminClip = OverlayClip & { restriction: Restriction };
type MatureGame = { gameId: string; name: string; source: string };
type Data = { clips: AdminClip[]; labelledChannels: { login: string; labels: string[] }[]; matureGames: MatureGame[] };

const RESTRICTION_LABEL: Record<Exclude<Restriction, null>, string> = {
  blocked: "Ausgeschlossen",
  channel: "Kanal gekennzeichnet – wartet auf Twitch-Anmeldung des Inhabers",
  game: "Spiel ab 18 – wartet auf Twitch-Anmeldung des Inhabers",
};

/**
 * Moderation des Community-Clip-Loops (Intro-/Clip-/Outro-Szenen der OBS-Overlays): alle Clips
 * der teilnehmenden Kanäle. Clips lassen sich einzeln ausschließen, Spiele als "ab 18" eintragen —
 * deren Clips laufen nur mit Freigabe des Kanalinhabers (lib/overlay-clip-rules.ts).
 */
export default function OverlayClipsAdmin() {
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [onlyRestricted, setOnlyRestricted] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/overlay-clips", { cache: "no-store" }).catch(() => null);
    const json = res?.ok ? await res.json() : { clips: [], labelledChannels: [], matureGames: [] };
    setData(json);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/overlay-clips", { cache: "no-store" })
      .then(r => (r.ok ? r.json() : { clips: [], labelledChannels: [], matureGames: [] }))
      .then((json: Data) => { if (!cancelled) setData(json); })
      .catch(() => { if (!cancelled) setData({ clips: [], labelledChannels: [], matureGames: [] }); });
    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.clips ?? []).filter(c =>
      (!onlyRestricted || c.restriction)
      && (!q || c.title.toLowerCase().includes(q) || c.channelLogin.includes(q) || (c.game ?? "").toLowerCase().includes(q)));
  }, [data, query, onlyRestricted]);

  const channels = useMemo(() => new Set((data?.clips ?? []).map(c => c.channelLogin)).size, [data]);

  async function put(body: Record<string, unknown>, key: string) {
    setBusy(key);
    try {
      const res = await fetch("/api/admin/overlay-clips", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(json.error ?? "Fehlgeschlagen"); return; }
      await load();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        Clips im Community-Clip-Loop der OBS-Overlays (Intro, Clip-Pause, Outro). Alle Clips von Mitgliedern, die sich
        nicht abgemeldet haben, sind erlaubt. Schließt du einen Clip aus, läuft er bei niemandem mehr.
      </p>

      {data === null ? (
        <p className="flex items-center gap-2 text-sm text-gray-400"><Loader2 className="w-4 h-4 animate-spin" /> Lade Clips von Twitch …</p>
      ) : (
        <>
          {/* ── Alters-Hinweis ── */}
          <div className="glass rounded-2xl p-4 space-y-3">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wide">
              <ShieldAlert className="w-3.5 h-3.5" /> Spiele ab 18
            </h2>
            <p className="text-xs text-gray-500">
              Die Liste sperrt nichts, sie hilft nur beim Erkennen: Clips dieser Spiele sind erlaubt, und jeder Streamer
              entscheidet selbst, ob er sie in seinem Overlay zeigt. Weil Twitch davor einen Alters-Hinweis setzt, muss sich
              der Kanalinhaber einmal neu mit Twitch angemeldet haben, erst dann können sie laufen. Spiele werden erkannt,
              sobald ein Community-Kanal sie streamt. Fehlt eins, trägst du es über „Ab 18“ an einem Clip ein.
            </p>
            {data.matureGames.length === 0 ? (
              <p className="text-xs text-gray-500">Noch keine Spiele eingetragen.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {data.matureGames.map(g => (
                  <span key={g.gameId} className="flex items-center gap-1.5 text-xs pl-2.5 pr-1 py-1 rounded-lg border border-line text-gray-200">
                    {g.name}
                    <span className="text-xs text-gray-500">{g.source === "admin" ? "manuell" : "automatisch"}</span>
                    <button
                      onClick={() => put({ gameId: g.gameId, mature: false }, `game-${g.gameId}`)}
                      disabled={busy === `game-${g.gameId}`}
                      title="Eintrag entfernen"
                      className="p-0.5 rounded hover:bg-white/10 disabled:opacity-50"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            {data.labelledChannels.length > 0 && (
              <p className="text-xs text-gray-500">
                Kanäle mit Inhaltskennzeichnung, deren Twitch-Anmeldung noch fehlt:{" "}
                <span className="text-gray-300">{data.labelledChannels.map(c => c.login).join(", ")}</span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Titel, Kanal oder Spiel" className="input-glass" style={{ paddingLeft: 36 }} />
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-400 cursor-pointer">
              <input type="checkbox" checked={onlyRestricted} onChange={e => setOnlyRestricted(e.target.checked)} className="accent-primary" />
              nur nicht laufende
            </label>
          </div>
          <p className="text-xs text-gray-500">
            {data.clips.length} Clips von {channels} {channels === 1 ? "Kanal" : "Kanälen"} · {data.clips.filter(c => !c.restriction).length} können laufen
          </p>

          {filtered.length === 0 ? (
            <p className="text-sm text-gray-500">Keine Clips gefunden.</p>
          ) : (
            <ul className="space-y-1.5">
              {filtered.map(c => (
                <li key={c.id} className={`flex flex-wrap sm:flex-nowrap items-center gap-3 rounded-xl border px-2.5 py-2 ${c.restriction === "blocked" ? "border-rose-500/20 bg-rose-500/5" : "border-line"}`}>
                  {c.thumbnailUrl
                    // eslint-disable-next-line @next/next/no-img-element -- Twitch-Vorschaubild, externe Quelle
                    ? <img src={c.thumbnailUrl} alt="" className="w-24 aspect-video rounded-md object-cover shrink-0 bg-black/40" />
                    : <span className="w-24 aspect-video rounded-md shrink-0 bg-black/40" />}
                  <a href={`https://clips.twitch.tv/${c.id}`} target="_blank" rel="noopener noreferrer" className="flex-1 min-w-0 hover:text-primary-fg">
                    <span className="block text-sm text-gray-200 truncate">{c.title}</span>
                    <span className="block text-xs text-gray-500">
                      {c.channel} · {c.views.toLocaleString("de-DE")} Aufrufe · {c.durationSec} s{c.game ? ` · ${c.game}` : ""}
                    </span>
                    {c.direct && <span className="block text-xs text-gray-400">Ab 18 – läuft bei allen, die Clips ab 18 zeigen</span>}
                    {c.restriction && <span className={`block text-xs ${c.restriction === "blocked" ? "text-rose-300" : "text-amber-300"}`}>{RESTRICTION_LABEL[c.restriction]}</span>}
                  </a>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {c.gameId && c.restriction !== "game" && !c.direct && (
                      <button
                        onClick={() => put({ gameId: c.gameId, gameName: c.game, mature: true }, `game-${c.gameId}`)}
                        disabled={busy === `game-${c.gameId}`}
                        title="Spiel als ab 18 eintragen, wenn Twitch bei seinen Clips einen Alters-Hinweis zeigt"
                        className="flex items-center gap-1 text-xs px-2 py-1.5 rounded-lg border border-line text-gray-400 hover:text-rose-300 hover:border-rose-400/40 disabled:opacity-50 max-lg:min-h-10"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" /> Ab 18
                      </button>
                    )}
                    <button
                      onClick={() => put({ clipId: c.id, blocked: c.restriction !== "blocked" }, c.id)}
                      disabled={busy === c.id}
                      className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border transition-all disabled:opacity-50 ${
                        c.restriction === "blocked" ? "border-rose-400/40 text-rose-300 hover:text-primary-fg hover:border-primary/40" : "border-primary/30 text-primary-fg hover:border-rose-400/40 hover:text-rose-300"
                      } max-lg:min-h-10`}
                    >
                      {busy === c.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : c.restriction === "blocked" ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {c.restriction === "blocked" ? "Ausgeschlossen" : "Ausschließen"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
