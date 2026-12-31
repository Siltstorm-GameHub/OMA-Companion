"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { SectionHeader } from "@/components/ui/SectionHeader";
import OfficeTipRow from "@/components/community/OfficeTipRow";
import { useOfficeTips } from "@/components/community/office-tips";
import { stashCompose } from "../compose";

const SHOWN = 3;

/** "Vorschläge für dich": höchstens drei auf einmal, der Rest auf Wunsch. */
export default function OfficeTips() {
  const { tips, failed, dismiss } = useOfficeTips({ seen: true });
  const [all, setAll] = useState(false);
  const router = useRouter();
  const hidden = (tips?.length ?? 0) - SHOWN;

  return (
    <section aria-label="Vorschläge für dich">
      <SectionHeader title="Vorschläge für dich" />
      {tips === null ? (
        <div className="space-y-2" aria-hidden>
          {Array.from({ length: SHOWN }, (_, i) => <div key={i} className="h-[3.75rem] animate-pulse rounded-control border border-line bg-surface-2" />)}
        </div>
      ) : tips.length === 0 ? (
        <p className="rounded-control border border-line bg-surface-2 p-4 text-sm text-muted">
          {failed ? "Die Vorschläge konnten gerade nicht geladen werden." : "Gerade gibt es keine Vorschläge. Teil einfach, was dir gefällt."}
        </p>
      ) : (
        <>
          <ul className="space-y-2">
            {(all ? tips : tips.slice(0, SHOWN)).map(t => (
              <OfficeTipRow key={t.key} tip={t} onDismiss={dismiss}
                onCompose={req => { stashCompose(req); router.push("/community-board?neu=1"); }} />
            ))}
          </ul>
          {hidden > 0 && (
            <button type="button" onClick={() => setAll(v => !v)} aria-expanded={all}
              className="mt-1 min-h-10 text-sm font-semibold text-primary-fg transition-colors hover:text-fg">
              {all ? "Weniger anzeigen" : `${hidden} ${hidden === 1 ? "weiteren Vorschlag" : "weitere Vorschläge"} anzeigen`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
