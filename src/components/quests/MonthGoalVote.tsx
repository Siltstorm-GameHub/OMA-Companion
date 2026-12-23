"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check } from "@/components/icons";

type Option = { type: string; title: string; counts: string; votes: number };

/** Abstimmung über das nächste Monatsziel: antippen = Stimme, änderbar bis zum Monatsende. */
export default function MonthGoalVote({ monthLabel, options, mine }: { monthLabel: string; options: Option[]; mine: string | null }) {
  const router = useRouter();
  const [picked, setPicked] = useState(mine);
  const [busy, setBusy] = useState(false);

  async function vote(type: string) {
    if (busy || type === picked) return;
    const before = picked;
    setPicked(type);
    setBusy(true);
    try {
      const res = await fetch("/api/quests/month-goal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type }) });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Das hat nicht geklappt");
      toast.success("Deine Stimme zählt");
      router.refresh();
    } catch (err) {
      setPicked(before);
      toast.error(err instanceof Error ? err.message : "Netzwerkfehler");
    } finally {
      setBusy(false);
    }
  }

  // Eigene, noch nicht vom Server bestätigte Stimme gleich mitzählen
  const count = (o: Option) => o.votes + (picked === o.type && mine !== o.type ? 1 : 0) - (mine === o.type && picked !== o.type ? 1 : 0);

  return (
    <fieldset className="space-y-2" disabled={busy}>
      <legend className="mb-2 text-sm font-bold text-fg">Geschafft! Was soll das Ziel im {monthLabel} sein?</legend>
      {options.map(o => {
        const on = picked === o.type;
        return (
          <button key={o.type} type="button" aria-pressed={on} onClick={() => vote(o.type)}
            className={`flex min-h-14 w-full items-center gap-3 rounded-control border px-3 py-2 text-left transition-colors ${on ? "border-primary bg-primary-soft" : "border-line bg-surface-2 hover:border-line-strong"}`}>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-fg">{o.title}</span>
              <span className="block text-xs text-muted">{o.counts}</span>
            </span>
            {on && <Check className="size-4 shrink-0 text-primary-fg" aria-hidden />}
            <span className="shrink-0 text-xs tabular-nums text-muted">{count(o)} {count(o) === 1 ? "Stimme" : "Stimmen"}</span>
          </button>
        );
      })}
    </fieldset>
  );
}
