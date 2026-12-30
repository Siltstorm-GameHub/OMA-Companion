import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRight } from "@/lib/roles";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireRight("servers");
  const { id: serverId } = await params;

  const applications = await prisma.serverApplication.findMany({
    where: { serverId },
    orderBy: { appliedAt: "desc" },
    include: {
      user: { select: { id: true, name: true, username: true, image: true } },
    },
  });

  return NextResponse.json(applications);
}
