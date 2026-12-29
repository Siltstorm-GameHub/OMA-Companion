import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { deleteFeedback, moderateFeedback } from "@/lib/funktionen/feedback";

type Ctx = { params: Promise<{ id: string }> };

/** Team: { status?, statusNote?, hidden?, feature?, replySeen? } */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Ungültig" }, { status: 400 });
  const result = await moderateFeedback(user, id, await req.json().catch(() => ({})));
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status ?? 400 });
  return NextResponse.json(result);
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Ungültig" }, { status: 400 });
  const result = await deleteFeedback(user, id);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status ?? 400 });
  return NextResponse.json(result);
}
