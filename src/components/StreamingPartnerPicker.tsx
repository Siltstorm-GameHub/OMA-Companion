"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Tv2 } from "@/components/icons";

type Partner = { id: string; name: string; twitchLogin: string; logoUrl: string };

/**
 * Streaming-Partner eines Events auswählen (aufklappbar). Nur für Mods — die Partner-Route
 * (/api/admin/events/[id]/partners) bzw. das Anlegen nimmt sie nur von Mods an.
 */
export default function StreamingPartnerPicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const [partners, setPartners] = useState<Partner[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/partners")
      .then(r => (r.ok ? r.json() as Promise<Partner[]> : []))
      .catch(() => [] as Partner[])
      .then(rows => { if (!cancelled) setPartners(rows); });
    return () => { cancelled = true; };
  }, []);

  const selected = (partners ?? []).filter(p => value.includes(p.id));
  return (
    <div className="rounded-control border border-line bg-surface-2">
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
        className="flex w-full items-center gap-2 px-3 py-2 text-left">
        <Tv2 className="w-4 h-4 text-[#9146ff]" />
        <span className="text-sm text-fg/90">Streaming-Partner (optional)</span>
        <span className="ml-auto truncate text-xs text-subtle">
          {value.length === 0 ? "keine" : selected.length > 0 ? selected.map(p => p.name).join(", ") : `${value.length} ausgewählt`}
        </span>
      </button>
      {open && (
        <div className="border-t border-line px-3 py-2 space-y-1.5">
          {partners === null ? (
            <p className="text-xs text-subtle">Lädt…</p>
          ) : partners.length === 0 ? (
            <p className="text-xs text-subtle">Keine Partner eingetragen. Im Admin-Bereich unter Twitch &amp; Clips → Partner anlegen.</p>
          ) : partners.map(p => (
            <label key={p.id} className="flex items-center gap-2.5 cursor-pointer group">
              <input type="checkbox" checked={value.includes(p.id)}
                onChange={e => onChange(e.target.checked ? [...value, p.id] : value.filter(id => id !== p.id))}
                className="rounded accent-primary" />
              <Image src={p.logoUrl} alt={p.name} width={20} height={20} className="rounded-full" />
              <span className="text-sm text-fg/90 group-hover:text-fg transition-colors">{p.name}</span>
              <span className="text-xs text-subtle">twitch.tv/{p.twitchLogin}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
