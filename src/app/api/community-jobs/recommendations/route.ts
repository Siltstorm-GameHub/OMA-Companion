import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { getOfficeTips } from "@/lib/office-tips-server";

export const dynamic = "force-dynamic";

/** Büro: "Vorschläge für dich", wichtigste zuerst (auch für den Punkt am Menüeintrag). */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  return NextResponse.json({ tips: await getOfficeTips(user.id) });
}
