import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

/** Darf der eigene Name auf Bildkarten erscheinen, die andere teilen? (User.shareCardHidden) */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Nicht eingeloggt" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { visible?: unknown } | null;
  if (typeof body?.visible !== "boolean") return NextResponse.json({ error: "Ungültig" }, { status: 400 });
  await prisma.user.update({ where: { id: session.user.id }, data: { shareCardHidden: !body.visible } });
  return NextResponse.json({ ok: true });
}
