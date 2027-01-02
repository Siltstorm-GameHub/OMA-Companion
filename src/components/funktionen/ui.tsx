// Gemeinsame Bausteine für /funktionen: Icons aus dem Katalog, Art-Chips fürs Änderungsprotokoll, Besuchs-Merker.
import {
  Award, Bell, BookOpen, Briefcase, CalendarDays, CalendarPlus, CheckSquare, Clapperboard, Coins, Crown, Download,
  Gamepad2, Gem, Gift, Handshake, Heart, History, Home, ImagePlus, Lightbulb, Megaphone, MessageSquare, Monitor, Music,
  Puzzle, Radio, Repeat, Server, ShoppingBag, Sparkles, Star, Swords, Target, Trophy, Tv2, User, Users, Vote, Wand2,
  Wrench, Info, ChevronDown,
} from "@/components/icons";
import type { FeatureIcon as FeatureIconName } from "@/lib/funktionen/catalog";
import type { ReactNode } from "react";
import type { ChangelogKind } from "@/lib/funktionen/changelog";

const ICONS: Record<FeatureIconName, typeof Award> = {
  Award, Bell, BookOpen, Briefcase, CalendarDays, CalendarPlus, CheckSquare, Clapperboard, Coins, Crown, Download,
  Gamepad2, Gem, Gift, Handshake, Heart, History, Home, ImagePlus, Lightbulb, Megaphone, MessageSquare, Monitor, Music,
  Puzzle, Radio, Repeat, Server, ShoppingBag, Sparkles, Star, Swords, Target, Trophy, Tv2, User, Users, Vote, Wand2,
};

export function FeatureIcon({ name, className }: { name: FeatureIconName; className?: string }) {
  const Icon = ICONS[name] ?? Sparkles;
  return <Icon className={className} />;
}

export const CHANGE_KIND_STYLE: Record<ChangelogKind, { label: string; chip: string; dot: string; icon: typeof Award }> = {
  neu: { label: "Neu", chip: "bg-primary-soft text-primary-fg", dot: "bg-primary", icon: Sparkles },
  update: { label: "Update", chip: "bg-success-soft text-success", dot: "bg-success", icon: Info },
  fix: { label: "Bugfix", chip: "bg-warning-soft text-warning", dot: "bg-warning", icon: Wrench },
};

export function ChangeKindChip({ kind }: { kind: ChangelogKind }) {
  const s = CHANGE_KIND_STYLE[kind];
  const Icon = s.icon;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${s.chip}`}>
      <Icon className="size-3" /> {s.label}
    </span>
  );
}

export function NewBadge() {
  return <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-ink">Neu</span>;
}

/** "1. Dezember 2026" */
export function formatDay(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Berlin" });
}

export function formatMonth(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("de-DE", { month: "long", year: "numeric", timeZone: "Europe/Berlin" });
}

/** Aufklappbare Zeile (natives details — geht auch ohne JavaScript) */
export function FoldRow({ title, aside, children, className = "" }: { title: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <details className={`group/fold ${className}`}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-2.5 hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1 text-sm font-semibold text-fg">{title}</span>
        {aside && <span className="shrink-0 text-xs text-subtle">{aside}</span>}
        <ChevronDown className="size-4 shrink-0 text-subtle transition-transform group-open/fold:rotate-180" />
      </summary>
      {children}
    </details>
  );
}
