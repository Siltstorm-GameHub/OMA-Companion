import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { applyPrefsChange, parsePrefs, prefsView } from "@/lib/notification-prefs";

/** Einstellungen als Ansicht: je Kategorie die Kanäle App/Push/Discord, DM-Hauptschalter, Ruhezeit */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { notificationPrefs: true } });
  return NextResponse.json(prefsView(parsePrefs(user?.notificationPrefs)));
}

/** Eine Änderung: { category, channel, on } | { discordDm } | { quiet: { on?, from?, to? } } */
export async function PUT(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const change = await req.json().catch(() => null);
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { notificationPrefs: true } });
  const next = applyPrefsChange(parsePrefs(user?.notificationPrefs), change);
  if (!next) return NextResponse.json({ error: "Ungültige Einstellung" }, { status: 400 });

  await prisma.user.update({ where: { id: session.user.id }, data: { notificationPrefs: JSON.stringify(next) } });
  return NextResponse.json(prefsView(next));
}
