"use client";
// Gleicht die Mitgliederliste mit dem Discord-Server ab (läuft auch jeden Montag von selbst, api/cron/member-sync).
// Der letzte Lauf bzw. das Ergebnis steht als eigene Zeile
// unter der Suchleiste (das Eltern-Element ist flex-wrap).
import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "@/components/icons";
import { relativeSince } from "@/lib/admin-users";
import { memberSyncSummary, type MemberSyncRun } from "@/lib/member-sync-status";

export default function SyncMembersButton({ lastRun, now }: { lastRun: MemberSyncRun | null; now: number }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const router = useRouter();

  async function handleSync() {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/admin/sync-members", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setResult(`✅ ${memberSyncSummary(data)}`);
        router.refresh();
      } else {
        setResult(`❌ ${data.error ?? "Abgleich fehlgeschlagen"}`);
      }
    } catch {
      setResult("❌ Abgleich fehlgeschlagen. Bitte noch einmal versuchen.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button type="button" onClick={handleSync} disabled={loading}
        className="flex items-center gap-2 rounded-xl border border-line-strong px-3 py-2 text-xs font-semibold text-gray-300 hover:bg-line disabled:opacity-50">
        <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        {loading ? "Gleicht ab …" : "Discord abgleichen"}
      </button>
      <p role="status" className={result ? "basis-full text-xs text-gray-400" : "sr-only"}>{result}</p>
      {!result && (
        <p className={`basis-full text-xs ${lastRun && !lastRun.ok ? "text-warning" : "text-gray-500"}`}>
          {!lastRun
            ? "Der Abgleich läuft jeden Montagmorgen automatisch."
            : lastRun.ok
              ? `Zuletzt ${lastRun.source === "auto" ? "automatisch" : "von Hand"} abgeglichen: ${relativeSince(lastRun.at, now)} · ${memberSyncSummary(lastRun.counts)}`
              : `Letzter Abgleich fehlgeschlagen (${relativeSince(lastRun.at, now)}): ${lastRun.error}`}
        </p>
      )}
    </>
  );
}
