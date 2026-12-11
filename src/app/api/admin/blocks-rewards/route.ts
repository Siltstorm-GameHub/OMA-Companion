// GET /api/admin/blocks-rewards — Belohnungen zum OMA-Blocks-Monatsende (nur Admins).
// Seit dem festen Belohnungssystem (2026-12) nicht mehr einstellbar (lib/reward-rules.ts): PUT wird abgelehnt.

import { NextResponse } from "next/server";
import { requireRole } from "@/lib/roles";
import { getBlocksRewards } from "@/lib/blocks/rewards-config";

export async function GET() {
  await requireRole("admin");
  return NextResponse.json(await getBlocksRewards());
}

export async function PUT() {
  await requireRole("admin");
  return NextResponse.json({ error: "Die Blocks-Belohnungen sind fest und nicht mehr einstellbar." }, { status: 410 });
}
