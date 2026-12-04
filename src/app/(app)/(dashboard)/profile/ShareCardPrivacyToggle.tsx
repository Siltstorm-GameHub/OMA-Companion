"use client";

import { useState } from "react";
import { toast } from "sonner";

/**
 * Einstellung für teilbare Bildkarten (lib/share-card): Erscheint der eigene Name samt Profilbild auf
 * Karten, die andere teilen (Podium, Teilnehmende, Pokalhalter)? Aus = dort steht "Mitglied".
 * Eigene Karten zeigen den Namen immer — die teilt man ja selbst.
 */
export default function ShareCardPrivacyToggle({ hidden: initHidden }: { hidden: boolean }) {
  const [visible, setVisible] = useState(!initHidden);
  const [saving, setSaving] = useState(false);

  async function toggle() {
    const next = !visible;
    setSaving(true);
    setVisible(next);
    const res = await fetch("/api/profile/share-privacy", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ visible: next }),
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) { setVisible(!next); toast.error("Speichern hat nicht geklappt"); return; }
    toast.success(next ? "Dein Name erscheint auf geteilten Karten" : "Auf Karten anderer stehst du jetzt als „Mitglied“");
  }

  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-surface p-4">
      <input type="checkbox" checked={visible} onChange={toggle} disabled={saving} className="mt-1 size-4 accent-[var(--color-primary)]" />
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-fg">Mein Name darf auf geteilten Bildkarten anderer erscheinen</span>
        <span className="mt-1 block text-xs text-muted">
          Wenn andere ein Ergebnis, ein Event oder einen Wanderpokal teilen (z. B. bei Instagram), stehen dort Namen und Profilbilder.
          Ausgeschaltet erscheinst du als „Mitglied“ ohne Bild. Deine eigenen Karten zeigen immer deinen Namen.
        </span>
      </span>
    </label>
  );
}
