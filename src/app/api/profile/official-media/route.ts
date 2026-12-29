import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

/** Einwilligung für die offiziellen Community-Kanäle erteilen oder zurückziehen (User.officialMediaConsentAt) */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Nicht eingeloggt" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { granted?: unknown } | null;
  if (typeof body?.granted !== "boolean") return NextResponse.json({ error: "Ungültig" }, { status: 400 });
  await prisma.user.update({ where: { id: session.user.id }, data: { officialMediaConsentAt: body.granted ? new Date() : null } });
  return NextResponse.json({ ok: true });
}
