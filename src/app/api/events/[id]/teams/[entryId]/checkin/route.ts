import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { checkInTeam, TeamEntryError } from "@/lib/team-entries";

// Team-Check-in (lib/team-entries.ts): POST { userIds? } meldet das Lineup (oder einen Teil) bereit, DELETE nimmt es zurück.

async function handle(req: NextRequest, params: Promise<{ id: string; entryId: string }>, checkIn: boolean) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const { entryId } = await params;
  const body = await req.json().catch(() => ({}));
  try {
    const count = await checkInTeam(user, entryId, checkIn, body?.userIds);
    return NextResponse.json({ ok: true, count });
  } catch (err) {
    if (err instanceof TeamEntryError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string; entryId: string }> }) {
  return handle(req, params, true);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string; entryId: string }> }) {
  return handle(req, params, false);
}
