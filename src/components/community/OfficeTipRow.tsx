"use client";
import Link from "next/link";
import { FileText, GraduationCap, History, ImagePlus, Megaphone, X } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { buttonClasses } from "@/components/ui/button-styles";
import type { OfficeTip, OfficeTipCompose, OfficeTipIcon } from "@/lib/office-tips";

const ICONS: Record<OfficeTipIcon, typeof FileText> = {
  draft: FileText, photo: ImagePlus, promo: Megaphone, recap: History, help: GraduationCap,
};

/** Ein Vorschlag aus dem Büro. `compact` = schmale Spalte neben dem Feed: Knopf unter dem Text. */
export default function OfficeTipRow({ tip, compact = false, onCompose, onDismiss }: {
  tip: OfficeTip; compact?: boolean; onCompose: (req: OfficeTipCompose) => void; onDismiss: (key: string) => void;
}) {
  const Icon = ICONS[tip.icon];
  const { label, href, compose } = tip.action;
  return (
    <li className="flex items-start gap-3 rounded-control border border-line bg-surface-2 p-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary-soft text-primary-fg"><Icon className="size-4" aria-hidden /></span>
      <div className={`flex min-w-0 flex-1 flex-col gap-2 ${compact ? "" : "sm:flex-row sm:items-center"}`}>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 break-words text-sm font-semibold text-fg">{tip.title}</p>
          <p className="mt-0.5 text-xs text-muted">
            {tip.when && <span className={tip.urgent ? "font-semibold text-warning" : ""}>{tip.when} · </span>}{tip.reason}
          </p>
        </div>
        {href
          ? <Link href={href} className={buttonClasses("secondary", "sm", "shrink-0 self-start sm:self-auto")}>{label}</Link>
          : compose && <Button size="sm" variant="secondary" className="shrink-0 self-start sm:self-auto" onClick={() => onCompose(compose)}>{label}</Button>}
      </div>
      <button type="button" onClick={() => onDismiss(tip.key)} aria-label={`Vorschlag „${tip.title}“ ausblenden`} title="Ausblenden"
        className={`-mr-1.5 -mt-1.5 grid size-9 shrink-0 ${compact ? "" : "sm:mt-0 sm:self-center"} place-items-center rounded-control text-subtle transition-colors hover:bg-surface-3 hover:text-fg`}>
        <X className="size-3.5" />
      </button>
    </li>
  );
}
