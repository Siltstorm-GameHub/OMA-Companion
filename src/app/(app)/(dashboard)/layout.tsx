import { Suspense } from "react";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { isLinkPreviewBot } from "@/lib/link-preview-bots";
import { prisma } from "@/lib/prisma";
import { getBerlinDateParts } from "@/lib/time";
import DashboardChrome from "./DashboardChrome";
import PartnerFooter from "@/components/PartnerFooter";
import { isGuestAllowedPath } from "@/lib/guest-access";
import type { SupportGlobal } from "@/components/shell/Sidebar";
import { getSupportProgress } from "@/lib/support-progress";
import WanderpokalMoment from "@/components/WanderpokalMoment";
import { loadWanderpokalMoments } from "@/lib/wanderpokal-moment";

/** Übergabe-Moment (gewonnener/verlorener Wanderpokal) — lädt neben der Seite, blockiert sie nicht. */
async function WanderpokalMomentGate({ userId }: { userId: string }) {
  const moments = await loadWanderpokalMoments(userId).catch(() => []);
  return moments.length ? <WanderpokalMoment moments={moments} /> : null;
}


export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const pathnameHdr = (await headers()).get("x-pathname") ?? "";
  if (!session) {
    // redirect() macht aus der gesamten Antwort eine reine HTTP-Weiterleitung
    // ohne Body — die dynamischen Meta-Tags der jeweiligen Seite
    // (generateMetadata, z.B. Event-Titel/-Bild für Discord-Linkvorschauen)
    // kommen dann nie an.
    //
    // Für bekannte Link-Vorschau-Bots lassen wir den Redirect deshalb weg und
    // rendern direkt {children} — ohne die Chrome und Datenabfragen unten, die
    // eine echte Session voraussetzen. Wichtig: {children} wird von Next.js
    // unabhängig davon ausgeführt, ob dieses Layout es einbaut (kein Weg, das
    // hier zu unterbinden) — die betroffenen Seiten (tournament/[id],
    // leaderboard, profile/[id]) prüfen deshalb selbst auf eine fehlende
    // Session und zeigen dann BotPreviewShell statt echter Daten. Da nur
    // verifizierte Bots ohne redirect() bis hierher kommen, reicht dort ein
    // einfaches "keine Session? → Platzhalter" ohne erneute UA-Prüfung.
    const ua = (await headers()).get("user-agent");
    if (isLinkPreviewBot(ua)) return <>{children}</>;

    // Echte (nicht eingeloggte) Besucher dürfen ein paar Übersichtsseiten sehen —
    // die Seiten selbst blenden dort Inhalte aus/hinter Login-Overlays, alles
    // andere (Profil, Quests, Server, Turnier-Detail, …) bleibt hinter dem Login.
    const isGuestAllowed = isGuestAllowedPath(pathnameHdr);
    // Nach dem Login samt Query zurück (z. B. ?code=… beim Verbinden der Studio-App)
    const back = pathnameHdr ? pathnameHdr + ((await headers()).get("x-search") ?? "") : "/dashboard";
    if (!isGuestAllowed) redirect(`/login?notice=login_required&callbackUrl=${encodeURIComponent(back)}`);
  }

  // Früher lag hier das News-Laufband mit eigenen Abfragen. Seine Inhalte stehen jetzt auf der
  // Übersicht (Bühne, Community-Ziel, Quests, Rangliste mit Wanderpokal) und in der Kopfzeile (Münzen).
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const { year, month } = getBerlinDateParts();
  const [global, donor] = await Promise.all([
    getSupportProgress().catch((): SupportGlobal => ({ progress: null, supportersThisMonth: 0, latestDone: null })),
    // Hat die angemeldete Person im aktuellen Monat gespendet? → Dank statt Aufforderung in der Support-Karte
    userId ? prisma.donation.count({ where: { userId, year, month } }).then(n => n > 0).catch(() => false) : Promise.resolve(false),
  ]);
  const support = { ...global, donor };

  return (
    <DashboardChrome
      partnerFooter={<PartnerFooter />}
      isGuest={!session}
      inviteUrl={process.env.DISCORD_INVITE_URL ?? null}
      support={support}
    >
      {children}
      {userId && <Suspense fallback={null}><WanderpokalMomentGate userId={userId} /></Suspense>}
    </DashboardChrome>
  );
}
