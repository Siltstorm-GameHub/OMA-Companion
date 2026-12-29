"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ComponentProps, MouseEvent, ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Users } from "@/components/icons";
import { Lock, X } from "@/components/icons";
import DiscordLoginButton from "@/components/DiscordLoginButton";
import { isGuestAllowedPath } from "@/lib/guest-access";

// Gemeinsamer Zustand für nicht eingeloggte Besucher: Banner, Modal und alle
// "gesperrten" Links/Buttons hängen daran. Für eingeloggte Nutzer ist der
// Provider inaktiv (isGuest = false) und alles verhält sich wie zuvor.

interface GateOptions {
  /** Ziel, das der Besucher eigentlich öffnen wollte — wird nach dem Login angesteuert. */
  href?: string;
  title?: string;
  message?: string;
}

interface GuestGateValue {
  isGuest: boolean;
  inviteUrl: string | null;
  openGate: (opts?: GateOptions) => void;
}

const GuestGateContext = createContext<GuestGateValue>({
  isGuest: false,
  inviteUrl: null,
  openGate: () => {},
});

export function useGuestGate() {
  return useContext(GuestGateContext);
}

export function GuestGateProvider({
  isGuest, inviteUrl, children,
}: { isGuest: boolean; inviteUrl: string | null; children: ReactNode }) {
  const [opts, setOpts] = useState<GateOptions | null>(null);
  const openGate = useCallback((o?: GateOptions) => setOpts(o ?? {}), []);
  const close = useCallback(() => setOpts(null), []);

  useEffect(() => {
    if (!opts) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [opts, close]);

  const value = useMemo(() => ({ isGuest, inviteUrl, openGate }), [isGuest, inviteUrl, openGate]);

  return (
    <GuestGateContext.Provider value={value}>
      {children}
      {isGuest && opts && <GateModal opts={opts} inviteUrl={inviteUrl} onClose={close} />}
    </GuestGateContext.Provider>
  );
}

export function DiscordJoinButton({ href, className }: { href: string; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className ?? "inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-bold text-primary-ink bg-primary hover:bg-primary-hover transition-colors"}
    >
      <Users className="w-4 h-4 shrink-0" />
      Discord beitreten
    </a>
  );
}

function GateModal({ opts, inviteUrl, onClose }: { opts: GateOptions; inviteUrl: string | null; onClose: () => void }) {
  const pathname = usePathname();
  const callbackUrl = opts.href && opts.href.startsWith("/") ? opts.href : (pathname || "/dashboard");

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center px-4"
      style={{ background: "rgba(4,8,8,0.72)",}}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="guest-gate-title"
    >
      <div
        className="relative w-full max-w-sm rounded-2xl p-6 text-center"
        style={{ background: "var(--nav-dropdown-bg, #0b0f0f)", border: "1px solid color-mix(in srgb, var(--color-primary) 25%, transparent)", boxShadow: "0 20px 60px rgba(0,0,0,0.6)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Schließen"
          className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 hover:text-white hover:bg-line transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-11 h-11 mx-auto rounded-full flex items-center justify-center"
          style={{ background: "rgba(244,63,94,0.12)", border: "1px solid rgba(244,63,94,0.25)" }}>
          <Lock className="w-5 h-5 text-primary-fg" />
        </div>
        <h2 id="guest-gate-title" className="mt-3 text-base font-bold text-white">
          {opts.title ?? "Nur für Mitglieder"}
        </h2>
        <p className="mt-1 text-sm text-gray-400">
          {opts.message ?? "Dafür brauchst du einen Platz auf unserem Discord-Server. So kommst du rein:"}
        </p>

        <ol className="mt-5 space-y-3 text-left">
          {inviteUrl && (
            <li className="flex items-start gap-3">
              <span className="mt-2 w-5 h-5 shrink-0 rounded-full bg-primary/15 border border-primary/30 text-xs font-bold text-primary-fg flex items-center justify-center">1</span>
              <div className="flex-1">
                <p className="text-xs text-gray-400 mb-1.5">Tritt dem OMA-Discord-Server bei</p>
                <DiscordJoinButton href={inviteUrl} className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-bold text-primary-ink bg-primary hover:bg-primary-hover transition-colors" />
              </div>
            </li>
          )}
          <li className="flex items-start gap-3">
            <span className="mt-2 w-5 h-5 shrink-0 rounded-full bg-[#5865F2]/15 border border-[#5865F2]/30 text-xs font-bold text-indigo-300 flex items-center justify-center">{inviteUrl ? "2" : "1"}</span>
            <div className="flex-1">
              <p className="text-xs text-gray-400 mb-1.5">{inviteUrl ? "Danach hier mit Discord anmelden" : "Melde dich mit Discord an"}</p>
              <DiscordLoginButton
                callbackUrl={callbackUrl}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-bold text-white bg-[#5865F2] hover:bg-[#4752c4] transition-colors disabled:opacity-60"
              />
            </div>
          </li>
        </ol>
      </div>
    </div>
  );
}

/**
 * Dauerhafter Hinweis für Gäste oben auf der Seite. Bewusst nicht mehr klebend — er verdeckte
 * beim Scrollen die klebenden Abschnitts-Überschriften (z. B. "Heute" auf der Events-Seite)
 * und die Seitenleiste/Kopfzeile bietet "Anmelden" ohnehin dauerhaft.
 */
export function GuestBanner() {
  const { isGuest, inviteUrl, openGate } = useGuestGate();
  const pathname = usePathname();
  // Auf der Übersicht (GuestWelcome) und auf „Wer wir sind“ stehen dieselben Knöpfe direkt auf der Seite
  if (!isGuest || pathname === "/dashboard" || pathname === "/wir") return null;

  return (
    <div
      className="mx-3 sm:mx-6 mb-3 lg:mb-4 rounded-card border border-primary/40 bg-surface shadow-card"
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 px-3.5 py-2.5">
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-semibold text-white leading-snug">Du siehst gerade nur die Vorschau</p>
          <p className="text-xs text-gray-400 leading-snug">
            Tritt dem Discord-Server bei und melde dich an, um Events, Quests, Shop &amp; mehr zu nutzen.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {inviteUrl && (
            <DiscordJoinButton
              href={inviteUrl}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-primary-ink bg-primary hover:bg-primary-hover transition-colors whitespace-nowrap"
            />
          )}
          <DiscordLoginButton
            callbackUrl="/dashboard"
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-[#5865F2] hover:bg-[#4752c4] transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            Anmelden
          </DiscordLoginButton>
          <button
            type="button"
            onClick={() => openGate({ title: "So kommst du rein", message: "Zwei kurze Schritte, dann steht dir alles offen:" })}
            className="hidden sm:inline text-xs text-gray-500 hover:text-primary-fg underline underline-offset-2 transition-colors whitespace-nowrap"
          >
            Wie geht das?
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Drop-in-Ersatz für `next/link`: Für Gäste öffnet ein Klick auf eine gesperrte
 * Seite das Beitritts-/Login-Modal statt eines harten Redirects auf /login.
 */
export function GateLink({ href, onClick, children, ...rest }: ComponentProps<typeof Link>) {
  const { isGuest, openGate } = useGuestGate();
  const target = typeof href === "string" ? href : href.pathname ?? "";

  function handleClick(e: MouseEvent<HTMLAnchorElement>) {
    onClick?.(e);
    if (e.defaultPrevented) return;
    if (isGuest && !isGuestAllowedPath(target)) {
      e.preventDefault();
      openGate({ href: target });
    }
  }

  return <Link href={href} onClick={handleClick} {...rest}>{children}</Link>;
}

/** Button-Variante für gesperrte Aktionen (z. B. Event-Anmeldung). */
export function GateButton({
  href, title, message, className, children,
}: GateOptions & { className?: string; children: ReactNode }) {
  const { openGate } = useGuestGate();
  return (
    <button type="button" className={className} onClick={() => openGate({ href, title, message })}>
      {children}
    </button>
  );
}

/** Fade-out + Hinweis unter einer für Gäste gekürzten Liste ("Alle Einträge nach Login"). */
export function GuestMoreCta({ message, className = "" }: { message: string; className?: string }) {
  const { isGuest, openGate } = useGuestGate();
  if (!isGuest) return null;
  return (
    <div className={`relative -mt-16 pt-16 text-center ${className}`}
      style={{ background: "linear-gradient(to bottom, transparent 0%, var(--bg-base, #0b0d12) 60%)" }}>
      <div className="inline-flex flex-col items-center gap-2 px-5 py-4 rounded-2xl"
        style={{ background: "rgba(6,20,18,0.85)", border: "1px solid color-mix(in srgb, var(--color-primary) 25%, transparent)" }}>
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Lock className="w-4 h-4 text-primary-fg" /> {message}
        </div>
        <button
          type="button"
          onClick={() => openGate({ title: "So kommst du rein", message: "Zwei kurze Schritte, dann steht dir alles offen:" })}
          className="px-4 py-2 rounded-lg text-sm font-bold text-primary-ink bg-primary hover:bg-primary-hover transition-colors"
        >
          Beitreten &amp; anmelden
        </button>
      </div>
    </div>
  );
}

/**
 * Willkommen für Gäste auf der Übersicht — ersetzt dort den allgemeinen Vorschau-Hinweis (GuestBanner), damit
 * oben nicht zwei Anmelde-Aufforderungen übereinander stehen. Beide Wege: Discord beitreten und Anmelden.
 */
export function GuestWelcome() {
  const { inviteUrl, openGate } = useGuestGate();
  return (
    <section aria-label="Willkommen" className="rounded-card border border-primary/40 bg-surface p-5 sm:p-6 shadow-card flex flex-col lg:flex-row lg:items-center gap-4">
      <div className="flex-1 min-w-0">
        <p className="text-[0.6875rem] font-bold uppercase tracking-[0.1em] text-primary-fg">Old Masters Allies</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold leading-tight text-fg">Zocken, Events, Community</h1>
        <p className="mt-1.5 text-sm text-muted">
          Du siehst gerade die Vorschau. {inviteUrl ? "Tritt dem Discord-Server bei und melde dich an" : "Melde dich mit Discord an"}, um bei Events mitzumachen, Punkte zu sammeln und in der Rangliste aufzusteigen.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {inviteUrl && (
          <DiscordJoinButton href={inviteUrl}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-control bg-primary px-4 text-sm font-bold text-primary-ink hover:bg-primary-hover transition-colors" />
        )}
        <DiscordLoginButton callbackUrl="/dashboard"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-[#5865F2] px-5 text-sm font-bold text-white hover:bg-[#4752c4] transition-colors disabled:opacity-60">
          Mit Discord anmelden
        </DiscordLoginButton>
        <button type="button" onClick={() => openGate({ title: "So kommst du rein", message: "Zwei kurze Schritte, dann steht dir alles offen:" })}
          className="min-h-11 px-2 text-sm text-subtle underline underline-offset-2 hover:text-primary-fg transition-colors">
          Wie geht das?
        </button>
        <Link href="/wir" className="inline-flex min-h-11 items-center px-2 text-sm text-subtle underline underline-offset-2 hover:text-primary-fg transition-colors">
          Wer wir sind
        </Link>
      </div>
    </section>
  );
}
