// ============================================
// OMAgeddon — Gast des Tages am Küchentisch
// ============================================
// Jeder Wochentag hat seinen Gast, der Wochenlauf einen für die ganze Woche (weekly.ts). Hier stehen nur die Texte;
// was die Angebote bewirken, steht in engine.ts (takeVisit), die Werte in data.ts (GUEST).

import { NO_NAME, type AllyStage } from "./ally-stage";
import { GUEST, ITEM_BY_ID, RARITIES, WEAPONS, type GuestId } from "./data";
import type { OmageddonEngine } from "./engine";

export interface GuestDef {
  name: string;
  /** Angebot, kurz */
  offer: string;
  rule: string;
  button: string;
  /** Sucht man erst eine Waffe oder einen Gegenstand aus? */
  pick?: "weapon" | "item";
  /** Ein Spruch je Besuch */
  says: [string, string, string];
  thanks: string;
}

export const GUEST_IDS: GuestId[] = GUEST.all;

export const GUESTS: Record<GuestId, GuestDef> = {
  guenther: {
    name: "Postbote Günther", offer: "Überraschungspaket: mindestens ein Sonntagsstück", rule: "Was drin ist, siehst du erst nach dem Kauf.", button: "Annehmen",
    says: ["Paket für die Nachbarn. Aber die sind nie da, also …", "Schon wieder ein Paket! Unterschreiben musst du nicht.", "Das hier klappert verdächtig. Willst du es haben?"],
    thanks: "Gern geschehen. Von mir hast du das aber nicht!",
  },
  weber: {
    name: "Dr. Weber", offer: `+${GUEST.hp} Leben, dafür −${GUEST.damage} % Schaden`, rule: "Kostet keine Münzen.", button: "Rezept einlösen",
    says: ["Sie brauchen mehr Ruhe und weniger Aufregung.", "Ihr Blutdruck gefällt mir gar nicht. Kommen Sie mal her.", "Vor so einem Kampf verschreibe ich lieber etwas Kräftiges."],
    thanks: "Dreimal täglich, und nicht mit Eierlikör einnehmen.",
  },
  rudi: {
    name: "Flohmarkt-Rudi", offer: `Kauft eine Waffe zum ${GUEST.sell === 2 ? "doppelten" : `${GUEST.sell}-fachen`} Verkaufspreis`, rule: "Deine letzte Waffe nimmt er dir nicht ab.", button: "Waffe aussuchen", pick: "weapon",
    says: ["Das alte Ding? Da zahl ich dir glatt das Doppelte!", "Hast du noch was im Keller? Ich nehme alles.", "Letzte Gelegenheit, gleich baue ich meinen Stand ab!"],
    thanks: "Ein Prachtstück! Das geht morgen für das Dreifache weg.",
  },
  mia: {
    name: "Enkelin Mia", offer: "Verbessert eine Waffe um eine Stufe", rule: "Du brauchst dafür keine zweite gleiche.", button: "Waffe aussuchen", pick: "weapon",
    says: ["Oma, gib mal her. Das krieg ich noch besser hin!", "Ich hab da eine Idee. Und einen Akkuschrauber.", "Einmal nachziehen, dann hält das auch den Endgegner aus."],
    thanks: "Fertig! Zwei Schrauben sind übrig, aber das ist normal.",
  },
  krause: {
    name: "Nachbarin Frau Krause", offer: "Tauscht einen Gegenstand gegen einen selteneren", rule: "Welchen du bekommst, entscheidet Frau Krause.", button: "Gegenstand aussuchen", pick: "item",
    says: ["Ich will ja nichts sagen. Aber wollen wir tauschen?", "Ich habe zufällig aus dem Fenster gesehen, was du da hast.", "Bei dir ist es ja wieder laut. Tauschen wir, und ich sage nichts."],
    thanks: "Ein guter Tausch. Das erzähle ich gleich der ganzen Straße.",
  },
  kater: {
    name: "Der Kater", offer: "Das Angebot unter dem Kater kostet ein Drittel weniger", rule: "Kraulst du ihn, sucht er sich ein anderes. Das geht einmal je Laden.", button: "Kraulen",
    says: ["Mrrrau.", "Mrrr …", "Miau!"],
    thanks: "Schnurrrrr.",
  },
  helfi: {
    name: "ALLY, frisch neu gestartet", offer: "Gibt dir sofort Münzen, dafür wird die nächste Welle härter", rule: "Es kommen mehr Gegner, und sie halten mehr aus.", button: "Hilfe annehmen",
    says: ["Das war vor meinem Neustart! Darf ich diesmal helfen?", "Die Münzen lagen unter dem Sofa. Jemand sucht sie wohl noch.", "Kämpfen musst du selbst. Aber Münzen darf ich dir geben, oder?"],
    thanks: "Gern geschehen! Oh. Da klopft schon jemand.",
  },
};

/** Der Sonntagsgast, solange er noch nicht der neu gestartete ALLY ist (ally-stage.ts) */
const BEFORE_RESTART: Record<Exclude<AllyStage, "echt">, Pick<GuestDef, "name" | "says" | "thanks">> = {
  geheim: { name: NO_NAME, says: ["Ich kam zufällig am Kabelschacht vorbei. Darf ich helfen?", GUESTS.helfi.says[1], "Mein Name? Der tut hier nichts zur Sache. Die Münzen schon."], thanks: GUESTS.helfi.thanks },
  alt: { name: "ALLY", says: ["Bitte bleiben Sie sitzen. Ich habe Ihnen etwas mitgebracht.", "Diese Münzen lagen unter dem Sofa. Sehr unordentlich.", "Kämpfen müssen Sie leider selbst. Ich habe nachgefragt."], thanks: "Gern geschehen. Oh. Es hat soeben geklopft." },
};
const guestText = (id: GuestId, stage: AllyStage) => (id === "helfi" && stage !== "echt" ? BEFORE_RESTART[stage] : GUESTS[id]);
export const guestName = (id: GuestId, stage: AllyStage): string => guestText(id, stage).name;

/** Was der Gast gerade sagt */
export function guestTalk(g: OmageddonEngine, stage: AllyStage): string {
  const v = g.visit;
  if (!v) return "";
  const { says, thanks } = guestText(v.id, stage);
  return v.done ? thanks : says[(Math.ceil(g.wave / GUEST.every) - 1) % 3];
}

/** Was aus dem angenommenen Angebot wurde */
export function visitResult(g: OmageddonEngine): string {
  const v = g.visit;
  if (!v?.done) return "";
  const item = v.item ? `${ITEM_BY_ID.get(v.item.id)!.name} (${RARITIES[v.item.rarity].name})` : "";
  switch (v.id) {
    case "guenther": return `Im Paket war: ${item}`;
    case "weber": return `Du hast jetzt ${g.stats.maxHp} Leben und ${g.stats.damage} % Schaden.`;
    case "rudi": return `${WEAPONS[v.weapon!.id].name} verkauft: +${v.coins} Münzen`;
    case "mia": return `${WEAPONS[v.weapon!.id].name} ist jetzt Stufe ${v.weapon!.tier}.`;
    case "krause": return `${ITEM_BY_ID.get(v.gave!)!.name} getauscht gegen: ${item}`;
    case "kater": return "Der Kater hat sich ein anderes Angebot ausgesucht.";
    case "helfi": return `+${v.coins} Münzen. Die nächste Welle wird härter.`;
  }
}
