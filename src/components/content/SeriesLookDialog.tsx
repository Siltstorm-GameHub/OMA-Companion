"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import type { SeriesId } from "@/lib/content/series";
import { baseLook, type Look, type LookKey } from "@/lib/content/styles";
import { seriesById, type ContentSettings, type ContentSlide } from "@/lib/content/types";
import { contentApi, messageOf } from "./api";
import StylePicker from "./StylePicker";

/** Design einer ganzen Serie: gilt für alle ihre Ideen, die kein eigenes haben. Mit `lookKey` „original“ stattdessen das aller Ideen zu OMA Originals. */
export default function SeriesLookDialog({ series, lookKey = series, slide, current, settings, onClose }: { series: SeriesId; lookKey?: LookKey; slide: ContentSlide; current: Look | undefined; settings: ContentSettings; onClose: () => void }) {
  const router = useRouter();
  const original = lookKey === "original", name = original ? "OMA Originals" : seriesById(series)!.name, base = baseLook(lookKey);
  const [look, setLook] = useState<Look>(current ?? base);
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try { await contentApi("/looks", "PATCH", { series: lookKey, ...look }); toast.success(`Design für „${name}“ gespeichert`); router.refresh(); onClose(); }
    catch (err) { toast.error(messageOf(err)); setBusy(false); }
  }
  // Direkt am Seitenende eingehängt, sonst liegt die App-Leiste über dem hohen Dialog
  return createPortal(
    <Modal open onClose={onClose} title={`Design für „${name}“`} size="lg">
      <div className="space-y-6">
        <p className="text-sm text-muted">{original ? "Gilt ab jetzt für alle Ideen zu OMA Originals, egal aus welcher Serie." : "Gilt ab jetzt für alle Ideen dieser Serie, die kein eigenes Design haben. Ideen zu OMA Originals haben ein gemeinsames Design."} Beiträge, die du schon angelegt hast, bleiben, wie sie sind.</p>
        <StylePicker series={series} slide={slide} value={look} onChange={setLook} settings={settings} base={base.look} />
        <div className="flex flex-wrap justify-end gap-2">
          {(look.look !== base.look || look.tone !== base.tone) && <Button size="lg" variant="ghost" className="mr-auto" disabled={busy} onClick={() => setLook(base)}>Zurück zur Vorgabe</Button>}
          <Button size="lg" variant="ghost" disabled={busy} onClick={onClose}>Abbrechen</Button>
          <Button size="lg" loading={busy} onClick={save}>Speichern</Button>
        </div>
      </div>
    </Modal>,
    document.body,
  );
}
