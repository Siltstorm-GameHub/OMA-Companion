// OMAgeddon-Werkstatt — Geschichten mit echten Events verknüpfen
// Die Kennung des Events steht in der Kampagne selbst. Ob es (noch) sichtbar ist, wird immer frisch geprüft.

import { eventQuotes } from "@/lib/event-recap";
import { isEventHidden } from "@/lib/event-visibility";
import { prisma } from "@/lib/prisma";
import { getEventFacts } from "@/lib/report-event-facts";

export interface StoryEvent { id: string; title: string; startAt: Date }
/** Erst wenn gespielt ist, gibt es etwas zu erzählen */
const PLAYED = ["finished", "umfrage"];
const select = { id: true, title: true, startAt: true, hidden: true, status: true, series: { select: { hidden: true } } } as const;
const visible = (e: { hidden: boolean; status: string; series: { hidden: boolean } | null }) => !isEventHidden(e) && PLAYED.includes(e.status);
const slim = ({ id, title, startAt }: StoryEvent): StoryEvent => ({ id, title, startAt });

/** Zur Auswahl in der Werkstatt: die letzten gespielten Events */
export async function listPlayedEvents(): Promise<StoryEvent[]> {
  return (await prisma.event.findMany({ where: { status: { in: PLAYED }, hidden: false }, orderBy: [{ startAt: "desc" }], take: 200, select })).filter(visible).map(slim);
}

/** Die davon, die Mitglieder sehen dürfen. Ohne Verknüpfungen keine Abfrage */
export async function getStoryEvents(ids: (string | undefined)[]): Promise<Record<string, StoryEvent>> {
  const wanted = [...new Set(ids.filter((x): x is string => !!x))];
  if (!wanted.length) return {};
  return Object.fromEntries((await prisma.event.findMany({ where: { id: { in: wanted } }, select })).filter(visible).map((e) => [e.id, slim(e)]));
}

export interface StoryFacts { title: string; game: string | null; startAt: string; participantsCount: number; participants: string[]; ranking: { place: number; name: string }[]; mvp: string | null; summary: string | null; quotes: { text: string; name: string }[]; url: string }

/** Was beim Schreiben hilft: Ergebnis, MVP, Zusammenfassung und beliebte Kommentare */
export async function getStoryFacts(id: string): Promise<StoryFacts | null> {
  if (!(await getStoryEvents([id]))[id]) return null;
  const [facts, quotes] = await Promise.all([getEventFacts(id), eventQuotes(id)]);
  if (!facts) return null;
  const { title, game, startAt, participantsCount, participants, ranking, mvp, summary, url } = facts;
  return { title, game, startAt, participantsCount, participants, ranking, mvp, summary, url, quotes };
}
