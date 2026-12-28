"use client";
// Startknopf für OMAgeddon: „Weiterspielen“, wenn in diesem Browser ein angefangener Lauf wartet

import { useSyncExternalStore } from "react";
import { Play } from "@/components/icons";
import { loadSavedRun } from "@/lib/omageddon/saved-run";
import { OMA_PRODUCTS } from "@/components/OmaWordmark";
import Link from "next/link";

const none = () => () => {};
export default function PlayOmageddon({ userId, className }: { userId: string; className: string }) {
  const waiting = useSyncExternalStore(none, () => { try { return !!loadSavedRun(localStorage, userId); } catch { return false; } }, () => false);
  return <Link href="/games/omageddon" aria-label={waiting ? "OMAgeddon weiterspielen" : "OMAgeddon spielen"} className={className} style={{ background: OMA_PRODUCTS.omageddon.color }}><Play className="size-4" /> {waiting ? "Weiterspielen" : "Spielen"}</Link>;
}
