import { prisma } from "@/lib/prisma";
import { isDeletedMember } from "@/lib/deleted-members";
import { awardPoints, everAwarded } from "@/lib/points";
import { DISCORD_VOICE_MAX_HOURS } from "@/lib/reward-rules";
import { updateQuestProgress } from "@/lib/quests";
import { bumpYearActivity } from "@/lib/activity-year";
import { berlinDay } from "@/lib/quest-week";

/** Ab so vielen Minuten zählt ein Tag für "an 3 Tagen im Sprachkanal" */
const VOICE_DAY_MINUTES = 15;

/** Minuten für Tageszähler (Monatsziel "Lagerfeuer") und Quests verbuchen */
async function countVoice(userId: string, minutes: number) {
  const date = berlinDay(new Date());
  const day = await prisma.voiceDay.upsert({
    where: { userId_date: { userId, date } },
    create: { userId, date, minutes },
    update: { minutes: { increment: minutes } },
  });
  await updateQuestProgress(userId, "VOICE_MINUTES", minutes);
  if (day.minutes >= VOICE_DAY_MINUTES) await updateQuestProgress(userId, "VOICE_DAYS", 1);
}

/** User per Discord-ID finden. Nur discordId — kein unzuverlässiger Name-Fallback. */
async function findUser(discordId: string) {
  return prisma.user.findUnique({ where: { discordId } });
}

export async function trackMessage(discordId: string) {
  const user = await findUser(discordId);
  if (!user) {
    console.log(`  ⚠ trackMessage: kein User für Discord-ID ${discordId} gefunden`);
    return;
  }

  // Nachrichten geben seit 2026-12 keine Münzen mehr — sie zählen nur noch für Statistik und Quests.
  await prisma.user.update({
    where: { id: user.id },
    data:  { messagesTotal: { increment: 1 } },
  });
  await bumpYearActivity(user.id, { messages: 1 });

  // Quest-Fortschritt: alte Monatsquest zählt Nachrichten, die Wochenquest nur Tage
  await updateQuestProgress(user.id, "MESSAGES", 1);
  await updateQuestProgress(user.id, "MESSAGE_DAYS", 1);
}

/**
 * Periodischer Checkpoint für aktive Voice-Sessions.
 * Speichert Quest-Fortschritt + voiceMinutesTotal ohne Punkte zu vergeben.
 * Wird alle 5 Minuten für alle aktuell aktiven User aufgerufen.
 * @param discordId  Discord-ID des Users
 * @param minutes    Minuten SEIT dem letzten Checkpoint (Delta, kein Gesamt)
 */
export async function checkpointVoice(discordId: string, minutes: number) {
  if (minutes < 1) return;
  const user = await findUser(discordId);
  if (!user) return;

  const floored = Math.floor(minutes);
  await prisma.user.update({
    where: { id: user.id },
    data:  { voiceMinutesTotal: { increment: floored } },
  });
  await bumpYearActivity(user.id, { voiceMinutes: floored });

  await countVoice(user.id, floored);
  console.log(`  ⏱ Checkpoint ${user.name ?? user.username}: +${floored}min Voice`);
}

/**
 * Vollständige Voice-Session abrechnen (beim Verlassen des Kanals).
 * @param discordId         Discord-ID des Users
 * @param totalMinutes      Gesamtdauer der Session in Minuten
 * @param checkpointedMinutes Bereits via checkpointVoice gespeicherte Minuten (werden nicht doppelt gezählt)
 */
export async function trackVoice(
  discordId: string,
  totalMinutes: number,
  checkpointedMinutes = 0,
) {
  if (totalMinutes < 1) return;

  const user = await findUser(discordId);
  if (!user) {
    console.log(`  ⚠ trackVoice: kein User für Discord-ID ${discordId} gefunden`);
    return;
  }

  // Verbleibende Minuten (noch nicht per Checkpoint gespeichert)
  const remainingMinutes = Math.max(0, totalMinutes - checkpointedMinutes);
  const remainingFloored = Math.floor(remainingMinutes);

  // voiceMinutesTotal + Quest nur für die verbleibenden Minuten
  if (remainingFloored >= 1) {
    await prisma.user.update({
      where: { id: user.id },
      data:  { voiceMinutesTotal: { increment: remainingFloored } },
    });
    await bumpYearActivity(user.id, { voiceMinutes: remainingFloored });
    await countVoice(user.id, remainingFloored);
  }

  // Münzen je voller Stunde der GESAMTEN Session — höchstens 2 Stunden am Tag (Cap in lib/points.ts).
  // Einen Tages-Bonus gibt es seit 2026-12 nicht mehr.
  const fullHours = Math.min(DISCORD_VOICE_MAX_HOURS, Math.floor(totalMinutes / 60));
  for (let i = 0; i < fullHours; i++) {
    await awardPoints(user.id, "VOICE_HOUR");
  }

  console.log(`  🎙 ${discordId} (${user.name ?? user.username}): ${Math.round(totalMinutes)}min Voice (${checkpointedMinutes}min bereits gespeichert)`);
}

/** Platzhalter-User für ein Discord-Mitglied anlegen (wie der Admin-Mitglieder-Sync); beim ersten Login verschmilzt er mit dem OAuth-User. */
async function createStubUser(discordId: string, username: string, avatar?: string | null) {
  try {
    // Konto selbst gelöscht: erst ein eigener Login legt wieder eins an
    if (await isDeletedMember(discordId)) return null;
    const user = await prisma.user.create({ data: { discordId, username, name: username, image: avatar ?? null } });
    const account = await prisma.account.findUnique({ where: { provider_providerAccountId: { provider: "discord", providerAccountId: discordId } } });
    if (!account) await prisma.account.create({ data: { userId: user.id, type: "oauth", provider: "discord", providerAccountId: discordId } });
    return user;
  } catch {
    // Parallel angelegt (Sync-Knopf, Login) → den vorhandenen nehmen
    return findUser(discordId);
  }
}

export async function handleMemberJoin(discordId: string, username: string, avatar?: string | null) {
  await new Promise((r) => setTimeout(r, 5000));
  const user = await findUser(discordId);
  if (!user) {
    // Neues Mitglied ohne App-Konto: Platzhalter-User, damit es sofort in Ranglisten & Co. auftaucht (keine Willkommens-Punkte wie bisher)
    await createStubUser(discordId, username, avatar);
    return;
  }
  // Nicht am Punktestand festmachen: wer sein Guthaben im Shop leer kauft und den Server
  // neu betritt, hätte sonst erneut Willkommens-Punkte bekommen.
  if (await everAwarded(user.id, "FIRST_LOGIN")) return;
  await awardPoints(user.id, "FIRST_LOGIN");
  console.log(`🎉 Willkommens-Punkte für ${username}`);
}

/** Reaktionen geben seit 2026-12 keine Münzen mehr — bleibt als Einstiegspunkt für den Bot bestehen. */
export async function trackReaction(_authorDiscordId: string) {
  void _authorDiscordId;
}

export async function trackInvite(inviterDiscordId: string, newMemberUsername: string) {
  const user = await findUser(inviterDiscordId);
  if (!user) {
    console.log(`  ⚠ trackInvite: kein User für Inviter-ID ${inviterDiscordId} gefunden`);
    return;
  }
  await awardPoints(user.id, "INVITE_MEMBER");
  console.log(`👥 Invite-Punkte für ${user.username ?? user.name} (hat ${newMemberUsername} eingeladen)`);
}
