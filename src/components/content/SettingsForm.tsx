"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { FIELD_CLASSES } from "@/components/ui/field-styles";
import type { ContentSettings } from "@/lib/content/types";
import { contentApi, messageOf } from "./api";

/** Kontoname und Adresse, die auf jedem Bild stehen */
export default function SettingsForm({ initial }: { initial: ContentSettings }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try { setV(await contentApi<ContentSettings>("/settings", "PATCH", v)); toast.success("Gespeichert"); router.refresh(); }
    catch (err) { toast.error(messageOf(err)); }
    finally { setBusy(false); }
  }
  return (
    <details className="rounded-card border border-line bg-surface p-4">
      <summary className="cursor-pointer text-sm font-semibold text-fg">Kontoname und Adresse auf den Bildern</summary>
      <form onSubmit={save} className="mt-4 grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <label className="block space-y-1.5"><span className="text-sm font-semibold text-fg">Kontoname</span>
          <input className={`${FIELD_CLASSES} min-h-11`} value={v.handle} maxLength={31} onChange={e => setV({ ...v, handle: e.target.value })} /></label>
        <label className="block space-y-1.5"><span className="text-sm font-semibold text-fg">Adresse im Schlussbild</span>
          <input className={`${FIELD_CLASSES} min-h-11`} value={v.link} maxLength={60} onChange={e => setV({ ...v, link: e.target.value })} /></label>
        <Button type="submit" size="lg" loading={busy}>Speichern</Button>
      </form>
    </details>
  );
}
