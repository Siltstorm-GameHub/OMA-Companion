"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Check, Clapperboard, X } from "@/components/icons";
import { parseYouTubeId } from "@/lib/studio/clips";

export interface ReviewClip {
  id: string;
  title: string;
  game: string | null;
  videoUrl: string;
  thumbnailUrl: string | null;
  durationSec: number;
  sizeBytes: number;
  forContest: boolean;
  status: string;
  rejectReason: string | null;
  createdAt: string;
  by: string;
}

async function call(id: string, body: Record<string, unknown>) {
  const res = await fetch(`/api/admin/studio-clips/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error ?? "Fehlgeschlagen");
}

const fmtDate = (iso: string) => new Date(iso).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

function PendingCard({ clip }: { clip: ReviewClip }) {
  const router = useRouter();
  const [title, setTitle] = useState(clip.title);
  const [reason, setReason] = useState("");
  const [forContest, setForContest] = useState(clip.forContest);
  const [busy, setBusy] = useState(false);
  const ytId = parseYouTubeId(clip.videoUrl);

  async function act(body: Record<string, unknown>, ok: string) {
    setBusy(true);
    try { await call(clip.id, body); toast.success(ok); router.refresh(); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Fehlgeschlagen"); }
    finally { setBusy(false); }
  }

  return (
    <div className="glass rounded-2xl overflow-hidden flex flex-col">
      {ytId ? (
        <iframe src={`https://www.youtube-nocookie.com/embed/${ytId}?rel=0`} title={clip.title} allow="encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="aspect-video w-full bg-black" />
      ) : (
        <video src={clip.videoUrl} poster={clip.thumbnailUrl ?? undefined} controls preload="metadata" className="aspect-video w-full bg-black" />
      )}
      <div className="p-4 space-y-3 flex-1 flex flex-col">
        <div className="text-xs text-gray-400">
          von <span className="text-fg font-medium">{clip.by}</span> · {fmtDate(clip.createdAt)} · {clip.durationSec ? `${clip.durationSec} s` : "Länge unbekannt"} · {ytId ? <a href={clip.videoUrl} target="_blank" rel="noreferrer" className="text-teal-300 hover:underline">auf YouTube</a> : `${(clip.sizeBytes / 1_000_000).toFixed(1)} MB`}
          {clip.game && <> · {clip.game}</>}
        </div>
        <label className="block text-xs text-gray-400">
          Titel
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80}
            className="mt-1 w-full rounded-control border border-line-strong bg-surface-2 px-3 py-2 text-sm text-fg" />
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-300">
          <input type="checkbox" checked={forContest} disabled={busy}
            onChange={(e) => { setForContest(e.target.checked); void act({ action: "contest", forContest: e.target.checked }, e.target.checked ? "Nimmt am Clip des Monats teil" : "Nur Galerie"); }} />
          Beim Clip des Monats mitmachen
        </label>
        <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="Grund bei Ablehnung (optional, sieht das Mitglied in der App)"
          className="w-full rounded-control border border-line-strong bg-surface-2 px-3 py-2 text-sm text-fg" />
        <div className="flex gap-2 mt-auto pt-1">
          <Button size="sm" disabled={busy} onClick={() => act({ action: "approve", title }, "Freigegeben")}><Check className="w-4 h-4" /> Freigeben</Button>
          <Button size="sm" variant="danger" disabled={busy} onClick={() => act({ action: "reject", reason }, "Abgelehnt")}><X className="w-4 h-4" /> Ablehnen</Button>
        </div>
      </div>
    </div>
  );
}

export default function StudioClipsReview({ pending, recent }: { pending: ReviewClip[]; recent: ReviewClip[] }) {
  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-gray-300">Warten auf Prüfung ({pending.length})</h2>
        {pending.length === 0 ? (
          <div className="glass rounded-2xl p-8 text-center text-gray-400">
            <Clapperboard className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>Gerade nichts zu prüfen.</p>
          </div>
        ) : (
          <div className="grid gap-4 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
            {pending.map((c) => <PendingCard key={c.id} clip={c} />)}
          </div>
        )}
      </section>

      {recent.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-gray-300">Zuletzt geprüft</h2>
          <ul className="divide-y divide-line rounded-2xl border border-line">
            {recent.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <Badge tone={c.status === "approved" ? "success" : "danger"}>{c.status === "approved" ? "Freigegeben" : "Abgelehnt"}</Badge>
                <span className="text-fg truncate">{c.title}</span>
                <span className="text-gray-500 truncate">von {c.by}{c.rejectReason ? ` · ${c.rejectReason}` : ""}</span>
                {c.status === "approved" && c.forContest && <Badge tone="coin" className="ml-auto">Clip des Monats</Badge>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
