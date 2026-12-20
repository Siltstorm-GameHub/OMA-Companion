"use client";

import { useState } from "react";
import { Radio, Search } from "lucide-react";
import HelpTip from "@/components/overlay/HelpTip";
import {
  COMMUNITY_CHAT_MAX, COMMUNITY_CHAT_MAX_PICKED, type CommunityChatConfig, type CommunityChatMode,
} from "@/components/overlay/communityChat";

export type CommunityMember = { id: string; name: string; login: string };

const MODES: { key: CommunityChatMode; label: string; hint: string }[] = [
  { key: "off", label: "Nur mein Chat", hint: "dein Kanal – beim gemeinsamen Streamen alle Beteiligten" },
  { key: "live", label: "Alle, die live sind", hint: `andere Mitglieder, sobald sie streamen (bis zu ${COMMUNITY_CHAT_MAX})` },
  { key: "picked", label: "Ausgewählte Kanäle", hint: "nur die Mitglieder, die du auswählst – wenn sie live sind" },
];

/**
 * Mehr → Chat: Chats anderer Community-Kanäle zusätzlich einblenden (siehe components/overlay/communityChat.ts).
 * Gilt für die Chat-Quelle in OBS und die Kamera-Szene „Kamera + Chat“.
 */
export default function CommunityChatSettings({ value, onChange, members }: {
  value: CommunityChatConfig; onChange: (next: CommunityChatConfig) => void; members: CommunityMember[];
}) {
  const [query, setQuery] = useState("");
  const picked = new Set(value.picked);
  const q = query.trim().toLowerCase();
  // Ausgewählte zuerst, damit man sieht, was an ist; Suche über Name und Twitch-Login.
  const list = members
    .filter(m => !q || m.name.toLowerCase().includes(q) || m.login.includes(q))
    .sort((a, b) => Number(picked.has(b.id)) - Number(picked.has(a.id)));
  const toggle = (id: string) => onChange({
    ...value,
    picked: picked.has(id) ? value.picked.filter(x => x !== id) : [...value.picked, id].slice(0, COMMUNITY_CHAT_MAX_PICKED),
  });

  return (
    <div className="space-y-2.5">
      <p className="flex items-center gap-1.5 text-sm text-gray-200 font-medium">
        <Radio className="w-3.5 h-3.5 text-teal-300" /> Chats aus der Community
        <HelpTip text="Blendet zusätzlich die Chats anderer Mitglieder ein, die gerade live sind – in der Chat-Quelle für OBS und in der Kamera-Szene „Kamera + Chat“. Vor jeder Nachricht stehen Logo und Name des Kanals, aus dem sie kommt. Wer offline geht, fällt automatisch wieder heraus." />
      </p>
      <div className="grid gap-2 sm:grid-cols-3">
        {MODES.map(m => (
          <button
            key={m.key} type="button" onClick={() => onChange({ ...value, mode: m.key })}
            aria-pressed={value.mode === m.key}
            className={`text-left rounded-xl border px-3 py-2 transition ${value.mode === m.key ? "border-teal-400/60 bg-teal-400/10" : "border-white/10 hover:border-white/25"}`}
          >
            <span className="block text-sm text-gray-200 font-medium">{m.label}</span>
            <span className="block text-xs text-gray-500">{m.hint}</span>
          </button>
        ))}
      </div>
      {value.mode === "picked" && (
        <div className="rounded-xl border border-white/10 p-3 space-y-2">
          <div className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-gray-500" />
            <input
              value={query} onChange={e => setQuery(e.target.value)} placeholder="Mitglied suchen …"
              className="flex-1 bg-transparent text-sm text-gray-200 placeholder:text-gray-600 outline-none"
            />
            <span className="text-xs text-gray-500">{value.picked.length} ausgewählt</span>
          </div>
          <div className="max-h-56 overflow-y-auto grid gap-1 sm:grid-cols-2">
            {list.map(m => (
              <label key={m.id} className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-white/5 cursor-pointer">
                <input type="checkbox" checked={picked.has(m.id)} onChange={() => toggle(m.id)} className="accent-teal-400" />
                <span className="text-sm text-gray-200 truncate">{m.name}</span>
                {m.login !== m.name.toLowerCase() && <span className="text-xs text-gray-500 truncate">twitch.tv/{m.login}</span>}
              </label>
            ))}
            {list.length === 0 && <p className="text-xs text-gray-500 px-2">Niemand gefunden.</p>}
          </div>
          <p className="text-xs text-gray-500">
            Erscheinen nur, solange sie live sind – höchstens {COMMUNITY_CHAT_MAX} gleichzeitig (die mit den meisten Zuschauern).
          </p>
        </div>
      )}
    </div>
  );
}
