"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ChevronDown, Clapperboard, History, Loader2, LogOut, MessageCircle, Moon, Move, RefreshCw, Rocket, Tv2 } from "@/components/icons";
import { OverlayConnectionStatus, type OverlayConnection } from "@/components/overlay/OverlayConnectionStatus";
import { SaveStatusBar, type SaveStatus } from "@/components/overlay/useOverlayAutoSave";
import type { CommunityChatConfig } from "@/components/overlay/communityChat";
import { formatBerlinDate } from "@/lib/time";
import CommunityChatSettings, { type CommunityMember } from "./CommunityChatSettings";
import LiveControlQr from "./LiveControlQr";
import SceneLink, { obsDragUrl } from "./SceneLink";
import StudioAppCard from "./StudioAppCard";

const SCENES = [
  { key: "pause", icon: Moon, label: "Pause", hint: "immer Pausen-Szene" },
  { key: "intro", icon: Rocket, label: "Intro", hint: "Clips und Countdown" },
  { key: "clips", icon: Clapperboard, label: "Clips", hint: "Clip-Pause" },
  { key: "outro", icon: LogOut, label: "Outro", hint: "Clips zum Schluss" },
  { key: "rewind", icon: History, label: "Rewind", hint: "OMA Rewind als Intro, Pause oder Outro" },
];

/** Link in OBS einfügen, dazu eingeklappt: Chat-Quelle, feste Links je Szene und neue Links. */
export default function ObsSetup({ overlayUrl, onNewUrl, connection, streamingEvents, communityChat, onCommunityChat, communityMembers, status }: {
  overlayUrl: string; onNewUrl: (url: string) => void; connection: OverlayConnection | null;
  streamingEvents: { id: string; title: string; startAt: string }[];
  communityChat: CommunityChatConfig; onCommunityChat: (next: CommunityChatConfig) => void; communityMembers: CommunityMember[]; status: SaveStatus;
}) {
  const [busy, setBusy] = useState(false);
  const sceneUrl = (scene: string) => { const u = new URL(overlayUrl); u.searchParams.set("scene", scene); return u.toString(); };
  // Chat-Quelle: eigener Pfad mit demselben Schlüssel (overlay/streamer/[userId]/chat)
  const chatUrl = (() => { const u = new URL(overlayUrl); u.pathname = `${u.pathname.replace(/\/$/, "")}/chat`; return u.toString(); })();

  async function regenerate() {
    if (!confirm("Neue Links erzeugen? Die bisherigen funktionieren danach nicht mehr – du musst sie in OBS ersetzen.")) return;
    setBusy(true);
    try {
      const res = await fetch("/api/profile/overlay/regenerate", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.overlayUrl) { toast.error(data.error ?? "Link konnte nicht erneuert werden"); return; }
      onNewUrl(data.overlayUrl);
      toast.success("Neue Links erzeugt – jetzt in OBS ersetzen");
    } catch {
      toast.error("Link konnte nicht erneuert werden");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="glass rounded-2xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-gray-100">Ein Link für alle Szenen</h2>
        <p className="text-xs text-gray-500">
          Zieh den Griff <Move className="w-3 h-3 inline -mt-0.5" /> in OBS in das Feld „Quellen“, Name und Größe (1920×1080) kommen von selbst mit.
          Oder füge den Link als Browser-Quelle ein. Leg die Quelle in jede Szene, in der das Overlay erscheinen soll.
        </p>
        <SceneLink icon={Tv2} label="Dein Overlay-Link" hint="bleibt immer gleich" url={overlayUrl} dragUrl={obsDragUrl(overlayUrl, "OMA Overlay")} />
        <OverlayConnectionStatus connection={connection} />
        <div className="hidden sm:block border-t border-white/[0.06] pt-4"><LiveControlQr size={104} /></div>
      </div>

      <Fold title="Chat für OBS" hint="eigene Quelle, Größe frei wählbar">
        <SceneLink icon={MessageCircle} label="Chat-Link" hint="durchsichtig, neue Nachrichten unten" url={chatUrl} dragUrl={obsDragUrl(chatUrl, "OMA Chat", { width: 420, height: 640 })} />
        <CommunityChatSettings value={communityChat} onChange={onCommunityChat} members={communityMembers} />
      </Fold>

      <Fold title="Feste Links je Szene" hint="nur nötig, wenn du in OBS eigene Szenen dafür hast">
        {SCENES.map(s => <SceneLink key={s.key} icon={s.icon} label={s.label} hint={s.hint} url={sceneUrl(s.key)} dragUrl={obsDragUrl(sceneUrl(s.key), `OMA ${s.label}`)} />)}
      </Fold>

      <Fold title="Links neu erzeugen" hint="falls ein Link im Stream zu sehen war">
        <p className="text-xs text-gray-500">Alle bisherigen Links funktionieren danach nicht mehr. Ersetze sie in OBS.</p>
        <button onClick={regenerate} disabled={busy}
          className="flex items-center gap-1.5 text-sm px-3 py-2 rounded-lg border border-white/[0.08] text-gray-300 hover:text-primary-fg hover:border-primary/40 transition-all disabled:opacity-50">
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} Links neu erzeugen
        </button>
      </Fold>

      {streamingEvents.length > 0 && (
        <div className="glass rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-gray-100">Als Streamer angemeldet</h2>
          <p className="text-xs text-gray-500 mt-1 mb-2">Erscheinen automatisch, sobald sie losgehen:</p>
          <ul className="space-y-0.5 text-xs">
            {streamingEvents.map(e => (
              <li key={e.id}>
                <Link href={`/tournament/${e.id}`} className="text-teal-300 hover:underline">{e.title}</Link>
                <span className="text-gray-500"> · {formatBerlinDate(new Date(e.startAt), { weekday: "short", day: "2-digit", month: "2-digit" })}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <StudioAppCard />
      <SaveStatusBar status={status} />
    </>
  );
}

function Fold({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <details className="glass rounded-2xl group">
      <summary className="flex items-center gap-2 px-5 py-4 cursor-pointer list-none">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-gray-100">{title}</span>
          <span className="block text-xs text-gray-500">{hint}</span>
        </span>
        <ChevronDown className="w-4 h-4 text-gray-500 transition-transform group-open:rotate-180" />
      </summary>
      <div className="px-5 pb-5 space-y-4">{children}</div>
    </details>
  );
}
