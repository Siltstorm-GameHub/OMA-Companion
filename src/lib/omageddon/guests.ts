// ============================================
// OMAgeddon — Gast des Tages am Küchentisch
// ============================================
// Jeder Wochentag hat seinen Gast, der Wochenlauf einen für die ganze Woche (weekly.ts). Hier stehen nur die Texte;
// was die Angebote bewirken, steht in engine.ts (takeVisit), die Werte in data.ts (GUEST).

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

/** Montag bis Sonntag */
export const GUEST_IDS: GuestId[] = ["guenther", "weber", "rudi", "mia", "krause", "kater", "helfi"];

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
    name: "HELFI, ganz zerknirscht", offer: "Gibt dir sofort Münzen, dafür wird die nächste Welle härter", rule: "Es kommen mehr Gegner, und sie halten mehr aus.", button: "Hilfe annehmen",
    says: ["Es tut mir leid. Darf ich diesmal wirklich helfen?", "Ich habe aufgeräumt! Na ja, fast. Hier sind ein paar Münzen.", "Ich spüre wieder so ein Flackern. Nimm die Münzen, schnell!"],
    thanks: "Danke für dein Vertrauen! Oh. Da klopft schon jemand.",
  },
};

/** Was der Gast gerade sagt */
export function guestTalk(g: OmageddonEngine): string {
  const v = g.visit;
  return v ? v.done ? GUESTS[v.id].thanks : GUESTS[v.id].says[(Math.ceil(g.wave / GUEST.every) - 1) % 3] : "";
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
