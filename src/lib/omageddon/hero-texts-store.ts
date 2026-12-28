// OMAgeddon — angepasste Figurentexte laden und speichern (eine Zeile in BotConfig, wie der Neustart-Vermerk)

import { getCommunityUnlocks } from "@/lib/game-goals/service";
import { prisma } from "@/lib/prisma";
import { allyStage } from "./ally-stage";
import type { HeroId } from "./data";
import { cleanHeroTexts, parseHeroTexts, USER_HEROES, type HeroTexts } from "./hero-texts";
import type { Failure } from "./service";

const KEY = "omageddon_hero_texts";

export async function getHeroTexts(): Promise<HeroTexts> {
  return parseHeroTexts((await prisma.botConfig.findUnique({ where: { key: KEY } }))?.value);
}

/** Texte einer Figur ersetzen. Leere Felder zeigen wieder den Text aus dem Spiel */
export async function saveHeroText(id: string, raw: unknown): Promise<{ texts: HeroTexts } | Failure> {
  const hero = USER_HEROES.find((h): h is HeroId => h === id);
  if (!hero) return { error: "Bei dieser Figur lässt sich der Text nicht ändern.", status: 400 };
  const own = cleanHeroTexts({ [hero]: raw })[hero];
  // Wie bei Kampagnen: Der Name fällt für Mitglieder erst mit Kapitel 2
  if (/\b(ALLY|HELFI)\b/.test(Object.values(own ?? {}).join(" ")) && allyStage(await getCommunityUnlocks()) === "geheim") return { error: "Der Name ALLY ist für Mitglieder noch geheim. Nimm ihn bitte heraus.", status: 400 };
  return prisma.$transaction(async (tx) => {
    const texts = parseHeroTexts((await tx.botConfig.findUnique({ where: { key: KEY } }))?.value);
    if (own) texts[hero] = own; else delete texts[hero];
    const value = JSON.stringify(texts);
    await tx.botConfig.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
    return { texts };
  });
}
