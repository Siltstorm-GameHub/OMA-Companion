"use client";
import { useCallback, useEffect, useState } from "react";
import { hasNewTips, type OfficeTip } from "@/lib/office-tips";

/**
 * Vorschläge aus dem Büro im Browser: laden, ausblenden und merken, welche man schon gesehen hat (localStorage).
 * Gesehen = Büro geöffnet; danach verschwindet der Punkt am Menüeintrag, bis ein neuer Vorschlag dazukommt.
 */
const SEEN_KEY = "oma.office.seenTips";
const SEEN_EVENT = "oma:office-tips-seen";
const SEEN_MAX = 200;

function readSeen(): string[] {
  try {
    const list = JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((k): k is string => typeof k === "string") : [];
  } catch { return []; }
}

function markSeen(keys: string[]) {
  try { window.localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...keys, ...readSeen()])].slice(0, SEEN_MAX))); } catch { /* egal */ }
  window.dispatchEvent(new Event(SEEN_EVENT));
}

async function loadTips(): Promise<OfficeTip[] | null> {
  try {
    const res = await fetch("/api/community-jobs/recommendations");
    if (!res.ok) return null;
    const data = (await res.json()) as { tips?: OfficeTip[] };
    return data.tips ?? null;
  } catch { return null; }
}

/** Vorschläge laden; `seen` merkt sie als gesehen (nur im Büro selbst). null = lädt noch. */
export function useOfficeTips({ seen = false } = {}): { tips: OfficeTip[] | null; failed: boolean; dismiss: (key: string) => void } {
  const [tips, setTips] = useState<OfficeTip[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    loadTips().then(list => {
      if (cancelled) return;
      setTips(list ?? []);
      setFailed(list === null);
      if (seen && list) markSeen(list.map(t => t.key));
    });
    return () => { cancelled = true; };
  }, [seen]);

  const dismiss = useCallback((key: string) => {
    setTips(list => list?.filter(t => t.key !== key) ?? list);
    fetch("/api/community-jobs/recommendations/dismiss", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ itemKey: key }),
    }).catch(() => {});
  }, []);
  return { tips, failed, dismiss };
}

/** Punkt am Menüeintrag "Büro": Gibt es Vorschläge, die man dort noch nicht gesehen hat? */
export function useOfficeNew(enabled = true): boolean {
  const [isNew, setIsNew] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    loadTips().then(list => { if (!cancelled && list) setIsNew(hasNewTips(list.map(t => t.key), readSeen())); });
    const onSeen = () => { cancelled = true; setIsNew(false); };
    window.addEventListener(SEEN_EVENT, onSeen);
    return () => { cancelled = true; window.removeEventListener(SEEN_EVENT, onSeen); };
  }, [enabled]);
  return isNew;
}
