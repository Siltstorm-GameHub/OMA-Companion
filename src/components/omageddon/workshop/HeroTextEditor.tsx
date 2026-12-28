"use client";
// OMAgeddon-Workshop — Beschreibungen der Figuren, hinter denen echte User stehen

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Input";
import { HEROES, type HeroId } from "@/lib/omageddon/data";
import { defaultHeroText, HERO_TEXT_LIMITS, heroText, USER_HEROES, type HeroText, type HeroTexts } from "@/lib/omageddon/hero-texts";
import { heroIcon } from "../sprites";
import { statText } from "../ui";
import { send } from "./api";

const FIELDS: [keyof HeroText, string, string][] = [
  ["text", "Startbildschirm", "Steht unter der Figur, wenn man sie auswählt."],
  ["lore", "Kodex", "Stellt die Figur im Kodex vor. Schreib am besten auch, was sie im Spiel kann."],
  ["note", "Bemerkung im Kodex", "Der kurze Spruch am Ende des Eintrags."],
];

export default function HeroTextEditor({ texts }: { texts: HeroTexts }) {
  return <div className="space-y-4">{USER_HEROES.map((id) => <HeroForm key={id} id={id} start={heroText(id, texts)} />)}</div>;
}

function HeroForm({ id, start }: { id: HeroId; start: HeroText }) {
  const [saved, setSaved] = useState(start), [now, setNow] = useState(start), [busy, setBusy] = useState(false);
  const base = defaultHeroText(id), hero = HEROES[id];
  const same = (a: HeroText, b: HeroText) => FIELDS.every(([k]) => a[k] === b[k]);
  const save = async () => {
    setBusy(true);
    const r = await send<{ texts: HeroTexts }>("PATCH", { id, ...now }, "heroes");
    setBusy(false);
    if (!r) return;
    const next = heroText(id, r.texts);
    setSaved(next);
    setNow(next);
    toast.success(`Beschreibung von ${hero.name} gespeichert.`);
  };
  return (
    <section aria-label={hero.name} className="space-y-4 rounded-card border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={heroIcon("normal", id)} alt="" className="h-16 w-16 shrink-0 object-contain" />
        <div className="min-w-0"><h2 className="font-bold text-fg">{hero.name}</h2><p className="text-xs text-muted">Bleibt fest: {hero.trait} {statText(hero.stats)}</p></div>
      </div>
      {FIELDS.map(([k, label, hint]) => (
        <Textarea key={k} label={label} hint={`${hint} ${now[k].length} von ${HERO_TEXT_LIMITS[k]} Zeichen`} rows={k === "lore" ? 3 : 2} maxLength={HERO_TEXT_LIMITS[k]} placeholder={base[k]} disabled={busy} value={now[k]} onChange={(e) => setNow((old) => ({ ...old, [k]: e.target.value }))} />
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <Button loading={busy} disabled={same(now, saved)} onClick={() => void save()}>Speichern</Button>
        {!same(now, base) && <Button variant="ghost" disabled={busy} onClick={() => setNow(base)}>Ursprünglichen Text einsetzen</Button>}
        {!same(now, saved) && <p className="text-xs text-muted">Nicht gespeichert</p>}
      </div>
    </section>
  );
}
