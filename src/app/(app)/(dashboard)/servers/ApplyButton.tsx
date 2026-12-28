"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Send, X } from "@/components/icons";

export default function ApplyButton({
  serverId, status, isFull, waitlistPosition,
}: { serverId: string; status: string; isFull: boolean; waitlistPosition?: number }) {
  const [loading, setLoading] = useState(false);
  const [showMessageBox, setShowMessageBox] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();

  async function apply() {
    setLoading(true);
    try {
      const res = await fetch(`/api/servers/${serverId}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: message.trim() || undefined }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "Anfrage fehlgeschlagen");
        return;
      }
      toast.success("Anfrage abgeschickt");
      setShowMessageBox(false);
      setMessage("");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function cancel() {
    setLoading(true);
    try {
      const res = await fetch(`/api/servers/${serverId}/apply`, { method: "DELETE" });
      if (!res.ok) { toast.error("Fehler beim Zurückziehen"); return; }
      toast("Anfrage zurückgezogen", { icon: <X className="w-4 h-4 text-gray-400" /> });
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  if (status === "pending") {
    return (
      <div className="flex min-h-11 items-center justify-between gap-2">
        <span className="text-sm font-semibold px-3 py-2 rounded-control bg-amber-500/10 text-amber-400 border border-amber-500/20">
          Anfrage läuft
        </span>
        <button onClick={cancel} disabled={loading}
          className="text-sm px-3 min-h-11 rounded-control text-muted hover:text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-50">
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Zurückziehen"}
        </button>
      </div>
    );
  }

  if (status === "waitlisted") {
    return (
      <div className="flex min-h-11 items-center justify-between gap-2">
        <span className="text-sm font-semibold px-3 py-2 rounded-control bg-violet-500/10 text-violet-300 border border-violet-500/20">
          Warteliste{waitlistPosition ? ` · Platz ${waitlistPosition}` : ""}
        </span>
        <button onClick={cancel} disabled={loading}
          className="text-sm px-3 min-h-11 rounded-control text-muted hover:text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-50">
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Zurückziehen"}
        </button>
      </div>
    );
  }

  if (showMessageBox) {
    return (
      <div className="flex flex-col gap-2 w-full">
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Kurze Nachricht (optional)"
          rows={2}
          className="bg-surface-2 border border-line rounded-control px-3 py-2 text-sm text-fg placeholder:text-subtle focus:outline-none focus:border-line resize-none"
        />
        <div className="flex gap-2 justify-end">
          <button onClick={() => setShowMessageBox(false)} className="text-sm px-3 min-h-11 rounded-control text-muted hover:bg-line transition-colors">
            Abbrechen
          </button>
          <button onClick={apply} disabled={loading}
            className="flex items-center gap-1.5 text-sm px-4 min-h-11 rounded-control font-bold bg-primary hover:bg-primary-hover text-primary-ink disabled:opacity-50 transition-colors">
            {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
            Absenden
          </button>
        </div>
      </div>
    );
  }

  return (
    <button onClick={() => setShowMessageBox(true)}
      className="w-full min-h-11 rounded-control px-4 text-sm font-bold bg-[#60a5fa] text-[#0b0b14] transition hover:brightness-110">
      {isFull ? "Auf die Warteliste" : "Zugang anfragen"}
    </button>
  );
}
