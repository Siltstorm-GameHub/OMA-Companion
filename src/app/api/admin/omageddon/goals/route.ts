// ============================================
// /api/admin/omageddon/goals — Special Community-Ziele verwalten (nur Admins)
// ============================================
// POST anlegen, PATCH ändern oder beenden ({ id, end: true }), DELETE löschen

import { after } from "next/server";
import { z } from "zod";
import { announceSpecialGoals, deleteSpecialGoal, endSpecialGoal, saveSpecialGoal } from "@/lib/game-goals/service";
import { requireRole } from "@/lib/roles";
import { fromDatetimeLocalBerlin } from "@/lib/time";

const local = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
const goalSchema = z.object({
  title: z.string(), text: z.string(), metric: z.string(), target: z.number(), unlocks: z.array(z.string()).max(30),
  start: local, end: local.or(z.literal("")), published: z.boolean(),
});
const idSchema = z.object({ id: z.string().min(1) });

const bad = (error: string) => Response.json({ error }, { status: 400 });
const answer = (error: string | null) => (error ? bad(error) : Response.json({ ok: true }));
const announce = () => after(() => announceSpecialGoals().catch((err) => console.error("[special-ziele] Meldung", err)));

async function save(raw: unknown, id: string | null) {
  const body = goalSchema.safeParse(raw);
  if (!body.success) return bad("Bitte fülle alle Felder aus.");
  const { start, end, published, ...rest } = body.data;
  const error = await saveSpecialGoal({ ...rest, startAt: fromDatetimeLocalBerlin(start), endAt: end ? fromDatetimeLocalBerlin(end) : null }, published, id);
  if (!error) announce();
  return answer(error);
}

export async function POST(req: Request) {
  await requireRole("admin");
  return save(await req.json().catch(() => null), null);
}

export async function PATCH(req: Request) {
  await requireRole("admin");
  const raw: unknown = await req.json().catch(() => null), id = idSchema.safeParse(raw);
  if (!id.success) return bad("Dieses Ziel gibt es nicht.");
  if ((raw as { end?: unknown }).end === true) return answer(await endSpecialGoal(id.data.id));
  return save(raw, id.data.id);
}

export async function DELETE(req: Request) {
  await requireRole("admin");
  const id = idSchema.safeParse(await req.json().catch(() => null));
  return id.success ? answer(await deleteSpecialGoal(id.data.id)) : bad("Dieses Ziel gibt es nicht.");
}
