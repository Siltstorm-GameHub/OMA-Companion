"use client";
// ============================================
// OMAgeddon-Workshop — eine Kampagne bearbeiten: Grunddaten, Geschichte, Wellen, Testen
// ============================================

import { useBackGuard } from "@/lib/useBackGuard";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import { ArrowLeft, Play } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { campaignProblems, cleanCampaign, LIMITS, type Campaign } from "@/lib/omageddon/campaign";
import type { Draft, Saved } from "@/lib/omageddon/campaigns";
import { send } from "./api";
import { LengthChoice, StatusBadge } from "./CampaignList";
import { EventSelect, FactsPanel, useStoryFacts, type EventOption } from "./EventLink";
import { SceneEditor } from "./SceneEditor";
import { TestPanel } from "./TestPanel";
import { WaveEditor } from "./WaveEditor";

const TABS = [["daten", "Grunddaten"], ["geschichte", "Geschichte"], ["wellen", "Wellen"], ["testen", "Testen"]] as const;
type Tab = (typeof TABS)[number][0];
export type Change = (part: Partial<Campaign>) => void;

export default function CampaignEditor({ draft, secret, events }: { draft: Draft; /** Gespielte Events zur Auswahl */ events: EventOption[]; /** Mitglieder kennen ALLY noch nicht */ secret: boolean }) {
  const [c, setC] = useState(draft.campaign);
  const [stand, setStand] = useState<Saved>({ stamp: draft.stamp, version: draft.version, status: draft.status });
  const [changed, setChanged] = useState(draft.changed);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>("daten");
  const { confirm, ConfirmDialogElement } = useConfirm();
  const router = useRouter();
  /** Zählt Änderungen: Wer während des Speicherns weiterschreibt, hat danach noch etwas Ungespeichertes */
  const edits = useRef(0);
  const change = useCallback<Change>((part) => { edits.current++; setC((old) => ({ ...old, ...part })); setDirty(true); }, []);
  const facts = useStoryFacts(c.eventId);
  const problems = useMemo(() => campaignProblems(cleanCampaign(c), secret), [c, secret]);

  useBackGuard(dirty, () => "Nochmal zurück verwirft deine Änderungen.");
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = async (publish: boolean): Promise<boolean> => {
    const at = edits.current;
    setBusy(true);
    const r = await send<Saved>("PATCH", { action: publish ? "publish" : "save", id: draft.id, stamp: stand.stamp, campaign: c });
    setBusy(false);
    if (!r) return false;
    setStand(r);
    if (edits.current === at) setDirty(false);
    setChanged(!publish || edits.current !== at);
    return true;
  };
  const publish = async () => {
    const again = stand.status === "offen";
    if (!(await confirm({ title: again ? "Änderungen veröffentlichen?" : "Kampagne veröffentlichen?", description: again ? "Mitglieder spielen ab dem nächsten Lauf die neue Fassung. Angefangene Läufe zählen noch." : `„${c.title}“ steht dann für alle Mitglieder bei OMAgeddon unter „Geschichten“.` }))) return;
    if (await save(true)) toast.success("Veröffentlicht.");
  };
  const withdraw = async () => {
    if (!(await confirm({ title: "Kampagne zurückziehen?", description: "Mitglieder sehen sie dann nicht mehr. Bestwerte bleiben erhalten, und du kannst sie jederzeit wieder veröffentlichen.", variant: "danger" }))) return;
    // Erst sichern: Danach lädt der Editor den neuen Stand
    if (dirty && !(await save(false))) return;
    if (await send("PATCH", { action: "withdraw", id: draft.id })) { toast.success("Zurückgezogen."); router.refresh(); }
  };
  const back = async (e: React.MouseEvent) => {
    if (!dirty) return;
    e.preventDefault();
    if (await confirm({ title: "Ohne Speichern verlassen?", description: "Deine letzten Änderungen gehen verloren.", variant: "danger" })) router.push("/games/omageddon/workshop");
  };
  const tryOut = async (from: number, danger: number) => {
    if (dirty && !(await save(false))) return;
    router.push(`/games/omageddon/workshop/${draft.id}/probe?ab=${from}&stufe=${danger}`);
  };

  return (
    <div className="space-y-4">
      <header className="space-y-3">
        <Link href="/games/omageddon/workshop" onClick={(e) => void back(e)} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted hover:text-fg"><ArrowLeft className="size-4" /> Alle Kampagnen</Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="min-w-0 text-2xl font-extrabold tracking-tight text-fg [overflow-wrap:anywhere]">{c.title || "Ohne Titel"}</h1>
          <StatusBadge status={stand.status} />
        </div>
      </header>
      <div role="tablist" aria-label="Bereiche der Kampagne" className="flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map(([id, name]) => (
          <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls="workshop-bereich" onClick={() => setTab(id)}
            className={`min-h-11 shrink-0 border-b-2 px-3 text-sm font-semibold transition-colors ${tab === id ? "border-primary text-fg" : "border-transparent text-muted hover:text-fg"}`}>{name}</button>
        ))}
      </div>
      <div role="tabpanel" id="workshop-bereich" aria-labelledby={`tab-${tab}`}>
        {tab === "daten" && (
          <div className="space-y-4 rounded-card border border-line bg-surface p-4 sm:p-5">
            <Input label="Titel" value={c.title} onChange={(e) => change({ title: e.target.value })} maxLength={LIMITS.title} />
            <Textarea label="Beschreibung" hint="Ein, zwei Sätze: Worum geht es? Steht auf der Karte und vor dem Start." value={c.story} onChange={(e) => change({ story: e.target.value })} maxLength={LIMITS.story} rows={3} />
            <EventSelect value={c.eventId} events={events} onChange={(eventId) => change({ eventId })} />
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold text-fg">Länge</legend>
              <LengthChoice value={c.length} onChange={(length) => change({ length })} />
              <p className="mt-1.5 text-xs text-subtle">Stellst du auf „Kurz“, bleiben die späteren Wellen und Szenen gespeichert.</p>
            </fieldset>
            <Input label="Name des Gegenspielers" hint="Unter diesem Namen stehen die Ansagen vor den Wellen. Das Bild und der Name des Endgegners ändern sich dadurch nicht." value={c.villain} onChange={(e) => change({ villain: e.target.value })} maxLength={LIMITS.villain} />
            <Textarea label="Text nach dem Sieg" hint="Steht auf dem Endbildschirm und schließt die Geschichte ab." value={c.won} onChange={(e) => change({ won: e.target.value })} maxLength={LIMITS.won} rows={2} />
            <label className="flex min-h-11 items-start gap-2.5 text-sm text-fg">
              <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" checked={c.founders} onChange={(e) => change({ founders: e.target.checked })} />
              <span>Die Gründer sind in den Räumen zu sehen<span className="block text-xs text-subtle">Erle, Kleinholz und Siltstorm sitzen und stehen in Reisebus, Raststätte, Kurpark und Verkaufssaal dabei.</span></span>
            </label>
          </div>
        )}
        {tab === "geschichte" && <div className="space-y-4">{c.eventId && <FactsPanel facts={facts} />}<SceneEditor c={c} change={change} /></div>}
        {tab === "wellen" && <WaveEditor c={c} change={change} />}
        {tab === "testen" && <TestPanel c={c} busy={busy} onTry={(from, danger) => void tryOut(from, danger)} />}
      </div>
      {problems.length > 0 && (
        <section className="rounded-card border border-line bg-surface-2 p-4 text-sm">
          <h2 className="font-semibold text-fg">Vor dem Veröffentlichen fehlt noch</h2>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        </section>
      )}
      <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 flex flex-wrap items-center gap-2 rounded-card border border-line bg-sidebar p-2.5 shadow-pop lg:bottom-4">
        <Button variant="secondary" disabled={busy || !dirty} onClick={async () => { if (await save(false)) toast.success("Entwurf gespeichert."); }}>Speichern</Button>
        <Button variant="secondary" disabled={busy} icon={<Play className="size-4" />} onClick={() => void tryOut(1, 1)}>Probespielen</Button>
        <Button disabled={busy || problems.length > 0 || (stand.status === "offen" && !dirty && !changed)} onClick={() => void publish()}>{stand.status === "offen" ? "Änderungen veröffentlichen" : "Veröffentlichen"}</Button>
        {stand.status === "offen" && <Button variant="ghost" disabled={busy} onClick={() => void withdraw()}>Zurückziehen</Button>}
        <p className="text-xs text-muted" aria-live="polite">{dirty ? "Nicht gespeichert" : stand.status !== "offen" ? "Gespeichert, nur für Admins sichtbar" : changed ? "Gespeichert, aber noch nicht veröffentlicht" : `Fassung ${stand.version} ist veröffentlicht`}</p>
      </div>
      {ConfirmDialogElement}
    </div>
  );
}
