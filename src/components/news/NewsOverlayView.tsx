"use client";

import { useEffect, useState } from "react";
import { CountUp } from "@/components/CountUp";
import { BRAND_LOGO } from "@/lib/brand";
import type { NewsIssueData } from "@/lib/news/types";
import NewsSlideCanvas from "./NewsSlideCanvas";
import { domAvatar } from "./ScaledSlide";

/** Anzeigedauer je Folie im Stream und Abstand der Aktualisierung. */
const SLIDE_MS = 8000;
const REFRESH_MS = 10 * 60_000;

/**
 * Szene "Rewind" des Streamer-Overlays (&scene=rewind): die neueste Monatsausgabe in der öffentlichen
 * Fassung als Endlosschleife im Querformat 1920×1080 — als Intro, Pause oder Outro in OBS.
 * Lädt live aus /api/news/latest (kein Video nötig) und bleibt so automatisch aktuell, z. B. wenn
 * der Clip des Monats ausgewertet wurde. Musik spielt auf Wunsch der StreamerOverlayClient (sceneMusic.ts).
 */
export default function NewsOverlayView({ src = "/api/news/latest" }: { src?: string }) {
  const [issue, setIssue] = useState<NewsIssueData | null | undefined>(undefined);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    let alive = true;
    const load = () => fetch(src)
      .then(r => (r.ok ? r.json() : null))
      .then((res: { issue: NewsIssueData | null } | null) => { if (alive && res) setIssue(res.issue); })
      .catch(() => null);
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => { alive = false; clearInterval(t); };
  }, [src]);

  const count = issue?.slides.length ?? 0;
  useEffect(() => {
    if (count < 2) return;
    const t = setInterval(() => setIndex(i => (i + 1) % count), SLIDE_MS);
    return () => clearInterval(t);
  }, [count]);

  if (!issue || count === 0) {
    return (
      <div style={{ width: 1920, height: 1080, display: "flex", alignItems: "center", justifyContent: "center", background: "#06080f", color: "rgba(255,255,255,0.6)", fontSize: 36, fontFamily: "var(--font-display, 'Space Grotesk', sans-serif)" }}>
        {issue === undefined ? "" : "OMA Rewind – die erste Ausgabe erscheint am 1. um 18 Uhr."}
      </div>
    );
  }

  const i = index % count;
  return (
    <div key={`${issue.slug}:${i}`} className="story-in" style={{ width: 1920, height: 1080 }}>
      <NewsSlideCanvas
        slide={issue.slides[i]}
        format="landscape"
        logo={BRAND_LOGO}
        renderAvatar={domAvatar}
        animate
        position={{ index: i, total: count }}
        fontFamily="var(--font-display, 'Space Grotesk', sans-serif)"
        renderValue={v => <CountUp to={v} duration={1200} />}
      />
    </div>
  );
}
