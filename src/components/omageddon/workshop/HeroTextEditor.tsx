"use client";
// OMAgeddon-Werkstatt — Beschreibungen der Figuren, hinter denen echte User stehen, mit Vorschau wie im Spiel

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, TriangleAlert, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { HEROES, type HeroId } from "@/lib/omageddon/data";
import { defaultHeroText, HERO_TEXT_LIMITS, heroText, USER_HEROES, type HeroText, type HeroTexts } from "@/lib/omageddon/hero-texts";
import { useBackGuard } from "@/lib/useBackGuard";
import { heroIcon, spriteIcon } from "../sprites";
import { SPEECH, TITLE } from "../StageFrame";
import { HIDDEN, statText } from "../ui";
import { send } from "./api";
import { Ask, BOX, GO, HINT, PILL, Shell, Stage, TextArea, tile, Title, type Question } from "./shell";

const FIELDS: [keyof HeroText, string, string][] = [
  ["text", "Startbildschirm", "Steht unter der Figur, wenn man sie auswählt."],
  ["lore", "Kodex", "Stellt die Figur im Kodex vor. Schreib am besten auch, was sie im Spiel kann."],
  ["note", "Bemerkung im Kodex", "Der kurze Spruch am Ende des Eintrags."],
];
const same = (a: HeroText, b: HeroText) => FIELDS.every(([k]) => a[k] === b[k]);
const all = (texts: HeroTexts) => Object.fromEntries(USER_HEROES.map((id) => [id, heroText(id, texts)])) as Record<HeroId, HeroText>;

export default function HeroTextEditor({ texts }: { texts: HeroTexts }) {
  const [saved, setSaved] = useState(() => all(texts)), [now, setNow] = useState(saved), [id, setId] = useState<HeroId>(USER_HEROES[0]), [busy, setBusy] = useState(false);
  const [start, setStart] = useState(false), [asking, setAsking] = useState<Question | null>(null);
  const router = useRouter();
  const mine = now[id], base = defaultHeroText(id), hero = HEROES[id], open = USER_HEROES.filter((h) => !same(now[h], saved[h])), dirty = open.length > 0;
  useBackGuard(dirty, () => "Nochmal zurück verwirft deine Änderungen.");
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const back = () => router.push("/games/omageddon/workshop");
  const save = async () => {
    setBusy(true);
    const r = await send<{ texts: HeroTexts }>("PATCH", { id, ...mine }, "heroes");
    setBusy(false);
    if (!r) return;
    const next = heroText(id, r.texts);
    setSaved((old) => ({ ...old, [id]: next }));
    setNow((old) => ({ ...old, [id]: next }));
    toast.success(`Beschreibung von ${hero.name} gespeichert.`);
  };
  return (
    <Shell label="User-Figuren" room="garten" overlay={asking && <Ask q={asking} onClose={() => setAsking(null)} />}>
      <header className="grid shrink-0 grid-cols-[auto_1fr] items-center gap-3 split:grid-cols-[1fr_auto_1fr]">
        <button type="button" aria-label="Zurück zur Werkstatt" className={`${PILL} justify-self-start`} onClick={() => (dirty ? setAsking({ title: "Ohne Speichern gehen?", text: `Deine Änderungen an ${open.map((h) => HEROES[h].name).join(" und ")} gehen verloren.`, yes: "Verwerfen", danger: true, onYes: back }) : back())}><ArrowLeft size={18} aria-hidden /><span className="max-lg:hidden">Werkstatt</span></button>
        <Title className="text-[1.7rem] lg:text-5xl short:text-2xl">User-Figuren</Title>
      </header>
      <div className="grid min-h-0 grow auto-rows-max content-start gap-3 split:auto-rows-fr overflow-y-auto px-0.5 pb-1 split:grid-cols-[7.5rem_minmax(0,1fr)_minmax(0,1fr)] split:content-stretch split:overflow-hidden">
        <div role="group" aria-label="Figur" className="grid auto-rows-min grid-cols-3 gap-2.5 p-1.5 split:grid-cols-1 split:overflow-y-auto">
          {USER_HEROES.map((h) => (
            <button key={h} type="button" aria-pressed={h === id} disabled={busy} onClick={() => setId(h)} className={`${tile(h === id)} h-20 gap-1 text-xs lg:h-27 lg:text-sm`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={heroIcon("normal", h)} alt="" className="h-11 object-contain lg:h-16" />{HEROES[h].name}
              {open.includes(h) && <span title="Nicht gespeichert" className="absolute -right-1 -top-1 size-3.5 rounded-full bg-coin shadow"><span className="sr-only">nicht gespeichert</span></span>}
            </button>
          ))}
        </div>
        <Stage room="garten" label="Vorschau" className="flex flex-col items-center justify-center p-3 text-center split:order-last lg:p-6">
          <p className="text-xs font-bold text-white/85">{start ? "So steht es auf dem Startbildschirm" : "So steht es im Kodex"}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={heroIcon("normal", id)} alt="" className="my-2 h-24 object-contain drop-shadow-[0_10px_10px_#000b] lg:h-[26dvh] short:h-20" />
          <h2 className={`text-3xl lg:text-4xl short:text-xl ${TITLE}`}>{hero.name}</h2>
          <p className="mt-2 max-w-md font-semibold leading-snug [overflow-wrap:anywhere] [text-shadow:0_1px_4px_#000] max-lg:text-sm">{(start ? mine.text : mine.lore) || base[start ? "text" : "lore"]}</p>
          {!start && (
            <p className="mt-3 flex items-end gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={spriteIcon("helfi")} alt="" className={`h-9 ${HIDDEN}`} /><span className={`${SPEECH} text-left`}>„{mine.note || base.note}“</span>
            </p>
          )}
        </Stage>
        <section aria-label={hero.name} className={`${BOX} flex flex-col gap-4 split:min-h-0 split:overflow-y-auto`}>
          {FIELDS.map(([k, label, hint]) => <TextArea key={k} label={label} hint={hint} max={HERO_TEXT_LIMITS[k]} placeholder={base[k]} disabled={busy} value={mine[k]} onFocus={() => setStart(k === "text")} onChange={(e) => setNow((old) => ({ ...old, [id]: { ...old[id], [k]: e.target.value } }))} />)}
          <p className={HINT}>Bleibt fest: {hero.trait} {statText(hero.stats)}</p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={GO} disabled={busy || same(mine, saved[id])} onClick={() => void save()}>{busy ? "Speichert …" : "Speichern"}</button>
            {!same(mine, base) && <button type="button" className={PILL} disabled={busy} onClick={() => setNow((old) => ({ ...old, [id]: base }))}><Undo2 size={16} aria-hidden /> Ursprünglicher Text</button>}
          </div>
          {same(mine, saved[id]) ? <p className={HINT}>Gespeicherte Änderungen sehen alle sofort.</p> : <p className="flex items-start gap-1.5 text-sm font-bold text-coin"><TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden /> Nicht gespeichert</p>}
        </section>
      </div>
    </Shell>
  );
}
