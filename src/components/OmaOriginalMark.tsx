/** Trägt der Titel "OMA" schon am Anfang (z. B. "OMA Turnier Night")? Dann kein zweiter Vorsatz. */
export function titleHasOmaPrefix(title: string): boolean {
  return /^\s*oma\b/i.test(title);
}

/** Vorsatz "OMA" vor dem Titel eines Originals — klein, gesperrt, in Teal (wie in der Wortmarke). */
export function OmaTitlePrefix({ title, className = "" }: { title: string; className?: string }) {
  if (titleHasOmaPrefix(title)) return null;
  return (
    <span className={`font-semibold tracking-[0.18em] text-primary-fg text-[0.68em] align-[0.12em] mr-[0.4em] ${className}`}>OMA</span>
  );
}
