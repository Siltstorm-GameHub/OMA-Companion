"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, Card, Input } from "@/components/ui";
import { Check, Monitor, ShieldCheck, Trash2 } from "@/components/icons";
import { formatBerlinDateTime } from "@/lib/time";

type Device = { id: string; name: string; createdAt: string; lastUsedAt: string | null };

/** Code bestätigen (mit Vorschau des Gerätenamens) und verbundene Geräte trennen. */
export default function StudioConnect({ initialCode, initialPreview, devices }: { initialCode: string; initialPreview: string | null; devices: Device[] }) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  // Mit Code aus der App hat die Seite das Gerät schon auf dem Server nachgeschlagen
  const [preview, setPreview] = useState<{ deviceName: string } | null>(initialPreview ? { deviceName: initialPreview } : null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  async function call(body: Record<string, unknown>) {
    const res = await fetch("/api/studio/pair/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, ...body }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Das hat nicht geklappt");
    return data;
  }

  async function check() {
    setBusy(true); setError(null); setPreview(null);
    try { setPreview(await call({ preview: true })); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }

  async function decide(approve: boolean) {
    setBusy(true); setError(null);
    try {
      await call({ approve });
      if (approve) { setDone(preview?.deviceName ?? "OMA Hub Studio"); router.refresh(); }
      else toast("Kopplung abgelehnt");
      setPreview(null); setCode("");
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }

  async function unlink(d: Device) {
    if (!confirm(`„${d.name}“ trennen? Die App ist danach nicht mehr mit deinem Konto verbunden.`)) return;
    const res = await fetch(`/api/studio/devices/${encodeURIComponent(d.id)}`, { method: "DELETE" });
    if (res.ok) { toast.success("Gerät getrennt"); router.refresh(); } else toast.error("Trennen fehlgeschlagen");
  }

  return (
    <div className="space-y-6">
      <Card className="space-y-4">
        <h2 className="text-lg font-bold text-fg">Code aus der App eingeben</h2>
        {done ? (
          <div className="flex items-start gap-3 rounded-control border border-primary/30 bg-primary-soft p-4">
            <Check className="mt-0.5 size-5 shrink-0 text-primary" />
            <div>
              <p className="font-semibold text-fg">„{done}“ ist jetzt verbunden.</p>
              <p className="text-sm text-muted">Die App meldet sich in wenigen Sekunden von selbst — du kannst diese Seite schließen.</p>
            </div>
          </div>
        ) : (
          <>
            <p className="text-sm text-muted">
              In OMA Hub Studio unter <strong>Einstellungen → Community → Mit oma-app.de verbinden</strong> erscheint ein Code.
            </p>
            <form
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
              onSubmit={(e) => { e.preventDefault(); check(); }}
            >
              <div className="flex-1">
                <Input
                  label="Code"
                  value={code}
                  onChange={(e) => { setCode(e.target.value.toUpperCase()); setPreview(null); }}
                  placeholder="ABCD-EFGH"
                  autoComplete="off"
                  maxLength={12}
                  className="font-mono tracking-widest"
                />
              </div>
              <Button type="submit" variant="secondary" loading={busy && !preview} disabled={!code.trim()}>Prüfen</Button>
            </form>
            {error && <p className="text-sm text-danger">{error}</p>}
            {preview && (
              <div className="space-y-3 rounded-control border border-line-strong bg-surface-2 p-4">
                <div className="flex items-center gap-3">
                  <Monitor className="size-5 text-primary" />
                  <p className="text-fg"><strong>{preview.deviceName}</strong> möchte sich mit deinem Konto verbinden.</p>
                </div>
                <p className="flex items-start gap-2 text-xs text-subtle">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0" />
                  Nur bestätigen, wenn du diesen Code gerade selbst in deiner App siehst. Die App kann damit deine Events sehen und Ergebnisse für dich melden — sonst nichts.
                </p>
                <div className="flex gap-2">
                  <Button onClick={() => decide(true)} loading={busy}>Verbinden</Button>
                  <Button variant="ghost" onClick={() => decide(false)} disabled={busy}>Ablehnen</Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-bold text-fg">Verbundene Geräte</h2>
        {devices.length === 0 ? (
          <p className="text-sm text-muted">Noch keine App verbunden.</p>
        ) : (
          <ul className="divide-y divide-line">
            {devices.map((d) => (
              <li key={d.id} className="flex items-center gap-3 py-3">
                <Monitor className="size-5 shrink-0 text-subtle" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-fg">{d.name}</p>
                  <p className="text-xs text-subtle">
                    Verbunden {formatBerlinDateTime(d.createdAt)}
                    {d.lastUsedAt ? ` · zuletzt aktiv ${formatBerlinDateTime(d.lastUsedAt)}` : ""}
                  </p>
                </div>
                <Button variant="ghost" size="sm" icon={<Trash2 className="size-4" />} onClick={() => unlink(d)}>Trennen</Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
