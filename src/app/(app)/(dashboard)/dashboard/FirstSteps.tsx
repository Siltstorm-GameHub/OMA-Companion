import Link from "next/link";
import { Check } from "@/components/icons";
import CoinIcon from "@/components/CoinIcon";
import { FIRST_STEPS_COOKIE, type FirstStepsView } from "@/lib/first-steps";
import FirstStepsDismiss from "./FirstStepsDismiss";

/** ALLYs Bild. Die Zeichnungen laden erst, wenn er wirklich auftritt */
async function allyPicture(stage: FirstStepsView["stage"]): Promise<string | null> {
  if (stage === "geheim") return null;
  if (stage === "echt") return (await import("@/components/omageddon/ally")).ALLY_WAVES;
  return (await import("@/components/omageddon/sprites")).spriteIcon("helfi");
}

/**
 * "Erste Schritte" für neue Mitglieder: vier Schritte bis zum ersten Event, sie haken sich von selbst ab
 * (lib/first-steps.ts). Ab Kapitel 2 von OMAgeddon begleitet ALLY die Karte, vorher steht sie ohne Figur da.
 * Bewusst eine Server-Komponente: ALLYs Texte und Bilder kommen so erst beim Mitglied an, wenn er dran ist.
 */
export default async function FirstSteps({ view }: { view: FirstStepsView }) {
  const ally = await allyPicture(view.stage);
  const done = view.steps.filter((s) => s.done).length;
  const next = view.steps.find((s) => !s.done)?.key;
  return (
    <FirstStepsDismiss cookie={FIRST_STEPS_COOKIE}>
      <div className="flex items-center gap-4 pr-9">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {ally && <img src={ally} alt="ALLY" className="h-20 w-auto shrink-0 sm:h-24" />}
        <div className="min-w-0">
          <h2 className="text-base font-extrabold text-fg">
            {view.finished ? "Dein erstes Event" : "Erste Schritte"}
            {!view.finished && <span className="ml-2 text-xs font-medium text-subtle tabular-nums">{done} von {view.steps.length} geschafft</span>}
          </h2>
          <p className="mt-0.5 text-sm text-muted">{view.message}</p>
        </div>
      </div>
      {!view.finished && (
        <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {view.steps.map((s, i) => {
            const body = (
              <>
                <span aria-hidden className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums ${s.done ? "bg-primary text-canvas" : "bg-surface-3 text-fg"}`}>
                  {s.done ? <Check className="size-4" /> : i + 1}
                </span>
                <span className="min-w-0">
                  <span className={`block text-sm font-bold ${s.done ? "text-muted" : "text-fg"}`}>{s.title}{s.done && <span className="sr-only"> (geschafft)</span>}</span>
                  {!s.done && <span className="mt-0.5 block text-xs leading-relaxed text-muted">{s.text}</span>}
                  {s.coins > 0 && <span className="mt-1 flex items-center gap-1 text-xs font-semibold text-coin tabular-nums">+{s.coins} <CoinIcon size={12} /></span>}
                </span>
              </>
            );
            const box = "flex h-full items-start gap-3 rounded-control border p-3";
            return (
              <li key={s.key}>
                {s.done
                  ? <div className={`${box} border-line`}>{body}</div>
                  : <Link href={s.href} className={`${box} transition-colors hover:border-line-strong hover:bg-surface-2 ${s.key === next ? "border-primary bg-primary-soft" : "border-line"}`}>{body}</Link>}
              </li>
            );
          })}
        </ol>
      )}
    </FirstStepsDismiss>
  );
}
