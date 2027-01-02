import { NextRequest, NextResponse } from "next/server";
import { eventSong, inheritedSong, parseSong, seriesSong } from "@/lib/music/event-song";
import { prisma } from "@/lib/prisma";
import { canManageEvent, canManageSeries, getSessionUser } from "@/lib/roles";

/**
 * Event-Song eines Events oder einer Eventreihe (lib/music/event-song.ts).
 * GET ?eventId= | ?seriesId= — eigene Wahl und was ohne eigene Wahl gilt.
 * PUT { eventId | seriesId, song: SongKey | null } — null entfernt die Wahl.
 */
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

const SERIES = { songKey: true, overlayThemeJson: true, fixedGame: true, category: true } as const;

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  const eventId = req.nextUrl.searchParams.get("eventId");
  const seriesId = req.nextUrl.searchParams.get("seriesId");
  if (eventId) {
    if (!(await canManageEvent(user, eventId))) return fail("Keine Berechtigung", 403);
    const event = await prisma.event.findUnique({
      where: { id: eventId }, select: { songKey: true, overlayThemeJson: true, game: true, category: true, series: { select: { ...SERIES, name: true } } },
    });
    if (!event) return fail("Event nicht gefunden", 404);
    return NextResponse.json({
      song: parseSong(event.songKey), fallback: inheritedSong(event), current: eventSong(event),
      seriesName: parseSong(event.series?.songKey) ? event.series!.name : null,
    });
  }
  if (seriesId) {
    if (!(await canManageSeries(user, seriesId))) return fail("Keine Berechtigung", 403);
    const series = await prisma.eventSeries.findUnique({ where: { id: seriesId }, select: SERIES });
    if (!series) return fail("Reihe nicht gefunden", 404);
    return NextResponse.json({ song: parseSong(series.songKey), fallback: seriesSong({ ...series, songKey: null }), current: seriesSong(series), seriesName: null });
  }
  return fail("eventId oder seriesId fehlt", 400);
}

export async function PUT(req: NextRequest) {
  const user = await getSessionUser();
  const body = await req.json().catch(() => null) as { eventId?: unknown; seriesId?: unknown; song?: unknown } | null;
  if (!body || !("song" in body)) return fail("song fehlt", 400);
  const songKey = parseSong(body.song);
  if (body.song !== null && !songKey) return fail("Dieses Lied gibt es nicht", 400);
  if (typeof body.eventId === "string") {
    if (!(await canManageEvent(user, body.eventId))) return fail("Keine Berechtigung", 403);
    await prisma.event.update({ where: { id: body.eventId }, data: { songKey } });
    return NextResponse.json({ ok: true });
  }
  if (typeof body.seriesId === "string") {
    if (!(await canManageSeries(user, body.seriesId))) return fail("Keine Berechtigung", 403);
    await prisma.eventSeries.update({ where: { id: body.seriesId }, data: { songKey } });
    return NextResponse.json({ ok: true });
  }
  return fail("eventId oder seriesId fehlt", 400);
}
