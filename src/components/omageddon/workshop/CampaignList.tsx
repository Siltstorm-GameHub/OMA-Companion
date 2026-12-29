"use client";
// OMAgeddon-Werkstatt — alle Kampagnen als Karten, neue anlegen oder kopieren

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy, Pencil, Play, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { LIMITS, type CampaignLength } from "@/lib/omageddon/campaign";
import type { CampaignStatus } from "@/lib/omageddon/campaigns";
import { ENEMIES, type EnemyKind, type RoomId } from "@/lib/omageddon/data";
import { spriteIcon } from "../sprites";
import { testedState } from "../trial";
import { send } from "./api";
import { Ask, GO, HINT, PILL, RoomImage, Shell, StatusTag, Switch, TextField, tile, Title, Window, type Question } from "./shell";

export interface ListRow { id: string; title: string; status: CampaignStatus; version: number; changed: boolean; /** Von wem und wann zuletzt geändert */ note: string; /** Wie oft gespielt und geschafft, nur wenn sie schon veröffentlicht war */ stats: string | null; room: RoomId; boss: EnemyKind; waves: number; scenes: [number, number]; print: string }
const LENGTHS: [CampaignLength, string, string][] = [["kurz", "Kurz", "5 Wellen, ein Endgegner, bis zu 4 Szenen"], ["lang", "Lang", "10 Wellen, zwei Endgegner, bis zu 7 Szenen"]];
const base = "/games/omageddon/workshop";

type Filter = "alle" | "entwurf" | "offen";
const TESTED = { nie: "Auf diesem Gerät noch nicht probegespielt", alt: "Seit dem letzten Probelauf geändert", ja: "Probegespielt" };

export default function CampaignList({ rows }: { rows: ListRow[] }) {
  const [filter, setFilter] = useState<Filter>("alle"), [creating, setCreating] = useState(false), [asking, setAsking] = useState<Question | null>(null), [busy, setBusy] = useState(false);
  const router = useRouter();
  const count = (f: Filter) => rows.filter((r) => f === "alle" || r.status === f).length, shown = rows.filter((r) => filter === "alle" || r.status === filter);
  const make = async (body: object) => {
    setBusy(true);
    const made = await send<{ id: string }>("POST", body);
    if (made) router.push(`${base}/${made.id}`); else setBusy(false);
    return !!made;
  };
  const copy = async (r: ListRow) => { if (await make({ copy: r.id })) toast.success(`„${r.title}“ kopiert. Du bearbeitest jetzt die Kopie.`); };
  const remove = (r: ListRow) => setAsking({ title: "Entwurf löschen?", text: `„${r.title}“ wird gelöscht. Das lässt sich nicht rückgängig machen.`, yes: "Löschen", danger: true, onYes: () => void (async () => { if (await send("DELETE", { id: r.id })) { toast.success("Entwurf gelöscht."); router.refresh(); } })() });
  return (
    <Shell label="Werkstatt" room="wohnzimmer" overlay={creating ? <NewWindow busy={busy} onClose={() => setCreating(false)} onMake={(b) => void make(b)} /> : asking && <Ask q={asking} onClose={() => setAsking(null)} />}>
      <header className="grid shrink-0 grid-cols-[1fr_auto] items-center gap-2 split:grid-cols-[1fr_auto_1fr]">
        <Link href="/games/omageddon#geschichten" className={`${PILL} justify-self-start`}><ArrowLeft size={18} aria-hidden /> Zurück</Link>
        <Title className="order-last col-span-2 text-center text-[2.1rem] split:order-none split:col-span-1 lg:text-5xl short:text-2xl">Werkstatt</Title>
        <Link href={`${base}/figuren`} className={`${PILL} justify-self-end`}><Users size={17} className="text-coin" aria-hidden /> User-Figuren</Link>
      </header>
      <div className="min-h-0 grow space-y-3 overflow-y-auto px-0.5 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button type="button" className={`${GO} order-first max-sm:min-h-12 max-sm:w-full sm:order-last`} onClick={() => setCreating(true)}><Plus size={18} aria-hidden /> Neue Kampagne</button>
          {rows.length > 1 && <div className="max-sm:w-full"><Switch label="Anzeigen" value={filter} options={[["alle", `Alle ${rows.length}`], ["entwurf", `Entwürfe ${count("entwurf")}`], ["offen", `Veröffentlicht ${count("offen")}`]]} onChange={setFilter} /></div>}
        </div>
        {!shown.length && <p className="mx-auto max-w-md rounded-2xl bg-black/55 p-6 text-center text-sm font-semibold">{rows.length ? "Hier ist gerade keine Kampagne." : "Noch keine Kampagne. Leg die erste an: Gegner und Räume sind schon vorausgewählt, du kannst gleich mit der Geschichte anfangen."}</p>}
        <ul className="grid gap-3 lg:grid-cols-2 lg:gap-4 short:grid-cols-2">
          {shown.map((r) => (
            <li key={r.id} className="relative isolate flex flex-col gap-3 overflow-hidden rounded-2xl border-3 border-[#cfdaf0] p-3 lg:p-4">
              <RoomImage room={r.room} className="-z-10 brightness-[.34]" />
              <div className="flex grow gap-3 lg:gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={spriteIcon(r.boss)} alt="" className="h-18 w-16 shrink-0 object-contain drop-shadow-[0_6px_6px_#000a] lg:h-24 lg:w-22 short:h-16 short:w-14" />
                <div className="min-w-0 grow text-sm [text-shadow:0_1px_3px_#000]">
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1"><StatusTag status={r.status} changed={r.changed} /><span className="text-xs text-white/75">{r.note}</span></div>
                  <h2 className="text-lg font-extrabold leading-tight [overflow-wrap:anywhere] lg:text-xl short:text-base">{r.title}</h2>
                  <p>{r.waves} Wellen, Endgegner: {ENEMIES[r.boss].name}</p>
                  <p className="mt-1.5 flex items-center gap-2"><span aria-hidden className="flex gap-1">{Array.from({ length: r.scenes[1] }, (_, i) => <i key={i} className={`size-2 rounded-full ${i < r.scenes[0] ? "bg-coin" : "bg-white/30"}`} />)}</span>{r.scenes[0]} von {r.scenes[1]} Szenen</p>
                  <p className="mt-1 font-bold text-coin">{r.stats ?? TESTED[testedState(localStorage, r.id, r.print)]}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={`${base}/${r.id}`} aria-label={`„${r.title}“ bearbeiten`} className={GO}><Pencil size={15} aria-hidden /> Bearbeiten</Link>
                <button type="button" disabled={busy} onClick={() => void copy(r)} aria-label={`„${r.title}“ kopieren`} title="Kopieren" className={PILL}><Copy size={15} aria-hidden /> <span className="max-sm:hidden short:hidden">Kopieren</span></button>
                <Link href={`${base}/${r.id}/probe`} aria-label={`„${r.title}“ probespielen`} title="Probespielen" className={PILL}><Play size={15} aria-hidden /> <span className="max-sm:hidden short:hidden">Probespielen</span></Link>
                {r.version === 0 && <button type="button" onClick={() => remove(r)} aria-label={`„${r.title}“ löschen`} title="Löschen" className={`${PILL} ml-auto`}><Trash2 size={15} aria-hidden /></button>}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Shell>
  );
}

function NewWindow({ busy, onClose, onMake }: { busy: boolean; onClose: () => void; onMake: (b: { title: string; length: CampaignLength }) => void }) {
  const [title, setTitle] = useState(""), [length, setLength] = useState<CampaignLength>("kurz");
  return (
    <Window title="Neue Kampagne" onClose={onClose}>
      <form className="space-y-4" onSubmit={(e: FormEvent) => { e.preventDefault(); onMake({ title, length }); }}>
        <TextField label="Titel" value={title} max={LIMITS.title} minLength={3} required placeholder="Das Finale von Rocket League" data-pad-default="" onChange={(e) => setTitle(e.target.value)} />
        <LengthChoice value={length} onChange={setLength} />
        <p className={`${HINT} -mt-3!`}>Alles lässt sich später ändern. Gegner und Räume sind schon vorausgewählt.</p>
        <div className="flex flex-wrap justify-center gap-2"><button type="button" data-pad-back="" className={PILL} onClick={onClose}>Abbrechen</button><button type="submit" disabled={busy} className={GO}><Plus size={17} aria-hidden /> {busy ? "Wird angelegt …" : "Anlegen"}</button></div>
      </form>
    </Window>
  );
}

export function LengthChoice({ value, onChange }: { value: CampaignLength; onChange: (l: CampaignLength) => void }) {
  return (
    <div role="group" aria-label="Länge" className="grid gap-2.5 p-0.5 sm:grid-cols-2">
      {LENGTHS.map(([id, name, text]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} className={`${tile(value === id)} items-start! px-3 py-2 text-left! font-medium!`}><b className="text-sm font-extrabold">{name}</b><span className="text-xs leading-snug">{text}</span></button>)}
    </div>
  );
}
