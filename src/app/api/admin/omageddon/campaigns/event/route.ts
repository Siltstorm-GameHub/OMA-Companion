// /api/admin/omageddon/campaigns/event?id=… — Fakten zu einem Event als Hilfe beim Schreiben (nur Admins)

import { getStoryFacts } from "@/lib/omageddon/story-events";
import { requireRole } from "@/lib/roles";

export async function GET(req: Request) {
  await requireRole("admin");
  const facts = await getStoryFacts((new URL(req.url).searchParams.get("id") ?? "").slice(0, 40));
  return facts ? Response.json(facts) : Response.json({ error: "Dieses Event ist nicht zu sehen oder noch nicht gespielt." }, { status: 404 });
}
