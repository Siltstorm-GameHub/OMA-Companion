"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "@/components/icons";
import { toast } from "sonner";

export default function QuestRegenerateButton() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function regenerate() {
    const confirmed = await new Promise<boolean>((resolve) => {
      toast("Wochenquests neu auslosen?", {
        description: "Ersetzt nur Quests, die noch niemand geschafft hat. Angefangener Fortschritt darin geht verloren.",
        action:  { label: "Neu auslosen", onClick: () => resolve(true)  },
        cancel:  { label: "Abbrechen",           onClick: () => resolve(false) },
        duration: 10000,
      });
    });
    if (!confirmed) return;

    setLoading(true);
    const toastId = toast.loading("Lose neue Quests aus…");
    try {
      const res = await fetch("/api/quests", { method: "POST" });
      if (res.ok) {
        const { replaced, kept } = await res.json();
        toast.success(replaced === 0 ? "Nichts ausgetauscht" : `${replaced} ${replaced === 1 ? "Quest" : "Quests"} ausgetauscht, ${kept} behalten`, { id: toastId });
        router.refresh();
      } else {
        toast.error("Das Auslosen hat nicht geklappt", { id: toastId });
      }
    } catch {
      toast.error("Netzwerkfehler", { id: toastId });
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={regenerate}
      disabled={loading}
      title="Wochenquests neu auslosen"
      className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-white glass border border-line hover:border-line-strong px-3 py-2 rounded-card transition-all disabled:opacity-50"
    >
      <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
      Neu auslosen
    </button>
  );
}
