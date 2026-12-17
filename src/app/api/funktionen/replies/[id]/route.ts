import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { deleteFeedbackReply } from "@/lib/funktionen/feedback";

/** Eigene Antwort löschen (Team: jede) */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const result = await deleteFeedbackReply(user, (await params).id);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status ?? 400 });
  return NextResponse.json(result);
}
