"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FeedbackCard } from "@/components/funktionen/FeedbackPanel";
import { featureTitle } from "@/lib/funktionen/catalog";
import type { FeedbackDTO, FeedbackKind } from "@/lib/funktionen/feedback-shared";

export default function AdminFeedbackClient({ items, all, isAdmin }: { items: FeedbackDTO[]; all: boolean; isAdmin: boolean }) {
  const router = useRouter();
  const [kind, setKind] = useState<FeedbackKind | "all">("all");
  const shown = items.filter((f) => kind === "all" || f.kind === kind);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex w-fit flex-wrap gap-1 rounded-control bg-surface-2 p-1 text-xs">
          {([["all", "Alle"], ["problem", "Probleme"], ["wish", "Wünsche"], ["question", "Fragen"], ["praise", "Lob"]] as const).map(([k, label]) => (
            <button key={k} onClick={() => setKind(k)}
              className={`rounded px-2.5 py-1 font-semibold ${kind === k ? "bg-surface text-fg shadow-card" : "text-muted hover:text-fg"}`}>
              {label} · {k === "all" ? items.length : items.filter((f) => f.kind === k).length}
            </button>
          ))}
        </div>
        <Link href={all ? "/admin/feedback" : "/admin/feedback?alle=1"} className="ml-auto text-sm font-semibold text-primary-fg hover:underline">
          {all ? "Nur Offenes" : "Auch Erledigtes zeigen"}
        </Link>
      </div>
      {shown.length === 0 && <p className="text-sm text-muted">Nichts offen. 🎉</p>}
      {shown.map((f) => (
        <div key={f.id} className="space-y-1">
          <Link href={`/funktionen/${f.feature}#feedback-${f.id}`} className="text-xs font-semibold text-muted hover:text-fg hover:underline">{featureTitle(f.feature)}</Link>
          <FeedbackCard fb={f} isTeam isAdmin={isAdmin} onChange={() => router.refresh()} />
        </div>
      ))}
    </div>
  );
}
