import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/roles";

export const dynamic = "force-dynamic";

/** DELETE /api/studio/devices/[id] — eigenes verbundenes Gerät trennen (Schlüssel wird sofort ungültig). */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht autorisiert" }, { status: 401 });
  const { id } = await params;
  const del = await prisma.studioDevice.deleteMany({ where: { id, userId: user.id } });
  if (!del.count) return NextResponse.json({ error: "Gerät nicht gefunden" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
