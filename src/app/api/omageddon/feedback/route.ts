// ============================================
// POST /api/omageddon/feedback — Rückmeldung nach einem Lauf
// ============================================

import { z } from "zod";
import { auth } from "@/auth";
import { saveFeedback } from "@/lib/omageddon/feedback";
import { FEEDBACK_TEXT_MAX } from "@/lib/omageddon/feedback-shared";

export const runtime = "nodejs";

const text = z.string().max(FEEDBACK_TEXT_MAX);
const topics = z.array(z.string().max(20)).max(20);
const bodySchema = z.object({
  runId: z.string().max(40), wave: z.number().int().min(1).max(999), won: z.boolean(), version: z.number().int().nonnegative().max(1_000_000),
  likedTopics: topics, liked: text, dislikedTopics: topics, disliked: text, ideas: text,
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Du bist nicht mehr angemeldet. Bitte melde dich neu an." }, { status: 401 });
  const body = bodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Ungültige Daten." }, { status: 400 });
  const r = await saveFeedback(session.user.id, body.data);
  return "error" in r ? Response.json({ error: r.error }, { status: r.status }) : Response.json(r);
}
