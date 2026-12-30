"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { contentApi, messageOf } from "./api";
import { input } from "./fields";

/** Pause für alles, was die App von selbst postet, z.B. bei einem Trauerfall. Tage als YYYY-MM-DD (Berliner Zeit). */
export default function PauseCard({ until, min, suggested }: { until: string | null; min: string; suggested: string }) {
  const router = useRouter();
  const [day, setDay] = useState(suggested);
  const [busy, setBusy] = useState(false);
  async function send(to: string | null) {
    setBusy(true);
    try { await contentApi("/autopilot", "POST", { until: to }); toast.success(to ? "Pause läuft. Bis dahin postet die App nichts von selbst." : "Pause beendet"); router.refresh(); }
    catch (err) { toast.error(messageOf(err)); }
    finally { setBusy(false); }
  }
  if (until) return (
    <section aria-labelledby="pause" className="flex flex-wrap items-center gap-3 rounded-card border border-amber-500/50 bg-surface p-4">
      <div className="min-w-0 flex-1">
        <h2 id="pause" className="text-lg font-bold text-fg">Pause bis {until}</h2>
        <p className="text-sm text-muted">Ab diesem Tag postet die App wieder von selbst. Verpasstes holt sie nicht nach. Für eigene Beiträge bekommst du zum Termin eine Erinnerung.</p>
      </div>
      <Button size="lg" loading={busy} onClick={() => send(null)}>Jetzt weitermachen</Button>
    </section>
  );
  return (
    <section aria-labelledby="pause" className="space-y-3 rounded-card border border-line bg-surface p-4">
      <div>
        <h2 id="pause" className="text-lg font-bold text-fg">Pause</h2>
        <p className="text-sm text-muted">Wenn gerade nichts erscheinen soll, zum Beispiel bei einem Trauerfall. Die App postet dann gar nichts von selbst, auch keine eigenen Beiträge. Automatisch geplante Beiträge fallen weg, ihre Themen kommen später wieder dran.</p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="block space-y-1.5"><span className="text-sm font-semibold text-fg">Wieder posten ab</span>
          <input type="date" className={input} min={min} value={day} onChange={e => setDay(e.target.value)} /></label>
        <Button size="lg" variant="secondary" loading={busy} disabled={!day || day < min} onClick={() => send(day)}>Pause starten</Button>
      </div>
    </section>
  );
}
