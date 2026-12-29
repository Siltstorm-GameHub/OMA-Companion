"use client";
// Gleicht die Mitgliederliste mit dem Discord-Server ab. Das Ergebnis steht als eigene Zeile
// unter der Suchleiste (das Eltern-Element ist flex-wrap).
import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "@/components/icons";

export default function SyncMembersButton() {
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
        const parts = [
          `✅ ${data.total} Mitglieder`,
          `${data.created} neu`,
          `${data.updated} aktualisiert`,
          data.merged > 0 ? `${data.merged} zusammengeführt` : null,
          data.fixed  > 0 ? `${data.fixed} repariert`        : null,
          data.markedLeft     > 0 ? `${data.markedLeft} als ausgetreten markiert` : null,
          data.markedReturned > 0 ? `${data.markedReturned} zurückgekehrt`        : null,
        ].filter(Boolean).join(" · ");
        setResult(parts);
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
    </>
  );
}
