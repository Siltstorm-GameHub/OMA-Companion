"use client";

import { useState } from "react";
import { LayoutGrid, Radio, Tv2 } from "@/components/icons";
import { OverlayConnectionStatus, useOverlayConnection } from "@/components/overlay/OverlayConnectionStatus";
import { useOverlayAutoSave } from "@/components/overlay/useOverlayAutoSave";
import type { WebOverlay } from "@/components/overlay/webOverlay";
import type { CommunityChatConfig } from "@/components/overlay/communityChat";
import type { CommunityMember } from "./CommunityChatSettings";
import LiveControl from "./live/LiveControl";
import ObsSetup from "./ObsSetup";
import WebOverlayEditor from "./WebOverlayEditor";
import type { OverlayTab } from "./settingsTabs";

const TABS: { key: OverlayTab; label: string; icon: typeof Tv2 }[] = [
  { key: "steuern", label: "Steuern", icon: Radio },
  { key: "anpassen", label: "Anpassen", icon: LayoutGrid },
  { key: "obs", label: "In OBS einrichten", icon: Tv2 },
];

export default function OverlayPage({
  overlayUrl: initialUrl, initialWeb, initialCommunityChat, communityMembers, streamingEvents, twitchConnected, initialTab,
}: {
  overlayUrl: string; initialWeb: WebOverlay; initialCommunityChat: CommunityChatConfig; communityMembers: CommunityMember[];
  streamingEvents: { id: string; title: string; startAt: string }[]; twitchConnected: boolean; initialTab: OverlayTab;
}) {
  const [tab, setTab] = useState(initialTab);
  const [overlayUrl, setOverlayUrl] = useState(initialUrl);
  const [web, setWeb] = useState(initialWeb);
  const [communityChat, setCommunityChat] = useState(initialCommunityChat);
  // Zwei Speicherer: Eine Änderung am Chat schreibt das Overlay nicht mit
  const webStatus = useOverlayAutoSave({ web });
  const chatStatus = useOverlayAutoSave({ communityChat });
  const connection = useOverlayConnection(tab === "obs" ? 5000 : 15_000);

  function pick(next: OverlayTab) {
    setTab(next);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url.pathname + url.search);
  }

  return (
    <div className="max-w-3xl mx-auto w-full p-4 sm:p-8 space-y-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Tv2 className="w-5 h-5 text-teal-400" />
        <h1 className="text-lg font-semibold text-white">Overlay</h1>
        <span className="grow" />
        <OverlayConnectionStatus connection={connection} compact />
      </div>

      <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Bereich">
        {TABS.map(t => (
          <button
            key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => pick(t.key)}
            className={`flex items-center justify-center gap-1.5 text-sm px-2 py-2 rounded-xl border font-medium transition-all ${
              tab === t.key ? "bg-teal-500/15 border-teal-500/40 text-teal-300" : "border-white/[0.08] text-gray-500 hover:text-gray-300 hover:border-white/20"
            }`}
          >
            <t.icon className="w-4 h-4 shrink-0 hidden sm:block" />
            {t.key === "obs" ? <><span className="sm:hidden">OBS</span><span className="hidden sm:inline">{t.label}</span></> : t.label}
          </button>
        ))}
      </div>

      {tab === "steuern" && <LiveControl embedded onCustomize={() => pick("anpassen")} />}
      {tab === "anpassen" && (
        <WebOverlayEditor value={web} onChange={setWeb} overlayUrl={overlayUrl} twitchConnected={twitchConnected} status={webStatus}
          initialView={streamingEvents.length > 0 ? "event" : "profile"} />
      )}
      {tab === "obs" && (
        <ObsSetup overlayUrl={overlayUrl} onNewUrl={setOverlayUrl} connection={connection} streamingEvents={streamingEvents}
          communityChat={communityChat} onCommunityChat={setCommunityChat} communityMembers={communityMembers} status={chatStatus} />
      )}
    </div>
  );
}
