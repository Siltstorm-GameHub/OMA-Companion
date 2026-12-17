import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { completeIssue, getIssue } from "@/lib/news/service";
import { NEWS_WATCH_COINS, parseNewsSlug } from "@/lib/news/types";

/** Monatsausgabe bis zum Ende angesehen → einmal je Ausgabe NEWS_WATCH_COINS Münzen. */
export async function POST(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht eingeloggt" }, { status: 401 });
  const parsed = parseNewsSlug((await params).slug);
  const issue = parsed ? await getIssue(parsed.year, parsed.month) : null;
  if (!issue) return NextResponse.json({ error: "Ausgabe nicht gefunden" }, { status: 404 });
  const { rewarded } = await completeIssue(issue, user.id);
  return NextResponse.json({ ok: true, rewarded, coins: rewarded ? NEWS_WATCH_COINS : 0 });
}
