import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { loadOwnRequest, submitRequest, withdrawRequest } from "@/lib/registration-requests";

// Eigene Anmelde-Anfrage bei Events mit Bestätigung (lib/registration-requests.ts):
// GET = Bedingung und eigener Stand, POST = anfragen oder ergänzen, DELETE = zurückziehen.

const unauthorized = () => NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const own = await loadOwnRequest(user.id, id);
  if (!own) return NextResponse.json({ error: "Event nicht gefunden" }, { status: 404 });
  return NextResponse.json(own, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const body = await req.json().catch(() => ({})) as Record<string, unknown> | null;
  const result = await submitRequest(user.id, id, body ?? {});
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ status: result.status }, { status: 201 });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const withdrawn = await withdrawRequest(user.id, id);
  if (!withdrawn) return NextResponse.json({ error: "Über deine Anfrage wurde schon entschieden. Lade die Seite neu." }, { status: 409 });
  return NextResponse.json({ ok: true });
}
