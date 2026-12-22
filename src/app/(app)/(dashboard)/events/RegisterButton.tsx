"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, ExternalLink, X, Clock } from "@/components/icons";
import { toast } from "sonner";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import RegistrationRequestDialog, { type RequestStatus } from "@/components/events/RegistrationRequestDialog";

/**
 * Anmelde-Knopf für Karten und Eventseite. Abmelden fragt vorher nach. Ist das Event voll, gibt es (wenn
 * `waitlist` gesetzt ist, z.B. auf der Eventseite) die Warteliste, sonst einen Link dorthin (`waitlistHref`).
 * `canUnregister = false`: Event läuft schon → "Dabei" ohne Abmelden.
 * Verlangt das Event eine Bestätigung, antwortet der Server mit dem Grund "approval" — dann öffnet sich das
 * Anfrage-Fenster. `request` zeigt den Stand einer schon gestellten Anfrage.
 */
export default function RegisterButton({
  eventId,
  isRegistered,
  isFull,
  discordEventUrl,
  joinLabel = "Anmelden",
  coins,
  canUnregister = true,
  waitlist,
  waitlistHref,
  checkIn = false,
  spectatorSwitch = false,
  gated = false,
  request = null,
}: {
  eventId: string;
  isRegistered: boolean;
  isFull: boolean;
  discordEventUrl?: string | null;
  /** Beschriftung des Anmelde-Knopfs, z.B. "Einsteigen" bei Zeitraum-Events */
  joinLabel?: string;
  /** Teilnahme-Münzen — als Hinweis "+X nach dem Event" nach der Anmeldung */
  coins?: number;
  /** false = Event läuft schon, Abmelden geht nicht mehr */
  canUnregister?: boolean;
  /** Warteliste direkt hier bedienen: position = eigener Platz (null = nicht auf der Liste) */
  waitlist?: { position: number | null } | null;
  /** Ohne `waitlist`: Link zur Eventseite mit Warteliste */
  waitlistHref?: string;
  /** Event hat Check-in: nach der Anmeldung an "Bin bereit" erinnern */
  checkIn?: boolean;
  /** Zuschauer erlaubt: angemeldete Spieler können auf "Lieber zuschauen" wechseln (Platz wird frei) */
  spectatorSwitch?: boolean;
  /** Event verlangt eine Bestätigung — dann nicht vorab "Dabei" anzeigen */
  gated?: boolean;
  /** Stand der eigenen Anfrage (offen oder abgelehnt), sonst null */
  request?: RequestStatus | null;
}) {
  const [loading, setLoading]               = useState(false);
  const [registered, setRegistered]         = useState(isRegistered);
  const [justRegistered, setJustRegistered] = useState(false);
  const [burst, setBurst]                   = useState(0);
  const [waitPos, setWaitPos]               = useState<number | null>(waitlist?.position ?? null);
  const [ownRequest, setOwnRequest]         = useState<RequestStatus | null>(request);
  const [requestOpen, setRequestOpen]       = useState(false);
  const router = useRouter();
  const { confirm, ConfirmDialogElement } = useConfirm();

  async function handleClick() {
    if (isFull && !registered) return;
    const wasRegistered = registered;
    if (wasRegistered && !(await confirm({
      title: "Abmelden?",
      description: "Dein Platz wird frei und kann an die Warteliste gehen. Du kannst dich danach wieder anmelden, solange noch Platz ist.",
      confirmLabel: "Abmelden",
      variant: "danger",
    }))) return;
    // Optimistisch: Zustand sofort umschalten, bei Fehler zurückdrehen. Mit Bestätigung erst nach der Antwort.
    const markDone = () => {
      setRegistered(!wasRegistered);
      setJustRegistered(!wasRegistered);
      if (!wasRegistered) setBurst(b => b + 1);
    };
    const optimistic = wasRegistered || !gated;
    if (optimistic) markDone();
    setLoading(true);
    try {
      const res = await fetch(`/api/events/${eventId}/register`, { method: wasRegistered ? "DELETE" : "POST" });

      if (res.ok) {
        if (!optimistic) markDone();
        if (!wasRegistered) {
          const hints = [
            checkIn ? "Melde dich ab 30 Min. vor Start mit „Bin bereit“, sonst wirst du nicht ausgelost." : null,
            discordEventUrl ? "Melde dich auch auf Discord an, dann bekommst du die Erinnerung." : null,
          ].filter(Boolean).join(" ");
          toast.success("Angemeldet", {
            description: hints || undefined,
            action: discordEventUrl
              ? { label: "Discord öffnen", onClick: () => window.open(discordEventUrl, "_blank") }
              : undefined,
          });
        } else {
          toast("Abgemeldet", { icon: <X className="w-4 h-4 text-gray-400" /> });
        }
      } else {
        setRegistered(wasRegistered);
        setJustRegistered(false);
        const err = await res.json().catch(() => ({}));
        if ((err as { reason?: string }).reason === "approval") { setRequestOpen(true); return; }
        toast.error("Das hat nicht geklappt", {
          description: (err as { error?: string }).error ?? "Versuch es gleich noch mal.",
        });
      }
      router.refresh();
    } catch {
      setRegistered(wasRegistered);
      setJustRegistered(false);
      toast.error("Keine Verbindung", { description: "Versuch es gleich noch mal." });
    } finally {
      setLoading(false);
    }
  }

  /** Spieler → Zuschauer: Platz wird frei (Warteliste rückt nach), man bleibt als Zuschauer dabei */
  async function switchToSpectator() {
    if (!(await confirm({
      title: "Lieber zuschauen?",
      description: "Dein Spielerplatz wird frei und kann an die Warteliste gehen. Du bleibst als Zuschauer dabei.",
      confirmLabel: "Zuschauer werden",
    }))) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/events/${eventId}/register`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: "spectator" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error((data as { error?: string }).error ?? "Das hat nicht geklappt"); return; }
      toast.success("Du schaust jetzt zu", { description: "Dein Spielerplatz ist frei." });
      router.refresh();
    } catch {
      toast.error("Keine Verbindung", { description: "Versuch es gleich noch mal." });
    } finally {
      setLoading(false);
    }
  }

  async function toggleWaitlist() {
    setLoading(true);
    try {
      const on = waitPos !== null;
      const res = await fetch(`/api/events/${eventId}/waitlist`, { method: on ? "DELETE" : "POST" });
      const data = await res.json().catch(() => ({}));
      if ((data as { reason?: string }).reason === "approval") { setRequestOpen(true); return; }
      if (!res.ok) { toast.error((data as { error?: string }).error ?? "Das hat nicht geklappt"); return; }
      if (on) { setWaitPos(null); toast("Von der Warteliste genommen"); }
      else {
        const pos = (data as { position?: number }).position ?? 1;
        setWaitPos(pos);
        toast.success(`Auf der Warteliste (Platz ${pos})`, { description: "Wird ein Platz frei, rückst du automatisch nach und bekommst eine Meldung." });
      }
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  const requestDialog = requestOpen ? (
    <RegistrationRequestDialog eventId={eventId} onClose={() => setRequestOpen(false)}
      onChanged={s => { setOwnRequest(s); router.refresh(); }} />
  ) : null;

  // Anfrage gestellt: Stand zeigen, Klick öffnet sie (ergänzen, zurückziehen, Grund lesen)
  if (ownRequest && !registered && waitPos === null) {
    return (
      <>
        <button type="button" onClick={() => setRequestOpen(true)}
          className={`inline-flex min-h-9 items-center gap-1.5 rounded-control border px-3.5 text-sm font-bold transition-colors max-lg:min-h-10 ${
            ownRequest === "rejected" ? "border-line bg-surface-2 text-muted hover:text-fg" : "border-warning/30 bg-warning-soft text-warning hover:border-warning/60"
          }`}>
          {ownRequest === "rejected" ? <X className="size-3.5" /> : <Clock className="size-3.5" />}
          {ownRequest === "pending" ? "Wartet auf Bestätigung" : ownRequest === "needs_proof" ? "Angaben fehlen noch" : "Abgelehnt"}
        </button>
        {requestDialog}
      </>
    );
  }

  // Event läuft schon: angemeldet, aber nicht mehr abmeldbar
  if (registered && !canUnregister) {
    return (
      <span className="inline-flex min-h-9 items-center gap-1.5 text-sm px-3.5 rounded-control font-bold bg-primary-soft text-primary-fg border border-primary/30"
        title="Das Event läuft schon. Abmelden geht nicht mehr, sag dem Veranstalter Bescheid.">
        <Check className="w-3 h-3" /> Dabei
      </span>
    );
  }

  if (isFull && !registered) {
    if (waitlist !== undefined && waitlist !== null) {
      return (
        <>
          <button type="button" onClick={toggleWaitlist} disabled={loading}
            className={`inline-flex min-h-9 items-center gap-1.5 text-sm px-3.5 rounded-control font-bold border transition-colors disabled:opacity-70 ${
              waitPos !== null
                ? "bg-warning-soft text-warning border-warning/30 hover:bg-danger-soft hover:text-danger hover:border-danger/30"
                : "bg-surface-2 text-fg border-line-strong hover:bg-surface-3"
            } max-lg:min-h-10`}>
            {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Clock className="w-3 h-3" />}
            {waitPos !== null ? `Warteliste · Platz ${waitPos}` : gated ? "Voll · trotzdem anfragen" : "Voll · auf die Warteliste"}
          </button>
          {ConfirmDialogElement}
          {requestDialog}
        </>
      );
    }
    return waitlistHref ? (
      <Link href={waitlistHref} className="inline-flex min-h-9 items-center text-sm font-semibold px-3.5 rounded-control bg-surface-2 text-muted border border-line hover:text-fg max-lg:min-h-10">
        Voll · Warteliste
      </Link>
    ) : (
      <span className="inline-flex min-h-9 items-center text-sm font-semibold px-3.5 rounded-control bg-surface-2 text-subtle border border-line">
        Voll
      </span>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <span className="relative inline-flex">
        <button
          onClick={handleClick}
          disabled={loading}
          aria-pressed={registered}
          className={`flex min-h-9 items-center gap-1.5 text-sm px-3.5 rounded-control font-bold transition-all active:scale-95 ${
            registered
              ? "bg-primary-soft text-primary-fg hover:bg-danger-soft hover:text-danger border border-primary/30 hover:border-danger/30"
              : "bg-primary hover:bg-primary-hover text-primary-ink"
          } disabled:opacity-70 max-lg:min-h-10`}
        >
          {registered ? (
            <><Check className="w-3 h-3" /> Dabei</>
          ) : (
            <>{loading && <Loader2 className="w-3 h-3 animate-spin" />}{joinLabel}</>
          )}
        </button>
        {burst > 0 && !!coins && registered && (
          <span key={burst} aria-hidden="true"
            className="pointer-events-none absolute -top-1 left-1/2 whitespace-nowrap text-xs font-bold text-amber-400 value-delta-pop">
            +{coins} nach dem Event
          </span>
        )}
      </span>

      {registered && spectatorSwitch && !justRegistered && (
        <button type="button" onClick={switchToSpectator} disabled={loading}
          className="text-xs text-gray-500 hover:text-gray-300 disabled:opacity-50">
          Lieber zuschauen
        </button>
      )}
      {justRegistered && checkIn && (
        <span className="text-xs text-amber-300/90">Check-in: ab 30 Min. vor Start „Bin bereit“ drücken.</span>
      )}
      {justRegistered && !!coins && (
        <span className="text-xs text-gray-500">Die Münzen gibt es nach dem Event, wenn du dabei warst.</span>
      )}
      {justRegistered && discordEventUrl && (
        <a
          href={discordEventUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-xs font-semibold text-primary-fg hover:text-fg transition-colors whitespace-nowrap"
        >
          <ExternalLink className="w-3 h-3" />
          Auf Discord anmelden
        </a>
      )}
      {ConfirmDialogElement}
      {requestDialog}
    </div>
  );
}
