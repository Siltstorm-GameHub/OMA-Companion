"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

type Decision = "accept" | "reject";

/**
 * Speichern, das die Bestätigung für Events mit offenen Anfragen abschaltet: Der Server antwortet mit 409 und
 * `openRequests`, hier wird nachgefragt und noch einmal mit der Entscheidung gesendet.
 * `patch` gibt null zurück, wenn der Verwalter abbricht (nichts gespeichert).
 */
export function useSettleRequests() {
  const [ask, setAsk] = useState<{ count: number; resolve: (d: Decision | null) => void } | null>(null);

  async function patch(url: string, body: Record<string, unknown>): Promise<Response | null> {
    const send = (extra: Record<string, unknown> = {}) => fetch(url, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, ...extra }),
    });
    const res = await send();
    if (res.status !== 409) return res;
    const count = ((await res.clone().json().catch(() => null)) as { openRequests?: unknown } | null)?.openRequests;
    if (typeof count !== "number") return res;
    const decision = await new Promise<Decision | null>(resolve => setAsk({ count, resolve }));
    setAsk(null);
    return decision ? send({ openRequests: decision }) : null;
  }

  const settleElement = ask ? (
    <Modal open onClose={() => ask.resolve(null)} title={ask.count === 1 ? "Eine Anmeldung ist noch offen" : `${ask.count} Anmeldungen sind noch offen`}>
      <p className="text-sm text-muted">
        Mit dieser Änderung braucht es keine Bestätigung mehr. Was soll mit den offenen Anfragen passieren?
        Beim Annehmen kommen alle ins Event, ist es voll, auf die Warteliste.
      </p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" onClick={() => ask.resolve(null)}>Abbrechen</Button>
        <Button type="button" variant="secondary" onClick={() => ask.resolve("reject")}>Alle ablehnen</Button>
        <Button type="button" onClick={() => ask.resolve("accept")}>Alle annehmen</Button>
      </div>
    </Modal>
  ) : null;

  return { patch, settleElement };
}
