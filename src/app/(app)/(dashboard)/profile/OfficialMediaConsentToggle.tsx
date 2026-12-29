"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";

/**
 * Freiwillige Einwilligung (User.officialMediaConsentAt): Name, Profilbild und Clips dürfen in OMA Stories auf den
 * offiziellen Kanälen der Community erscheinen. Standard aus — ohne Zustimmung kommt niemand namentlich vor.
 */
export default function OfficialMediaConsentToggle({ granted }: { granted: boolean }) {
  const [on, setOn] = useState(granted);
  const [saving, setSaving] = useState(false);

  async function toggle() {
    const next = !on;
    setSaving(true);
    setOn(next);
    const res = await fetch("/api/profile/official-media", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ granted: next }),
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) { setOn(!next); toast.error("Speichern hat nicht geklappt"); return; }
    toast.success(next ? "Danke! Du darfst in unseren Stories vorkommen" : "Zurückgezogen. In neuen Stories kommst du nicht mehr vor");
  }

  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-surface p-4">
      <input type="checkbox" checked={on} onChange={toggle} disabled={saving} className="mt-1 size-4 accent-[var(--color-primary)]" />
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-fg">Ich darf auf den offiziellen OMA-Kanälen vorkommen</span>
        <span className="mt-1 block text-xs text-muted">
          Das Team stellt die Community auf der Seite <Link href="/wir" className="underline underline-offset-2 hover:text-fg">Wer wir sind</Link>, bei
          Instagram, TikTok, YouTube und Twitch vor. Mit deinem Haken dürfen dort dein Anzeigename, dein Profilbild und deine Clips erscheinen.
          Das ist freiwillig, und du kannst es jederzeit wieder ausschalten. Für bereits hochgeladene Beiträge melde dich beim Team.
        </span>
      </span>
    </label>
  );
}
