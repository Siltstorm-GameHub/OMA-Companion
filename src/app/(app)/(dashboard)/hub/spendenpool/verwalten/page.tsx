import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireRight } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import PoolManager from "./PoolManager";

export const metadata: Metadata = { title: "Spendenpool verwalten | OMA Hub" };

/** OMA Hub → Spendenpool → Verwalten (nur Kassenwart und Admins). Nur hier stehen Beträge je Person. */
export default async function SpendenpoolVerwaltenPage() {
  await requireRight("treasurer");

  const [donations, users, expenses, ideas, fixedCosts] = await Promise.all([
    prisma.donation.findMany({
      include: { user: { select: { id: true, name: true, image: true } } },
      orderBy: [{ year: "desc" }, { month: "desc" }, { createdAt: "desc" }],
    }),
    prisma.user.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, image: true },
    }),
    prisma.poolExpense.findMany({ orderBy: { date: "desc" } }),
    prisma.poolIdea.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.poolFixedCost.findMany({ orderBy: { nextDueAt: "asc" } }),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link href="/hub" className="inline-flex min-h-9 items-center gap-1 text-sm text-muted hover:text-fg"><ChevronLeft className="size-4" /> Spendenpool</Link>
      <PageHeader title="Spendenpool verwalten" description="Spenden und Ausgaben eintragen, laufende Kosten und Ziele pflegen. Wer wie viel gegeben hat, sehen nur Kassenwart und Admins." />
      <PoolManager donations={donations} users={users} expenses={expenses} ideas={ideas} fixedCosts={fixedCosts} />
    </div>
  );
}
