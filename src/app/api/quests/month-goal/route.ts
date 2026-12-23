import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { voteMonthGoal } from "@/lib/month-goal-service";

/** Abstimmen über das Monatsziel des nächsten Monats: { type } */
export async function POST(req: NextRequest) {
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "Nicht eingeloggt" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const res = await voteMonthGoal(me.id, body?.type);
  return "error" in res ? NextResponse.json(res, { status: 400 }) : NextResponse.json(res);
}
