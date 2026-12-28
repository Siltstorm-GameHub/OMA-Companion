"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useGuestGate } from "@/components/GuestGate";
import { Check, Heart, X } from "@/components/icons";
import type { GameMatchInfo } from "@/lib/games/matches";
import { SWIPE_LABELS, othersLabel, type SwipeStatus } from "@/lib/games/swipe";

const STYLE: Record<SwipeStatus, { icon: typeof Check; color: string; on: string; title: string }> = {
  in: { icon: Check, color: "text-success", on: "border-success bg-success text-canvas", title: "Hab ich und würde spielen, sehen alle" },
  wish: { icon: Heart, color: "text-rose-400", on: "border-rose-400 bg-rose-400 text-canvas", title: "Hab ich noch nicht. Bei Angeboten sagen wir dir Bescheid" },
  out: { icon: X, color: "text-fg/80", on: "border-fg bg-fg text-canvas", title: "Bleibt privat" },
};

/** Die drei Entscheidungen wie in der Wischansicht. Noch einmal tippen nimmt sie zurück. */
export default function GameChoice({ slug, initial, guest }: { slug: string; initial: SwipeStatus | null; guest: boolean }) {
  const router = useRouter();
  const { openGate } = useGuestGate();
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function choose(s: SwipeStatus) {
    if (guest) { openGate(); return; }
    const before = value;
    const next = value === s ? null : s;
    setValue(next);
    setBusy(true);
    try {
      const res = await fetch(`/api/games/${encodeURIComponent(slug)}/reaction`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Speichern fehlgeschlagen");
      const match = data.match as GameMatchInfo | null | undefined;
      if (match?.isNew) toast.success(`Match: ${othersLabel(match)} ${match.count > 2 ? "sind" : "ist"} auch am Start!`);
      router.refresh();
    } catch (err) {
      setValue(before);
      toast.error(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div role="group" aria-label="Deine Wahl" className="grid grid-cols-3 gap-2">
      {(["in", "wish", "out"] as const).map(s => {
        const { icon: Icon, color, on, title } = STYLE[s];
        const active = value === s;
        return (
          <button key={s} type="button" onClick={() => choose(s)} disabled={busy} aria-pressed={active} title={title}
            className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-1 text-xs font-extrabold leading-tight transition active:scale-95 ${active ? on : "border-line-strong bg-surface text-fg hover:border-fg/40"}`}>
            <Icon className={`size-5 ${active ? "" : color}`} />{SWIPE_LABELS[s]}
          </button>
        );
      })}
    </div>
  );
}
