import { NextResponse } from "next/server";
import { buildIssue, latestIssue } from "@/lib/news/service";

export const dynamic = "force-dynamic";

/**
 * Neueste Monatsausgabe in der öffentlichen Fassung (ohne "Dein Monat", abgeschaltete Personen anonym) —
 * für die News-Szene des Stream-Overlays. Für alle gleich, darum am CDN 10 Minuten gecacht.
 */
export async function GET() {
  const issue = await latestIssue();
  if (!issue) return NextResponse.json({ issue: null }, { headers: { "Cache-Control": "public, s-maxage=600" } });
  const data = await buildIssue(issue, null, { audience: "public" });
  return NextResponse.json({ issue: data }, { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } });
}
