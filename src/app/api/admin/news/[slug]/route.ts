import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { getIssue } from "@/lib/news/service";
import { parseNewsSlug } from "@/lib/news/types";

/**
 * Admins: Folien einer Monatsausgabe aus- bzw. einblenden oder die ganze Ausgabe zurückziehen.
 * Body: { hiddenSlides?: string[], hidden?: boolean }
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await getSessionUser();
  if (!user || !hasMinRole(user.role, "admin")) return NextResponse.json({ error: "Keine Berechtigung" }, { status: 403 });
  const parsed = parseNewsSlug((await params).slug);
  const issue = parsed ? await getIssue(parsed.year, parsed.month, { includeHidden: true }) : null;
  if (!issue) return NextResponse.json({ error: "Ausgabe nicht gefunden" }, { status: 404 });

  const body = (await req.json().catch(() => null)) as { hiddenSlides?: unknown; hidden?: unknown } | null;
  const data: { hiddenSlides?: string[]; hidden?: boolean } = {};
  if (Array.isArray(body?.hiddenSlides)) {
    data.hiddenSlides = [...new Set(body.hiddenSlides.filter((k): k is string => typeof k === "string" && /^[\w-]{1,60}$/.test(k)))].slice(0, 40);
  }
  if (typeof body?.hidden === "boolean") data.hidden = body.hidden;
  if (Object.keys(data).length === 0) return NextResponse.json({ error: "Nichts zu ändern" }, { status: 400 });

  const updated = await prisma.newsIssue.update({ where: { id: issue.id }, data, select: { hiddenSlides: true, hidden: true } });
  return NextResponse.json({ ok: true, ...updated });
}
