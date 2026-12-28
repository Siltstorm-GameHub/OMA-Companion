"use client";
// ============================================
// OMAgeddon — nach dem Sieg im Haus: Oma startet ALLY neu
// ============================================

import { useMemo } from "react";
import { ALLY_WAVES } from "./ally";
import { BOSS_SPRITES } from "./bosses";
import { STORY } from "@/lib/omageddon/story";
import { heroIcon } from "./sprites";
import { SHADOW, useAllyStage } from "./ui";

/** Das Bild fällt zusammen wie bei einem alten Fernseher und geht mit dem neuen ALLY wieder an (globals.css). Bis zum Community-Ziel ist er nur ein Schatten */
export function RestartPicture({ className = "" }: { className?: string }) {
  const shadow = useAllyStage() !== "echt";
  const crash = useMemo(() => `data:image/svg+xml,${encodeURIComponent(BOSS_SPRITES.boss.svg)}`, []);
  return (
      <div className={`flex shrink-0 items-end ${className}`} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={heroIcon("level", "oma")} alt="" className="-mr-2 h-[56%] w-auto" />
        <div className="relative aspect-square h-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={crash} alt="" className="omageddon-off absolute inset-0 size-full object-contain" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ALLY_WAVES} alt="" className={`omageddon-on absolute inset-0 size-full object-contain ${shadow ? SHADOW : ""}`} />
        </div>
      </div>
  );
}

/** Auf dem Endbildschirm, wenn die Szene nach dem Sieg schon bekannt ist */
export function AllyRestart() {
  const first = STORY.haus.at(-1)!.lines[0], shadow = useAllyStage() !== "echt";
  return (
    <section className="mb-5 flex flex-col items-center gap-3 rounded-card border border-line bg-surface-2 p-3 sm:flex-row sm:gap-5">
      <RestartPicture className="h-36" />
      <div className="space-y-2 text-sm">
        <p>{shadow ? first.shadow : first.text}</p>
        <p><b>Oma:</b> „Ein Verbündeter kämpft neben dir, nicht für dich.“</p>
        <p><b>ALLY:</b> „Neben dir. Verstanden! Zeigst du mir, wie man Kuchen anschneidet?“</p>
      </div>
    </section>
  );
}
