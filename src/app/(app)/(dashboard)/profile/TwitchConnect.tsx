"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Check, Loader2, Bell, Unlink, Zap, Tv2 } from "@/components/icons";

export type TwitchConnectStatus =
  | { connected: false }
  | { connected: true; login: string; realtime: boolean; followers: number | null; missingScopes: string[] };

const LOGIN_URL = "/api/twitch/broadcaster/login?returnTo=/profile";

const RESULT_TOASTS: Record<string, [kind: "success" | "error", text: string]> = {
  verbunden: ["success", "Mit Twitch angemeldet – Follower, Subs und Alerts sind jetzt im Overlay verfügbar"],
  vergeben: ["error", "Dieser Twitch-Account ist bereits einem anderen OMA-Konto zugeordnet"],
  fehler: ["error", "Twitch-Anmeldung fehlgeschlagen – bitte noch einmal versuchen"],
  abgebrochen: ["error", "Twitch-Anmeldung abgebrochen"],
};

/** Status des optionalen Twitch-Logins laden — und das Ergebnis der Rückkehr von Twitch melden. */
export function useTwitchConnect() {
  const [status, setStatus] = useState<TwitchConnectStatus | null>(null);

  useEffect(() => {
    const url = new URL(window.location.href);
    const result = url.searchParams.get("twitch");
    if (result && RESULT_TOASTS[result]) {
      const [kind, text] = RESULT_TOASTS[result];
      toast[kind](text);
      url.searchParams.delete("twitch");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    fetch("/api/twitch/broadcaster/status", { cache: "no-store" })
      .then(r => (r.ok ? r.json() : { connected: false }))
      .then(setStatus)
      .catch(() => setStatus({ connected: false }));
  }, []);

  async function disconnect() {
    const res = await fetch("/api/twitch/broadcaster/status", { method: "DELETE" });
    if (!res.ok) { toast.error("Trennen fehlgeschlagen"); return; }
    setStatus({ connected: false });
    toast.success("Twitch-Anmeldung getrennt – dein Kanal bleibt im Profil stehen");
  }

  return { status, disconnect };
}

/** Kurze Zeile in der Profil-Anzeige. */
export function TwitchConnectBadge({ status, hasChannel, onDisconnect }: {
  status: TwitchConnectStatus | null; hasChannel: boolean; onDisconnect: () => void;
}) {
  const [busy, setBusy] = useState(false);
  if (!status) return null;
  if (!status.connected) {
    if (!hasChannel) return null;
    return (
      <a href={LOGIN_URL} className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-[#bf94ff] transition-colors">
        <Bell className="w-3.5 h-3.5" /> Mit Twitch anmelden für Follower- &amp; Sub-Alerts
      </a>
    );
  }
  return (
    <span className="flex items-center gap-2 text-xs text-gray-400">
      <span className="flex items-center gap-1 text-teal-300"><Check className="w-3.5 h-3.5" /> Mit Twitch angemeldet</span>
      <span className="text-gray-600">·</span>
      <Link href="/profile/overlay?tab=alerts" className="hover:text-white transition-colors">Alerts einrichten</Link>
      <button
        disabled={busy}
        onClick={async () => { setBusy(true); await onDisconnect(); setBusy(false); }}
        className="text-gray-600 hover:text-rose-300 transition-colors disabled:opacity-50"
        title="Twitch-Anmeldung trennen (Kanalname bleibt)"
      >
        Trennen
      </button>
    </span>
  );
}

/** Auswahl im Profil-Formular: nur Kanal nennen oder zusätzlich mit Twitch anmelden. */
export function TwitchConnectChoice({ status, onDisconnect }: { status: TwitchConnectStatus | null; onDisconnect: () => void }) {
  const [busy, setBusy] = useState(false);
  const connected = status?.connected === true;
  const card = (active: boolean) =>
    `rounded-xl border p-3 text-left transition-colors ${active ? "border-[#9146ff]/50 bg-[#9146ff]/10" : "border-line bg-surface-2/40"}`;

  return (
    <div className="grid sm:grid-cols-2 gap-2 pt-1">
      <div className={card(!connected)}>
        <p className="flex items-center gap-1.5 text-xs font-semibold text-gray-200"><Tv2 className="w-3.5 h-3.5 text-[#9146ff]" /> Nur Kanal nennen</p>
        <p className="text-xs text-gray-500 mt-1">
          Reicht für „Community streamt gerade“, Clips und das OBS-Overlay. Keine Anmeldung bei Twitch nötig.
        </p>
      </div>
      <div className={card(connected)}>
        <p className="flex items-center gap-1.5 text-xs font-semibold text-gray-200"><Zap className="w-3.5 h-3.5 text-[#bf94ff]" /> Mit Twitch anmelden</p>
        <p className="text-xs text-gray-500 mt-1">
          Zusätzlich Letzter Follower/Sub, Follower-Ziel und Alerts im Overlay, und in OMA Hub Studio Streamtitel und Spiel ändern. Liest Follower, Subs und Bits und spielt deine Clips aus Spielen ab 18 im Overlay ohne Alters-Hinweis ab. Chat-Nachrichten schreibt und moderiert nur OMA Hub Studio – und nur, wenn du das dort selbst auslöst oder einschaltest.
        </p>
        {status === null ? (
          <Loader2 className="w-3.5 h-3.5 mt-2 animate-spin text-gray-500" />
        ) : connected ? (
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <span className="flex items-center gap-1 text-xs text-teal-300"><Check className="w-3.5 h-3.5" /> angemeldet als {status.login}</span>
            {!status.realtime && <span className="text-[11px] text-amber-300/80">Abfrage-Modus (Follower mit kurzer Verzögerung)</span>}
            {status.missingScopes.length > 0 && (
              <a href={LOGIN_URL} className="text-[11px] text-amber-300 hover:text-amber-200 underline underline-offset-2">
                Neu anmelden – für neue Funktionen im Overlay und in OMA Hub Studio
              </a>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={async () => { setBusy(true); await onDisconnect(); setBusy(false); }}
              className="flex items-center gap-1 text-xs text-gray-500 hover:text-rose-300 transition-colors disabled:opacity-50"
            >
              <Unlink className="w-3 h-3" /> Trennen
            </button>
          </div>
        ) : (
          <a href={LOGIN_URL}
            className="inline-flex items-center gap-1.5 mt-2 text-xs px-3 py-1.5 rounded-lg bg-[#9146ff] hover:bg-[#a970ff] text-white font-medium transition-colors max-lg:min-h-10">
            <Tv2 className="w-3.5 h-3.5" /> Mit Twitch anmelden
          </a>
        )}
      </div>
    </div>
  );
}
