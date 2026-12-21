// Rückwirkende Rang-Punkte-Neuberechnung nach dem festen Belohnungssystem (nur Admins).
//   GET  → Probelauf: Vorschau je User (vorher/nachher) und je Quelle, bucht nichts. ?log=1 → Protokoll
//   Beide prüfen auch Reihen-Termine mit abweichendem Eventtyp (lib/series-category-align.ts), POST gleicht sie an.
//   POST → Ausführen (Body { confirm: "NEUBERECHNEN" }): bucht je User eine Korrektur und schreibt das Protokoll
// Vorher ein Backup ziehen (/api/admin/export). Siehe lib/reward-recalc-server.ts.

import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { applyRecalcPlan, buildRecalcPlan, getRecalcLog } from "@/lib/reward-recalc-server";

export const runtime = "nodejs";
export const maxDuration = 300;

async function admin() {
  const user = await getSessionUser();
  return user && hasMinRole(user.role, "admin") ? user : null;
}

export async function GET(req: NextRequest) {
  if (!(await admin())) return NextResponse.json({ error: "Nur für Admins" }, { status: 403 });
  if (req.nextUrl.searchParams.get("log")) return NextResponse.json({ runs: await getRecalcLog() });
  const plan = await buildRecalcPlan();
  const { eventLedgers, seriesCompletions, ...preview } = plan;
  return NextResponse.json({ ...preview, eventCount: eventLedgers.length, seriesCount: seriesCompletions.length });
}

export async function POST(req: NextRequest) {
  const user = await admin();
  if (!user) return NextResponse.json({ error: "Nur für Admins" }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  if (body?.confirm !== "NEUBERECHNEN") {
    return NextResponse.json({ error: "Bitte zur Bestätigung NEUBERECHNEN eingeben" }, { status: 400 });
  }
  const plan = await applyRecalcPlan(user.id);
  return NextResponse.json({ ok: true, users: plan.users.length, changed: plan.users.filter(u => u.delta !== 0).length, categoryFixed: plan.categoryFixes.length });
}
