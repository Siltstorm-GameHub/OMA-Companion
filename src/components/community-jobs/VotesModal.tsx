"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "@/components/icons";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { formatBerlinDate } from "@/lib/time";

/** Zeigt, wer einen eigenen Beitrag bewertet hat (Daumen) bzw. welche Sterne und Texte ein Coach bekommen hat. */

interface VoteEntry {
  id: string;
  createdAt: string;
  /** Vom Team gestrichen (aus der Zeit der Einsprüche) — zählt nicht mit */
  struck: boolean;
  voter: { id: string; username: string | null; name: string | null };
  reason?: string; // nur bei Coach/Idee (privater Bewertungstext)
  stars?: number;
}

export default function VotesModal({ open, onClose, fetchUrl, listKey, voterField = "voter" }: {
  open: boolean; onClose: () => void; fetchUrl: string;
  /** Schlüssel des Arrays in der Antwort, z.B. "votes" oder "ratings". */
  listKey: string;
  /** Feldname des Bewerters in der Antwort. */
  voterField?: "voter" | "rater";
}) {
  return (
    <Modal open={open} onClose={onClose} title="Bewertungen" size="md">
      {open && <VoteList fetchUrl={fetchUrl} listKey={listKey} voterField={voterField} />}
    </Modal>
  );
}

function VoteList({ fetchUrl, listKey, voterField }: { fetchUrl: string; listKey: string; voterField: "voter" | "rater" }) {
  const [votes, setVotes] = useState<VoteEntry[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(fetchUrl)
      .then(async res => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error ?? "Bewertungen konnten nicht geladen werden");
        if (cancelled) return;
        setVotes(((data[listKey] as Record<string, unknown>[]) ?? []).map(v => ({
          id: v.id as string, createdAt: v.createdAt as string, struck: v.disputeResolution === "OVERTURNED",
          voter: v[voterField] as VoteEntry["voter"], reason: v.reason as string | undefined, stars: v.stars as number | undefined,
        })));
      })
      .catch(err => { if (!cancelled) { setVotes([]); toast.error(err.message); } });
    return () => { cancelled = true; };
  }, [fetchUrl, listKey, voterField]);

  if (votes === null) return <div className="flex justify-center py-6"><Loader2 className="size-5 text-primary animate-spin" /></div>;
  if (votes.length === 0) return <p className="text-sm text-subtle">Noch keine Bewertungen.</p>;
  return (
    <ul className="space-y-2">
      {votes.map(v => (
        <li key={v.id} className="space-y-1.5 rounded-control bg-surface-2 p-3">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="text-fg">{v.voter.username ?? v.voter.name}{v.stars != null && <span className="text-coin"> · {v.stars}★</span>}</span>
            <span className="text-xs text-subtle">{formatBerlinDate(v.createdAt)}</span>
          </div>
          {v.reason && <p className="text-xs text-muted">{v.reason}</p>}
          {v.struck && <Badge tone="danger">Vom Team gestrichen</Badge>}
        </li>
      ))}
    </ul>
  );
}
