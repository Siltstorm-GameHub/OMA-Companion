import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { WANDERPOKAL_SCOPE } from "@/lib/wanderpocal";

export const dynamic = "force-dynamic";

export async function GET() {
  const holders = await prisma.wanderpocalHolder.findMany({
    where: { scopeType: WANDERPOKAL_SCOPE },
    include: {
      user: { select: { id: true, name: true, username: true, image: true } },
    },
    orderBy: [{ scopeValue: "asc" }, { heldSince: "desc" }],
  });
  return NextResponse.json(holders);
}
