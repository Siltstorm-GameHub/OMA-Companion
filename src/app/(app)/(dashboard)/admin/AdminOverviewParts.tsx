import Link from "next/link";
import type { ReactNode } from "react";
import { Clapperboard, ChevronRight, Flag, Flame, Gamepad2, Server } from "@/components/icons";
import { formatBerlinDate } from "@/lib/time";
import { sinceLabel, NOTABLE_LABELS, type NotableTx, type PulseValue } from "@/lib/admin-overview";
import type { InboxItem, InboxTone } from "@/lib/admin-inbox";
import AdminInboxRow from "./AdminInboxRow";

/* Bausteine der Admin-Übersicht (admin/page.tsx) — ohne eigene Datenabfragen, damit sie sich
 * auch mit Beispieldaten ansehen lassen. */

const ICONS = { Clapperboard, Flag, Flame, Gamepad2, Server } as const;
const TONES: Record<InboxTone, string> = {
  teal: "text-primary-fg bg-primary/10 border-primary/20",
  red: "text-red-300 bg-red-500/10 border-red-500/20",
  violet: "text-primary-fg bg-primary-soft border-primary/40",
};
const fmt = (n: number) => n.toLocaleString("de-DE");

export function Panel({ title, right, children, className = "" }: { title: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`glass rounded-2xl p-4 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-white">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

export function InboxList({ items, now }: { items: InboxItem[]; now: Date }) {
  return (
    <ul className="mt-1 divide-y divide-line">
      {items.map((t) => {
        const I = ICONS[t.icon as keyof typeof ICONS] ?? Flag;
        return (
          <AdminInboxRow key={t.key} href={t.href} title={t.title} hint={t.hint} action={t.action}
            since={t.since ? sinceLabel(t.since, now) : null}
            icon={<span className={`w-8 h-8 rounded-lg border flex items-center justify-center ${TONES[t.tone]}`}><I className="w-4 h-4" /></span>} />
        );
      })}
    </ul>
  );
}

function PulseTile({ label, p, hint }: { label: string; p: PulseValue; hint?: string }) {
  const tone = p.delta > 0 ? "text-emerald-300" : p.delta < 0 ? "text-red-300" : "text-gray-500";
  return (
    <div className="rounded-xl bg-surface-2 p-3" title={hint}>
      <p className="text-xs text-gray-500">{label}</p>
      <p className="mt-0.5 flex items-baseline gap-1.5">
        <span className="text-lg font-bold text-white tabular-nums">{fmt(p.value)}</span>
        <span className={`text-xs font-semibold tabular-nums ${tone}`}>{p.delta > 0 ? "+" : p.delta < 0 ? "−" : "±"}{fmt(Math.abs(p.delta))}</span>
      </p>
    </div>
  );
}

export function PulseGrid({ pulse }: { pulse: { activeMembers: PulseValue; newMembers: PulseValue; participations: PulseValue; coinsAwarded: PulseValue } }) {
  return (
    <div className="mt-2 grid grid-cols-2 gap-2">
      <PulseTile label="Aktive Mitglieder" p={pulse.activeMembers} hint="Mindestens einmal in der App aktiv" />
      <PulseTile label="Neue Mitglieder" p={pulse.newMembers} />
      <PulseTile label="Event-Anmeldungen" p={pulse.participations} hint="Neue Anmeldungen als Spieler" />
      <PulseTile label="Münzen vergeben" p={pulse.coinsAwarded} hint="Ohne Shop-Käufe und Rang-Punkte" />
    </div>
  );
}

export function NotableList({ items }: { items: NotableTx[] }) {
  if (items.length === 0) return <p className="mt-2 text-sm text-gray-500">Keine Korrekturen, manuellen Buchungen oder großen Beträge.</p>;
  return (
    <ul className="mt-1 divide-y divide-line">
      {items.map((t) => (
        <li key={t.id} className="flex items-center gap-3 py-2">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm text-gray-200">
              <Link href={`/profile/${t.userId}`} className="font-medium text-white hover:text-teal-200">{t.userName}</Link> · {t.label}
            </span>
            <span className="block text-xs text-gray-500">{NOTABLE_LABELS[t.kind]} · {formatBerlinDate(t.createdAt, { weekday: "short", day: "numeric", month: "numeric" })}</span>
          </span>
          <span className={`shrink-0 text-sm font-semibold tabular-nums ${t.rank ? "text-primary-fg" : t.amount < 0 ? "text-red-300" : "text-amber-300"}`}>
            {t.amount > 0 ? "+" : "−"}{fmt(Math.abs(t.amount))}{t.rank && " Rang"}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function RunningList({ items, now }: { items: { key: string; title: string; endsAt: Date; href: string | null }[]; now: Date }) {
  if (items.length === 0) return <p className="mt-2 text-sm text-gray-500">Keine Abstimmung und keine Umfrage aktiv.</p>;
  const left = (d: Date) => {
    const min = Math.floor((d.getTime() - now.getTime()) / 60000);
    if (min <= 0) return "endet gleich";
    const h = Math.floor(min / 60);
    const days = Math.floor(h / 24);
    return days > 0 ? `noch ${days} ${days === 1 ? "Tag" : "Tage"}` : h > 0 ? `noch ${h} Std` : `noch ${min} Min`;
  };
  return (
    <ul className="mt-1 divide-y divide-line">
      {items.map((r) => (
        <li key={r.key}>
          {r.href ? (
            <Link href={r.href} className="group flex items-center gap-3 py-2 text-sm">
              <span className="flex-1 truncate text-gray-200 group-hover:text-white">{r.title}</span>
              <span className="shrink-0 text-xs text-gray-500">{left(r.endsAt)}</span>
              <ChevronRight className="w-3.5 h-3.5 text-gray-600 group-hover:text-gray-300" />
            </Link>
          ) : (
            <div className="flex items-center gap-3 py-2 text-sm">
              <span className="flex-1 truncate text-gray-200">{r.title}</span>
              <span className="shrink-0 text-xs text-gray-500">{left(r.endsAt)}</span>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
