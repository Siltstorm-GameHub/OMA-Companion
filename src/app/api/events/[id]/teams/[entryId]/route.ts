import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { TeamEntryError, updateLineup, withdrawTeam } from "@/lib/team-entries";

// Team-Meldung (lib/team-entries.ts): PATCH { lineup: userId[] } ändert das Lineup, DELETE meldet das Team ab.

function errorResponse(err: unknown) {
  if (err instanceof TeamEntryError) return NextResponse.json({ error: err.message }, { status: err.status });
  throw err;
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string; entryId: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const { entryId } = await params;
  const body = await req.json().catch(() => ({}));
  try {
    await updateLineup(user, entryId, body.lineup);
    return NextResponse.json({ ok: true });
  } catch (err) { return errorResponse(err); }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string; entryId: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const { entryId } = await params;
  try {
    await withdrawTeam(user, entryId);
    return NextResponse.json({ ok: true });
  } catch (err) { return errorResponse(err); }
}
