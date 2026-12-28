// ============================================
// Belohnungen aus den Community-Spielen buchen (OMA Blocks, OMAgeddon)
// ============================================

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { COIN_PREFIX, RANK_PREFIX } from "@/lib/points";
import type { Reward } from "@/lib/reward-rules";

/** Bucht Münzen und/oder Rang-Punkte samt Eintrag im Verlauf, auf Wunsch als Teil einer laufenden Transaktion. */
export async function payReward(userId: string, reason: string, reward: Reward, tx?: Prisma.TransactionClient): Promise<void> {
  const { coins, rankPoints } = reward;
  if (coins <= 0 && rankPoints <= 0) return;
  const book = async (db: Prisma.TransactionClient) => {
    if (coins > 0) await db.pointTransaction.create({ data: { userId, amount: coins, reason: `${COIN_PREFIX} ${reason}` } });
    if (rankPoints > 0) await db.pointTransaction.create({ data: { userId, amount: rankPoints, reason: `${RANK_PREFIX} ${reason}` } });
    await db.user.update({ where: { id: userId }, data: { ...(coins > 0 && { points: { increment: coins } }), ...(rankPoints > 0 && { rankPoints: { increment: rankPoints } }) } });
  };
  await (tx ? book(tx) : prisma.$transaction(book));
}
