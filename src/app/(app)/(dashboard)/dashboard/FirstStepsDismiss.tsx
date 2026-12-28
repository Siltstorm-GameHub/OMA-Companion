"use client";

import { useState, type ReactNode } from "react";
import { X } from "@/components/icons";

/** Karte mit ✕: merkt sich das Wegklicken ein Jahr lang im Cookie `cookie` und verschwindet sofort */
export default function FirstStepsDismiss({ cookie, children }: { cookie: string; children: ReactNode }) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  return (
    <section aria-label="Erste Schritte" className="relative rounded-card border border-line bg-surface p-4 sm:p-5">
      {children}
      <button
        type="button"
        aria-label="Erste Schritte ausblenden"
        title="Ausblenden"
        onClick={() => {
          document.cookie = `${cookie}=1; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
          setHidden(true);
        }}
        className="absolute right-2 top-2 grid size-9 place-items-center rounded-control text-subtle transition-colors hover:bg-surface-2 hover:text-fg"
      >
        <X className="size-4" />
      </button>
    </section>
  );
}
