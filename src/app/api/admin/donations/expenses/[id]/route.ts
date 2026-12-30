import { NextRequest, NextResponse } from "next/server";
import { requireRight } from "@/lib/roles";
import { prisma } from "@/lib/prisma";

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await requireRight("treasurer");
  const { id } = await params;
  await prisma.poolExpense.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
