"use client";
import SeriesTabGoal from "./SeriesTabGoal";
import SeriesTabPolls from "./SeriesTabPolls";
import type { SeriesDetail } from "./useSeriesDetail";

/** Reiter "Ziel & Umfragen": Community-Ziel der Reihe und Umfragen je Termin. */
export default function SeriesTabExtras({ ctx }: { ctx: SeriesDetail }) {
  return (
    <>
      {ctx.lockedNotice}
      <SeriesTabGoal ctx={ctx} />
      <SeriesTabPolls ctx={ctx} />
    </>
  );
}
