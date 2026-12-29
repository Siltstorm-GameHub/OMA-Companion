// ============================================
// /api/admin/omageddon/campaigns — Workshop für OMAgeddon (vorerst nur Admins)
// ============================================
// POST anlegen oder kopieren, PATCH speichern, veröffentlichen oder zurückziehen, DELETE Entwurf löschen

import { z } from "zod";
import { LIMITS } from "@/lib/omageddon/campaign";
import { copyCampaign, createCampaign, deleteCampaign, saveCampaign, withdrawCampaign } from "@/lib/omageddon/campaigns";
import { refreshStories } from "@/lib/omageddon/stories-cache";
import { requireRole } from "@/lib/roles";

const id = z.string().min(1).max(40);
const createSchema = z.union([z.object({ copy: id }), z.object({ title: z.string().max(200), length: z.enum(["kurz", "lang"]) })]);
const patchSchema = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["save", "publish"]), id, stamp: z.string().max(40), campaign: z.unknown() }),
  z.object({ action: z.literal("withdraw"), id }),
]);

const answer = (r: object) => Response.json(r, { status: "error" in r && "status" in r ? Number(r.status) : 200 });
const bad = () => Response.json({ error: "Ungültige Daten." }, { status: 400 });
/** Zu große Anfragen werden gar nicht erst gelesen */
async function read(req: Request): Promise<unknown> {
  const raw = await req.text();
  if (raw.length > LIMITS.json) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

export async function POST(req: Request) {
  const user = await requireRole("admin"), body = createSchema.safeParse(await read(req));
  if (!body.success) return bad();
  return answer("copy" in body.data ? await copyCampaign(user.id, body.data.copy) : await createCampaign(user.id, body.data.title, body.data.length));
}

export async function PATCH(req: Request) {
  await requireRole("admin");
  const body = patchSchema.safeParse(await read(req));
  if (!body.success) return bad();
  const d = body.data, r = d.action === "withdraw" ? await withdrawCampaign(d.id) : await saveCampaign(d.id, d.campaign, d.stamp, d.action === "publish");
  if (!("error" in r) && d.action !== "save") refreshStories();
  return answer(r);
}

export async function DELETE(req: Request) {
  await requireRole("admin");
  const body = z.object({ id }).safeParse(await read(req));
  return body.success ? answer(await deleteCampaign(body.data.id)) : bad();
}
