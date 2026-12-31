"use client";
import { useOfficeNew } from "./office-tips";

/** Punkt am Reiter "Büro" (Handy), wenn es neue Vorschläge gibt — gleiche Optik wie bei "Funktionen". */
export default function OfficeNewDot() {
  const isNew = useOfficeNew();
  if (!isNew) return null;
  return <span className="ml-1.5 size-2 rounded-full bg-primary" aria-label="Neue Vorschläge" />;
}
