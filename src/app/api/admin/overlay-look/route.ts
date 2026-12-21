import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canManageEvent, canManageSeries, getSessionUser } from "@/lib/roles";
import { isOmaOriginal, isOmaOriginalSeries } from "@/lib/oma-original";
import { parseLookJson } from "@/components/overlay/eventLook";
import { isOriginalPreset, sanitizeTheme } from "@/components/overlay/theme";

/**
 * Overlay-Look eines Events oder einer Eventreihe (components/overlay/eventLook.ts).
 * GET ?eventId= | ?seriesId= — eigener Look, bei Events dazu der geerbte Look der Reihe.
 * PUT { eventId | seriesId, theme: OverlayTheme | null } — null entfernt den Look.
 * Wer das Event bzw. die Reihe verwalten darf, darf auch den Look setzen.
 */
export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  const eventId = req.nextUrl.searchParams.get("eventId");
  const seriesId = req.nextUrl.searchParams.get("seriesId");

  if (eventId) {
    if (!(await canManageEvent(user, eventId))) return NextResponse.json({ error: "Keine Berechtigung" }, { status: 403 });
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: { overlayThemeJson: true, omaOriginal: true, game: true, series: { select: { name: true, overlayThemeJson: true, omaOriginal: true, fixedGame: true } } },
    });
    if (!event) return NextResponse.json({ error: "Event nicht gefunden" }, { status: 404 });
    return NextResponse.json({
      theme: parseLookJson(event.overlayThemeJson),
      seriesTheme: parseLookJson(event.series?.overlayThemeJson),
      seriesName: event.series?.name ?? null,
      original: isOmaOriginal(event),
    });
  }
  if (seriesId) {
    if (!(await canManageSeries(user, seriesId))) return NextResponse.json({ error: "Keine Berechtigung" }, { status: 403 });
    const series = await prisma.eventSeries.findUnique({ where: { id: seriesId }, select: { overlayThemeJson: true, omaOriginal: true, fixedGame: true } });
    if (!series) return NextResponse.json({ error: "Reihe nicht gefunden" }, { status: 404 });
    return NextResponse.json({ theme: parseLookJson(series.overlayThemeJson), seriesTheme: null, seriesName: null, original: isOmaOriginalSeries(series) });
  }
  return NextResponse.json({ error: "eventId oder seriesId fehlt" }, { status: 400 });
}

export async function PUT(req: NextRequest) {
  const user = await getSessionUser();
  const body = await req.json().catch(() => null) as { eventId?: unknown; seriesId?: unknown; theme?: unknown } | null;
  if (!body || !("theme" in body)) return NextResponse.json({ error: "theme fehlt" }, { status: 400 });
  const theme = body.theme && typeof body.theme === "object" ? sanitizeTheme(body.theme, { originals: true }) : null;
  const overlayThemeJson = theme ? JSON.stringify(theme) : null;
  // Die Original-Designs bleiben den OMA Originals vorbehalten.
  const originalOnly = NextResponse.json({ error: "Dieses Design gibt es nur für OMA Originals." }, { status: 400 });

  if (typeof body.eventId === "string") {
    if (!(await canManageEvent(user, body.eventId))) return NextResponse.json({ error: "Keine Berechtigung" }, { status: 403 });
    if (theme && isOriginalPreset(theme.preset)) {
      const event = await prisma.event.findUnique({
        where: { id: body.eventId }, select: { omaOriginal: true, game: true, series: { select: { omaOriginal: true, fixedGame: true } } },
      });
      if (!isOmaOriginal(event)) return originalOnly;
    }
    await prisma.event.update({ where: { id: body.eventId }, data: { overlayThemeJson } });
    return NextResponse.json({ ok: true });
  }
  if (typeof body.seriesId === "string") {
    if (!(await canManageSeries(user, body.seriesId))) return NextResponse.json({ error: "Keine Berechtigung" }, { status: 403 });
    if (theme && isOriginalPreset(theme.preset)) {
      const series = await prisma.eventSeries.findUnique({ where: { id: body.seriesId }, select: { omaOriginal: true, fixedGame: true } });
      if (!isOmaOriginalSeries(series)) return originalOnly;
    }
    await prisma.eventSeries.update({ where: { id: body.seriesId }, data: { overlayThemeJson } });
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "eventId oder seriesId fehlt" }, { status: 400 });
}
