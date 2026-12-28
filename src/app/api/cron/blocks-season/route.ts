// ============================================
// Cron: schließt abgelaufene Monatswertungen von OMA Blocks und OMAgeddon ab
// ============================================
// Läuft täglich (siehe vercel.json) — wirkt nur beim ersten Lauf nach einem Monatswechsel, danach
// ist der Monat über BlocksSeason als abgeschlossen markiert (idempotent, siehe
// finalizeDueBlocksSeasons in lib/blocks/scores.ts). Räumt nebenbei nie eingereichte Läufe auf und rechnet
// abgelaufene Community-Challenges ab (lib/blocks/challenge.ts — passiert sonst beim nächsten Aufruf der Seite).
// OMAgeddon läuft hier mit, statt einen eigenen Cron zu belegen (lib/omageddon/ranking.ts). Dazu die Community-Ziele beider Spiele (lib/game-goals).

import { NextRequest, NextResponse } from "next/server";
import { finalizeDueBlocksSeasons } from "@/lib/blocks/scores";
import { finalizeDueBlocksChallenges } from "@/lib/blocks/challenge";
import { announceSpecialGoals, settleMonthGoals } from "@/lib/game-goals/service";
import { finalizeDueOmageddonSeasons } from "@/lib/omageddon/ranking";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorized(req: NextRequest): boolean {
  return req.headers.get("authorization") === `Bearer ${process.env.CRON_SECRET}`;
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await finalizeDueBlocksSeasons();
  const challenges = await finalizeDueBlocksChallenges();
  const omageddon = await finalizeDueOmageddonSeasons();
  const goals = await settleMonthGoals();
  const announced = await announceSpecialGoals();
  return NextResponse.json({ ok: true, ...result, challenges: challenges.finalized, omageddon, goals, announced });
}
