"use client";

import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import { LogOut } from "@/components/icons";
import RankedAvatar from "@/components/RankedAvatar";

/**
 * Rechts in der Kopfzeile: Profilbild + Name führen direkt zum eigenen Profil, daneben ein kleiner Abmelde-Knopf.
 * Am Handy nur das Profilbild (zu wenig Platz) — dort steht "Abmelden" in den Profil-Einstellungen (Konto & Daten).
 * Münzen-Verlauf: Klick auf die Münzen. WhatsApp-Community und "App installieren": Seitenleiste bzw. Community-Seite.
 */
export function UserMenu() {
  const { data: session } = useSession();
  const user = session?.user as { id?: string; name?: string | null; image?: string | null } | undefined;
  const name = user?.name ?? "?";

  return (
    <div className="flex items-center gap-1.5">
      <Link
        href="/profile"
        aria-label={`Mein Profil (${name})`}
        className="flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface p-1 hover:border-line-strong lg:pr-3.5"
      >
        <RankedAvatar userId={user?.id} src={user?.image} alt="" size={32} />
        <span className="hidden max-w-32 truncate text-sm font-semibold text-fg lg:inline">{name}</span>
      </Link>
      <button
        type="button"
        onClick={() => signOut()}
        title="Abmelden"
        aria-label="Abmelden"
        className="hidden size-9 place-items-center rounded-control text-subtle hover:bg-surface-2 hover:text-fg lg:grid"
      >
        <LogOut className="size-4" aria-hidden />
      </button>
    </div>
  );
}
