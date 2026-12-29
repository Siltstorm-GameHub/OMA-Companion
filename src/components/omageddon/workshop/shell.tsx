"use client";
// ============================================
// OMAgeddon-Werkstatt — gemeinsamer Rahmen und Bausteine: ganzer Bildschirm wie im Spiel, cremefarbene Kacheln und Felder
// ============================================

import { useEffect, useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import type { CampaignStatus } from "@/lib/omageddon/campaigns";
import { ARENA_H, ARENA_W, type RoomId } from "@/lib/omageddon/data";
import { groundSvg } from "../rooms";
import { RoomFloor } from "../Stage";
import { TITLE } from "../StageFrame";
import { SubView } from "../ui";

export const PILL = "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/30 bg-black/55 px-4 text-sm font-bold transition hover:border-primary active:translate-y-px disabled:opacity-40 disabled:hover:border-white/30 short:min-h-9 short:px-3 short:text-xs";
export const GO = `${PILL} border-transparent! bg-primary! text-primary-ink shadow-[0_4px_0_#0b6b5f] hover:bg-primary-hover!`;
export const GOLD = `${PILL} border-transparent! bg-coin! text-[#2a1a00] shadow-[0_4px_0_#94690a] hover:brightness-110`;
export const BOX = "rounded-2xl bg-black/55 p-3 lg:p-4 short:p-2.5";
export const FIELD = "block w-full rounded-xl bg-[#fff8ea] px-3 py-2 text-base font-semibold leading-snug text-[#2a1a1f] shadow-[0_3px_0_#0004] outline-none placeholder:font-medium placeholder:text-[#7a6a62] focus:ring-3 focus:ring-primary lg:text-[0.95rem]";
const LABEL = "mb-1.5 flex items-baseline justify-between gap-2 text-xs font-bold text-white/90";
export const HEAD = "text-xl font-extrabold leading-tight short:text-lg";
export const HINT = "mt-1 text-xs leading-snug text-white/75";
/** Kachel zum Auswählen */
export const tile = (on: boolean): string => `relative flex flex-col items-center justify-center rounded-xl text-center text-[0.7rem] font-bold leading-tight text-[#2a1a1f] transition outline-none focus-visible:ring-3 focus-visible:ring-white ${on ? "bg-[#fff8ea] shadow-[0_0_16px_#2dd4bf66] ring-3 ring-primary" : "bg-[#eadfce] hover:bg-[#fff8ea]"}`;

const floors = new Map<RoomId, string>();
/** Boden eines Raums als Bild, füllt den Rahmen */
export function RoomImage({ room, className = "" }: { room: RoomId; className?: string }) {
  if (!floors.has(room)) floors.set(room, `data:image/svg+xml,${encodeURIComponent(groundSvg(room, ARENA_W, ARENA_H))}`);
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={floors.get(room)} alt="" draggable={false} className={`absolute inset-0 size-full object-cover ${className}`} />;
}

/** Bühne mit Raum im Hintergrund, oben und unten abgedunkelt */
export function Stage({ room, label, className = "", children }: { room: RoomId; label: string; className?: string; children: ReactNode }) {
  return (
    <section aria-label={label} className={`relative isolate overflow-hidden rounded-2xl border-3 border-[#cfdaf0] bg-[#0a0a10] ${className}`}>
      <RoomImage room={room} className="-z-10" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(#0a0a1099,#0a0a1000_35%,#0a0a10d9)]" />
      {children}
    </section>
  );
}

/** `overlay`: Fenster darüber, solange es offen ist, ist der Rest nicht bedienbar */
export function Shell({ label, room, overlay, children }: { label: string; room: RoomId; overlay?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = before; };
  }, []);
  return createPortal(
    <div className="omageddon fixed inset-0 z-[9999] overflow-hidden bg-[#1c0f18] font-sans text-fg">
      <div aria-hidden className="absolute inset-0 overflow-hidden">
        <RoomFloor room={room} className="top-[30%] w-[1300px] split:top-[42%] split:w-[max(1500px,138vw)] short:w-[max(1000px,130vw)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_26%,#ffb45a40,#0000_46%),radial-gradient(ellipse_at_50%_30%,#1c0f1899_10%,#1c0f18f2_74%)]" />
      </div>
      <div role="dialog" aria-modal="true" aria-label={label} inert={!!overlay} className="relative mx-auto flex h-full max-w-[100rem] flex-col gap-3 short:gap-2"
        style={{ padding: "max(0.75rem, env(safe-area-inset-top)) max(0.75rem, env(safe-area-inset-right)) max(0.75rem, env(safe-area-inset-bottom)) max(0.75rem, env(safe-area-inset-left))" }}>
        {children}
      </div>
      {overlay}
    </div>, document.body);
}

export const Title = ({ children, className = "" }: { children: ReactNode; className?: string }) => <h1 className={`${TITLE} leading-none ${className}`}>{children}</h1>;

/** Fenster über allem. Esc und ein Klick daneben schließen es */
export function Window({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <SubView>
      <div className="absolute inset-0 z-10 overflow-y-auto bg-black/65 p-3" onClick={(e) => { if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.outside) onClose(); }}>
        <div data-outside="1" className="flex min-h-full items-center justify-center">
          <div role="dialog" aria-modal="true" aria-label={title} className={`w-full rounded-3xl border-3 border-coin bg-[#1f1420] p-4 shadow-[0_0_50px_#fbbf2440] sm:p-6 ${wide ? "max-w-2xl" : "max-w-md"}`}>
            <h2 className={`mb-3 text-center text-2xl sm:text-3xl ${TITLE}`}>{title}</h2>
            {children}
          </div>
        </div>
      </div>
    </SubView>
  );
}
export interface Question { title: string; text: string; yes: string; danger?: boolean; onYes: () => void }
/** Kurze Rückfrage */
export function Ask({ q, onClose }: { q: Question; onClose: () => void }) {
  return (
    <Window title={q.title} onClose={onClose}>
      <p className="text-center text-sm">{q.text}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <button type="button" data-pad-back="" data-pad-default="" className={PILL} onClick={onClose}>Abbrechen</button>
        <button type="button" className={q.danger ? `${PILL} border-transparent! bg-[#c0392f]! text-white shadow-[0_4px_0_#6d1b15] hover:brightness-110` : GO} onClick={() => { onClose(); q.onYes(); }}>{q.yes}</button>
      </div>
    </Window>
  );
}

interface FieldBase { label: string; hint?: string; /** Sprungziel für „Hier fehlt noch etwas“ */ field?: string; value: string; max: number }
export function TextField({ label, hint, field, value, max, className = "", ...rest }: FieldBase & Omit<InputHTMLAttributes<HTMLInputElement>, "value">) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className={LABEL}><span>{label}</span><span aria-hidden className="font-medium tabular-nums text-white/60">{value.length} von {max}</span></label>
      <input id={id} data-field={field} value={value} maxLength={max} aria-describedby={hint ? `${id}h` : undefined} className={FIELD} {...rest} />
      {hint && <p id={`${id}h`} className={HINT}>{hint}</p>}
    </div>
  );
}
export function TextArea({ label, hint, field, value, max, rows = 2, className = "", ...rest }: FieldBase & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value">) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className={LABEL}><span>{label}</span><span aria-hidden className="font-medium tabular-nums text-white/60">{value.length} von {max}</span></label>
      <textarea id={id} data-field={field} value={value} maxLength={max} rows={rows} aria-describedby={hint ? `${id}h` : undefined} className={`${FIELD} resize-none field-sizing-content`} {...rest} />
      {hint && <p id={`${id}h`} className={HINT}>{hint}</p>}
    </div>
  );
}
export function Group({ label, note, children, className = "" }: { label: string; note?: string; children: ReactNode; className?: string }) {
  return <fieldset className={`min-w-0 ${className}`}><legend className={`${LABEL} w-full`}><span>{label}</span>{note && <span className="font-medium text-white/70">{note}</span>}</legend>{children}</fieldset>;
}
/** Wenige Möglichkeiten nebeneinander */
export function Switch<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-full bg-black/55 p-0.5">
      {options.map(([id, name]) => <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)} className={`min-h-10 grow whitespace-nowrap rounded-full px-2.5 text-sm font-bold transition short:min-h-9 short:text-xs ${id === value ? "bg-primary text-primary-ink" : "text-white/75 hover:text-white"}`}>{name}</button>)}
    </div>
  );
}

export function StatusTag({ status, changed }: { status: CampaignStatus; changed: boolean }) {
  const [text, look] = status === "zurueckgezogen" ? ["Zurückgezogen", "bg-black/70 text-white/80"] : status === "entwurf" ? ["Entwurf", "bg-white/25 text-white"] : changed ? ["Änderungen offen", "bg-coin text-[#2a1a00]"] : ["Veröffentlicht", "bg-primary text-primary-ink"];
  return <span className={`inline-block shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-extrabold ${look}`}>{text}</span>;
}
