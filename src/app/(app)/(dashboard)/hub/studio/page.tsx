import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/roles";
import { Monitor } from "@/components/icons";
import { normalizeCode } from "@/lib/studio/auth";
import StudioConnect from "./StudioConnect";

export const metadata: Metadata = { title: "Studio-App | OMA Hub" };
export const dynamic = "force-dynamic";

/**
 * OMA Hub → Studio-App: Code aus der Desktop-App "OMA Hub Studio" bestätigen und verbundene Geräte verwalten.
 * Die App öffnet diese Seite mit ?code=… (siehe /api/studio/pair).
 */
export default async function HubStudioPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login?notice=login_required&callbackUrl=%2Fhub%2Fstudio");
  const { code } = await searchParams;
  // Mit Code aus der App: direkt anzeigen, welches Gerät sich verbinden möchte
  const norm = normalizeCode(code);
  const pending = norm
    ? await prisma.studioPairing.findUnique({ where: { code: norm }, select: { status: true, expiresAt: true, deviceName: true } })
    : null;
  const initialPreview = pending && pending.status === "pending" && pending.expiresAt > new Date() ? pending.deviceName : null;
  const devices = await prisma.studioDevice.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, createdAt: true, lastUsedAt: true },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-1">
        <div className="flex items-center gap-2 text-primary">
          <Monitor className="size-5" />
          <span className="text-xs font-semibold uppercase tracking-widest">OMA Hub Studio</span>
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-fg sm:text-3xl">App mit deinem Konto verbinden</h1>
        <p className="text-sm text-muted">
          Verbunden zeigt dir die Desktop-App deine Events und Matches, und du kannst Turnier-Ergebnisse samt Screenshot direkt aus dem Spiel melden.
        </p>
      </header>
      <StudioConnect
        initialCode={typeof code === "string" ? code.slice(0, 12) : ""}
        initialPreview={initialPreview}
        devices={devices.map((d) => ({ id: d.id, name: d.name, createdAt: d.createdAt.toISOString(), lastUsedAt: d.lastUsedAt?.toISOString() ?? null }))}
      />
    </div>
  );
}
