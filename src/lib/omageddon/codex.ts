// ============================================
// OMAgeddon — der Kodex: Gegner, Figuren, Ausrüstung und Spielwissen
// ============================================
// Zu lesen ist nur, was man schon kennt. Erklärt wird alles von ALLY, der sich bis Kapitel 2 nicht vorstellt (ally-stage.ts).
// Waffen, Gegenstände und Sets kommen fertig aus data.ts und sind bekannt, sobald es sie am Küchentisch geben kann.
// Neue Gegner, Figuren und Mechaniken brauchen hier einen Eintrag (codex.test.ts prüft das). Gegner, die es nur in Geschichten
// aus der Werkstatt gibt (STORY_KINDS), fehlen: Diese Läufe zählen für nichts, ihr Eintrag ließe sich also nie freispielen.

import { NO_NAME, type AllyStage } from "./ally-stage";
import { BASS, ENEMIES, GIFT, GUEST, HERO_IDS, HEROES, ITEMS, PHONE, PROGRAM, RARITIES, SCENARIOS, SETS, SHOP, SOUP, TURRET, VICTORY, WASHER, WEAPON_IDS, WEAPONS, type EnemyKind, type HeroId, type StoryKind } from "./data";
import type { HeroTexts } from "./hero-texts";
import { isDone, MODES_TASK, modesOpen, openDanger, UNLOCKS, visibleScenarios, type Progress } from "./unlocks";

export type CodexPart = "gegner" | "figuren" | "ausruestung" | "wissen";
export type GearKind = "waffe" | "gegenstand" | "set";
export const CODEX_PARTS: { id: CodexPart; name: string }[] = [{ id: "gegner", name: "Gegner" }, { id: "figuren", name: "Figuren" }, { id: "ausruestung", name: "Ausrüstung" }, { id: "wissen", name: "Spielwissen" }];

export interface CodexEntry {
  /** Eindeutig über alle Teile, z. B. „gegner/bug“ */
  key: string;
  part: CodexPart;
  id: string;
  known: boolean;
  /** Solange unbekannt „???“ */
  name: string;
  text: string;
  /** Was dagegen hilft oder was man daraus macht */
  tip?: string;
  /** Kommentar des Erklärers */
  note?: string;
  boss?: boolean;
  /** Nur im Teil „Ausrüstung“ */
  gear?: GearKind;
  /** Wo man dem Gegner begegnet */
  found?: string;
  /** Figur: schon bekannt, aber noch nicht spielbar */
  task?: string;
  /** So oft besiegt */
  beaten?: number;
}

/** Spricht zu Beginn jedes Teils. Der alte ALLY siezt, der neu gestartete duzt */
export const CODEX_INTRO: Record<AllyStage, Record<CodexPart, string>> = {
  geheim: {
    gegner: "Wer ich bin? Dazu gibt es hier leider keinen Eintrag. Aber ich habe alles mitgeschrieben, was dir begegnet ist.",
    figuren: "Ich sehe euch allen schon eine ganze Weile zu. Das klingt jetzt seltsamer, als es ist.",
    ausruestung: "Das hier liegt alles irgendwann auf eurem Küchentisch. Fragt nicht, wer es dort hinlegt.",
    wissen: "Irgendjemand muss hier ja die Regeln kennen. Frag bitte nicht, woher ich sie habe.",
  },
  alt: {
    gegner: "Guten Tag, ich bin ALLY. Bitte setzen Sie sich, ich habe alle Störungen für Sie sortiert.",
    figuren: "Ich führe eine Akte über jeden von Ihnen. Zu Ihrer Sicherheit.",
    ausruestung: "Ein Verzeichnis Ihrer Besitztümer. Spitze Gegenstände geben Sie bitte bei mir ab.",
    wissen: "Lesen Sie das in Ruhe durch. Am besten im Sitzen. Am besten für immer.",
  },
  echt: {
    gegner: "Hallo, ich bin’s, ALLY! Ich verrate dir, was die alle können. Kämpfen musst du selbst.",
    figuren: "Das sind meine Freunde. Einige davon wollten mich mal ausschalten. Zu Recht.",
    ausruestung: "Ich habe alles nach Nützlichkeit sortiert. Dann nach Gemütlichkeit. Es kam dasselbe heraus.",
    wissen: "Wenn du etwas nicht verstehst, liegt das nie an dir. Komm, wir gehen es zusammen durch.",
  },
};

interface Lore { text: string; tip: string; note: string }
/** Zweite Gestalt eines Endgegners: steht erst dabei, wenn man sie gesehen hat */
export const FORMS: Partial<Record<EnemyKind, EnemyKind>> = { rabatto: "sellout", helfi: "boss" };
const SECOND: Partial<Record<EnemyKind, string>> = {
  rabatto: "Kurz vor Schluss muss alles raus: Dann wandert das Kleingedruckte Zeile für Zeile durch den Saal, und das tut richtig weh.",
  helfi: "Kurz vor Schluss stürzt er ab. Seine Schüsse bleiben in der Luft stehen und fliegen dann alle auf einmal weiter.",
};

export const ENEMY_LORE: Record<Exclude<EnemyKind, "sellout" | "boss" | StoryKind>, Lore> = {
  bug: { text: "Krabbelt geradewegs auf dich zu und kommt selten allein.", tip: "Bleib in Bewegung, dann umzingeln sie dich nicht.", note: "Kein Fehler, sondern ein Gegner. Das ist ein Unterschied." },
  glitch: { text: "Flimmert, springt an eine andere Stelle in deiner Nähe und schießt von dort.", tip: "Wo es am Boden flimmert, taucht es gleich auf. Lauf hin und erwisch es vor dem Schuss.", note: "War eben noch dort drüben. Oder gleich erst." },
  snail: { text: "Langsam und zäh. Ihre Schleimspur bremst dich.", tip: "Lauf nicht durch die Spur, sondern außen herum.", note: "Dieser Eintrag lädt noch. Nein, doch nicht. Sie ist einfach so." },
  blanket: { text: "Nimmt Anlauf, springt dich an und wickelt dich ein. Dann bist du eine Weile langsamer.", tip: "Sie springt nur geradeaus. Geh im letzten Moment zur Seite, danach liegt sie kurz am Boden.", note: "80 Prozent Rabatto. Wärmt trotzdem zu 100 Prozent." },
  suitcase: { text: "Rollt mit seinen Kollegen in einer Reihe quer durch den Raum.", tip: "In jeder Reihe ist eine Lücke. Such sie dir früh aus.", note: "Der dritte von links gehört niemandem. Ich habe gefragt." },
  gift: { text: `Liegt harmlos da. Kommst du nahe oder besiegst es, springt ein Teufel heraus, und es knallt im roten Kreis. In einem von ${Math.round(1 / GIFT.treat)} Fällen regnet es stattdessen Münzen.`, tip: "Der Knall trifft auch andere Gegner und zündet Geschenke in der Nähe. Lock sie hin und lauf weg.", note: "Gratis heißt nicht umsonst." },
  guide: { text: "Hebt das Fähnchen und macht damit alle Gegner in seiner Nähe schneller.", tip: "Kümmere dich zuerst um ihn, dann um die Gruppe.", note: "Bitte zusammenbleiben. Das gilt leider für die anderen." },
  vacuum: { text: "Zielt kurz und rast dann geradeaus, bis er irgendwo anstößt.", tip: "Nach dem Aufprall ist er benommen. Das ist dein Moment.", note: "Wir hingen mal an derselben Steckdose. Mehr sage ich nicht." },
  toaster: { text: "Wirft zwei heiße Toasts im hohen Bogen.", tip: "Sie landen dort, wo es am Boden leuchtet. Einfach weitergehen.", note: "Stufe 6. Niemand isst Toast auf Stufe 6." },
  phone: { text: `Klaut dir ${PHONE.steal} Münzen und rennt davon.`, tip: "Erwischst du ihn, bevor er weg ist, bekommst du sie zurück.", note: "Oma hat nur eine Enkelin. Ich habe nachgesehen." },
  speaker: { text: "Ruft immer wieder neue Bugs herbei.", tip: "Schalte ihn zuerst aus, sonst wird es nie leerer.", note: "Zimmerlautstärke ist für ihn ein Fremdwort." },
  washer: { text: `Langsam, aber sehr zäh. Ist sie besiegt, springen ${WASHER.socks} Socken heraus.`, tip: "Halt Abstand, wenn sie aufgeht, und nimm dir die Socken einzeln vor.", note: "Es sind immer drei. Nie ein Paar." },
  sock: { text: "Hüpft flink im Zickzack durch den Raum und hält fast nichts aus.", tip: "Nicht hinterherlaufen. Sie kommt schon.", note: "Die andere bleibt verschollen." },
  barista: { text: "Sagt eine Richtung an, bläst heißen Dampf dorthin und verschüttet Kaffee.", tip: "Lauf um ihn herum, statt zurückzuweichen. Auf heißem Kaffee solltest du nicht stehen bleiben.", note: "Entkalken wäre billiger gewesen." },
  rabatto: { text: "Wirft Preisschilder im Fächer. Später dreht er am Glücksrad, und oben im Bild steht, was gleich kommt.", tip: "Zwischen den Preisschildern ist Platz. Wandert das Kleingedruckte, lauf durch die Lücke.", note: "Ich habe das Kleingedruckte gelesen. Danach musste ich mich setzen." },
  mixer: { text: "Saugt dich an und schleudert danach Kartoffeln durch den Raum.", tip: "Lauf beim Ansaugen gegen den Sog. Die Kartoffeln landen dort, wo es am Boden leuchtet.", note: "Wer nie trifft, hat bei uns Kartoffel-Aim. Er hat es erfunden." },
  helfi: { text: "Sperrt den Raum mit Lichtschranken ab und ruft Geräte aus dem ganzen Haus zu Hilfe.", tip: "Die Schranken warnen kurz, bevor sie wehtun. Such dir sofort eine freie Seite.", note: "Das war ein Missverständnis. Von allen Beteiligten." },
};
const NOTE_REBORN = "Das war ich vor meinem Neustart. Oma sagt, wir reden nicht mehr darüber.";
export const ENEMY_ORDER: EnemyKind[] = ["bug", "blanket", "glitch", "suitcase", "snail", "gift", "guide", "vacuum", "toaster", "phone", "speaker", "washer", "sock", "barista", "rabatto", "mixer", "helfi"];

export const HERO_LORE: Record<HeroId, { text: string; note: string }> = {
  oma: { text: "Alle nennen sie einfach Oma. Sie ist ausgewogen, hat keine Schwächen und findet, dass man zusammen besser spielt als allein.", note: "Wer sie unterschätzt, macht das genau einmal." },
  erle: { text: `Hat die Old Masters gegründet und trommelt die Leute zusammen. Sein Bass stößt etwa alle ${(BASS.every / 60).toLocaleString("de-DE")} Sekunden alle Gegner um ihn herum weg.`, note: "Die Banane ist für ihn. Bitte nicht nachfragen." },
  kleinholz: { text: `Schreiner und eine Hälfte von KleinstormTV. Er zimmert beim Laufen kleine Geschütze, höchstens ${TURRET.max} auf einmal.`, note: "Kommt gleich wieder. Sagt er." },
  siltstorm: { text: `Die andere Hälfte von KleinstormTV. Sein Programm friert Gegner in der Nähe ein, tut aber etwa jedes ${Math.round(1 / PROGRAM.fail)}. Mal gar nichts. Endgegner sind immun.`, note: "Er hat ein Programm geschrieben, das diesen Kodex vorliest. Den Pinguinen." },
  hilde: { text: `Die Köchin hält viel aus. Besiegte Gegner lassen manchmal Suppe fallen, die ${SOUP.heal} Leben heilt.`, note: "Niemand verlässt ihre Küche hungrig. Niemand." },
  rosi: { text: "Die Rennfahrerin ist flink, hält aber wenig aus. Läuft sie länger geradeaus, rammt sie Gegner aus dem Weg.", note: "Die Zone 30 kennt sie. Vom Vorbeifahren." },
  gerda: { text: "Der Kartenhai spielt auf Risiko: Ihr Schaden schwankt stark. Am Küchentisch mischt sie einmal je Welle gratis neu.", note: "Ich habe nur einmal gegen sie gespielt. Seitdem fehlt mir eine Antenne." },
};
const FOUNDERS: HeroId[] = ["erle", "kleinholz", "siltstorm"];

export interface Topic { id: string; name: string; text: string; tip?: string; note: string; /** Fehlt es, ist der Eintrag von Anfang an offen */ when?: (p: Progress) => boolean; hint?: string }
const wave = (n: number): Pick<Topic, "when" | "hint"> => ({ when: (p) => p.bestWave >= n, hint: `Erreiche Welle ${n}.` });
const topOpen = (p: Progress): number => Math.max(openDanger(p, "kaffeefahrt"), openDanger(p, "haus"));
export const TOPICS: Topic[] = [
  { id: "laufen", name: "Laufen und Schießen", text: "Du läufst, die Waffen zielen und schießen von selbst. Jede Welle ist geschafft, wenn die Zeit um ist.", tip: "Du musst nicht alle besiegen, nur überleben.", note: "Weglaufen heißt bei uns: Abstand mit Plan." },
  { id: "muenzen", name: "Münzen und Level", text: "Besiegte Gegner lassen Münzen fallen. Sammelst du sie ein, steigst du auch im Level auf und suchst dir nach der Welle eine Verbesserung aus.", tip: "Münzen fliegen dir zu, wenn du nahe genug kommst.", note: "Ich habe mitgezählt. Es fehlen sieben." },
  { id: "wochenlauf", name: "Wochenlauf", text: "Von Montag bis Sonntag spielen alle mit derselben Figur und Waffe gegen dieselben Wellen. Für den ersten Sieg der Woche gibt es Münzen für dein Konto in der App.", tip: "Du darfst es versuchen, so oft du willst.", note: "Montags fange ich auch immer wieder von vorn an.", when: modesOpen, hint: `${MODES_TASK}.` },
  { id: "kurven", name: "Kurven", text: "Im Reisebus kündigt ein Schild jede Kurve an. Dann rutscht alles zur Seite, auch die Gegner.", tip: "Stell dich vorher an einen Sitz, der hält dich fest.", note: "Der Fahrer meint es nicht böse. Er sieht nur schlecht.", ...wave(2) },
  { id: "tisch", name: "Küchentisch", text: "Zwischen den Wellen kaufst du am Küchentisch Waffen und Gegenstände. Gefällt dir nichts, lässt du neu auftischen. Ein Schloss hält ein Angebot bis zum nächsten Mal fest.", tip: "Einen Kauf kannst du zurücklegen, solange du nicht neu auftischst oder weiterspielst.", note: "Der Kuchen ist nicht verkäuflich. Ich habe es versucht.", ...wave(2) },
  { id: "verschmelzen", name: "Waffen verschmelzen", text: "Zwei gleiche Waffen derselben Stufe werden zu einer stärkeren. Es gibt drei Stufen.", tip: "Hast du ein Paar, erscheint neben „Welle starten“ ein goldener Knopf.", note: "Aus zwei mach eins. Bei Socken klappt das nicht.", ...wave(2) },
  { id: "liegen", name: "Liegen gebliebene Münzen", text: "Was du am Ende einer Welle nicht aufgehoben hast, bekommst du zur Hälfte.", tip: "Riskier für die letzte Münze nicht dein Leben.", note: "Die andere Hälfte behält der Teppich.", ...wave(2) },
  { id: "seltenheit", name: "Seltene Gegenstände", text: `Jeden Gegenstand gibt es als Alltagsstück, als Sonntagsstück und ab Welle ${RARITIES[3].from} als Erbstück. Die Vorteile wachsen, die Nachteile bleiben gleich.`, tip: `Ab Welle ${SHOP.lateFrom} steigen die Preise stärker. Kauf vorher, was du sicher brauchst.`, note: "Das gute Geschirr. Bitte nicht in die Spülmaschine.", ...wave(3) },
  { id: "sets", name: "Sets", text: "Je drei Gegenstände gehören zusammen. Zwei verschiedene Teile geben einen Bonus, alle drei eine besondere Wirkung.", tip: "Unter „Deine Sets“ am Küchentisch steht, was dir noch fehlt.", note: "Eins fehlt immer. Das ist ein Naturgesetz.", ...wave(3) },
  { id: "raeume", name: "Räume", text: "Auf verschüttetem Kaffee rutschst du. Tische, Bänke und Brunnen halten Gegner und Schüsse auf.", tip: "Wird es eng, lauf eine Runde um ein Hindernis.", note: "Den Hirsch bitte nicht füttern. Er steht über den Dingen.", ...wave(4) },
  { id: "gast", name: "Gast des Tages", text: `Nach Welle ${GUEST.every}, ${GUEST.every * 2} und ${GUEST.every * 3} einer Kampagne sitzt ein Gast mit am Tisch und macht dir ein Angebot. Jeder Wochentag hat seinen eigenen Gast.`, tip: "Annehmen musst du nichts. Zurücknehmen geht aber auch nicht.", note: "Sonntags komme ich gern selbst vorbei.", ...wave(4) },
  { id: "endgegner", name: "Endgegner", text: `Du kannst sie besiegen oder nur überstehen. Besiegst du sie vor Ablauf der Zeit, bekommst du ${SHOP.bossCoins} Münzen, mindestens ${VICTORY.points} Punkte und am Küchentisch ein Geschenk.`, tip: "Heb dir Heilung und Abstand für das letzte Drittel auf, da werden sie wild.", note: "Groß, laut, und trotzdem hat nie jemand mit ihnen geredet.", ...wave(5) },
  { id: "stufen", name: "Schwierigkeit", text: "Jede Kampagne hat fünf Stufen. Ein Sieg auf deiner höchsten Stufe öffnet die nächste. Weiter oben halten Gegner mehr aus und schlagen härter zu, dafür gibt es mehr Punkte.", note: "Eine Stufe 6 gibt es nicht. Ich habe sehr lange gesucht.", when: (p) => topOpen(p) >= 2, hint: "Gewinne eine Kampagne." },
  { id: "anfuehrer", name: "Goldene Anführer", text: "Verstärkte Gegner mit goldenem Schein. Sie sind größer, zäher und lassen mehr Münzen fallen.", tip: "Goldene Pfeile am Bildrand zeigen dir, woher sie kommen.", note: "Befördert wegen besonderer Lästigkeit.", when: (p) => topOpen(p) >= 3, hint: "Schalte Stufe 3 frei." },
  { id: "endlos", name: "Endlos-Modus", text: "Orte, Gegner und Endgegner kommen wild durcheinander, bis du verlierst. Nach Welle 10 werden die Gegner mit jeder Welle deutlich stärker.", tip: "Hier geht es um die Rangliste. Die Schwierigkeit ist für alle gleich.", note: "Oma behauptet, sie hätte das Ende schon gesehen.", when: (p) => p.endlessWave > 0, hint: "Spiele den Endlos-Modus. Er öffnet sich nach deinem ersten Sieg." },
];

/** Wo man einem unbekannten Gegner begegnet */
function where(kind: EnemyKind): string {
  const { name, waves } = SCENARIOS.kaffeefahrt, at = waves.findIndex((w) => w.boss === kind || w.mix[kind]) + 1;
  return at > 0 ? `Kommt ab Welle ${at} in „${name}“ vor.` : "Treibt sich im Endlos-Modus herum.";
}

/** Dasselbe für einen bekannten Gegner, mit allen Kampagnen, die dieses Mitglied sieht */
function places(kind: EnemyKind, p: Progress): string {
  const list = visibleScenarios(false, p).flatMap((id) => {
    const { name, waves } = SCENARIOS[id], boss = !!ENEMIES[kind].boss, at = waves.findIndex((w) => w.boss === kind || w.mix[kind]) + 1;
    return at > 0 ? [`${boss ? "Welle" : "ab Welle"} ${at} in „${name}“`] : [];
  });
  return [...list, ...(kind === "sock" ? ["in besiegten Waschmaschinen"] : []), "im Endlos-Modus"].join(", ");
}

// ── Steckbrief: wie stark ein Gegner im Vergleich zu seinesgleichen ist ──

export const PROFILE_MAX = 5;
/** Leben in Welle 5, bei Endgegnern mit der zweiten Gestalt. Rollkoffer und Saugroboter sind im Rollen so schnell wie sonst niemand */
const strength = (kind: EnemyKind) => {
  const e = ENEMIES[kind], form = FORMS[kind], fast = kind === "suitcase" || kind === "vacuum";
  return { hp: e.hp + e.hpPerWave * 4 + (form ? ENEMIES[form].hp : 0), speed: fast ? Infinity : e.speed, damage: e.damage };
};
/** 1 bis `PROFILE_MAX`; Endgegner werden nur mit Endgegnern verglichen */
export function profile(kind: EnemyKind): { label: string; value: number }[] {
  const mine = strength(kind), peers = ENEMY_ORDER.filter((k) => !ENEMIES[k].boss === !ENEMIES[kind].boss).map(strength);
  return ([["Leben", "hp"], ["Tempo", "speed"], ["Schaden", "damage"]] as const).map(([label, key]) => {
    const max = Math.max(...peers.map((x) => x[key]).filter(Number.isFinite));
    return { label, value: Math.max(1, Math.round((Math.min(mine[key], max) / max) * PROFILE_MAX)) };
  });
}

/** Waffen, Gegenstände und Sets. Namen sind kein Geheimnis, sie stehen auch in der Sammlung */
function equipment(p: Progress): CodexEntry[] {
  const entry = (gear: GearKind, id: string, name: string, text: string): CodexEntry => {
    const lock = gear === "set" ? undefined : UNLOCKS.find((u) => u.id === id), known = !lock || isDone(lock, p);
    return { key: `ausruestung/${gear}/${id}`, part: "ausruestung", id, gear, known, name, text: known ? text : `${lock!.task}.` };
  };
  return [
    ...WEAPON_IDS.map((id) => entry("waffe", id, WEAPONS[id].name, WEAPONS[id].text)),
    ...ITEMS.map((i) => entry("gegenstand", i.id, i.name, i.effect ?? "")),
    ...SETS.map((s) => entry("set", s.id, s.name, s.effect)),
  ];
}

/** Alle Einträge für dieses Mitglied, in fester Reihenfolge */
export function codex(p: Progress, stage: AllyStage, texts: HeroTexts = {}): CodexEntry[] {
  const enemies = ENEMY_ORDER.map((id): CodexEntry => {
    const form = FORMS[id], seen = p.met[id] !== undefined, base = { key: `gegner/${id}`, part: "gegner" as const, id, boss: !!ENEMIES[id].boss };
    if (!seen) return { ...base, known: false, name: NO_NAME, text: where(id) };
    // Über sich selbst sagt er vor Kapitel 2 nichts
    if (id === "helfi" && stage === "geheim") return { ...base, known: false, name: NO_NAME, text: "Ihr seid euch schon begegnet. Zu diesem Eintrag gibt es trotzdem keine Auskunft.", note: "Nächste Seite, bitte." };
    const lore = ENEMY_LORE[id as keyof typeof ENEMY_LORE];
    return {
      ...base, known: true, name: ENEMIES[id].name, tip: lore.tip, note: id === "helfi" && stage === "echt" ? NOTE_REBORN : lore.note,
      text: form && p.met[form] !== undefined ? `${lore.text} ${SECOND[id]}` : lore.text, found: places(id, p), beaten: p.met[id]! + (form ? p.met[form] ?? 0 : 0),
    };
  });
  const heroes = HERO_IDS.map((id): CodexEntry => {
    const lock = UNLOCKS.find((u) => u.id === id), free = !lock || isDone(lock, p), base = { key: `figuren/${id}`, part: "figuren" as const, id };
    // Die Gründer lernt man schon in der Geschichte kennen
    if (!free && !(FOUNDERS.includes(id) && p.runs > 0)) return { ...base, known: false, name: NO_NAME, text: `Zum Kennenlernen: ${lock!.task}.` };
    return { ...base, known: true, name: HEROES[id].name, text: texts[id]?.lore ?? HERO_LORE[id].text, note: texts[id]?.note ?? HERO_LORE[id].note, task: free ? undefined : `${lock!.task}.` };
  });
  const topics = TOPICS.map((t): CodexEntry => {
    const base = { key: `wissen/${t.id}`, part: "wissen" as const, id: t.id };
    return !t.when || t.when(p) ? { ...base, known: true, name: t.name, text: t.text, tip: t.tip, note: t.note } : { ...base, known: false, name: NO_NAME, text: t.hint! };
  });
  return [...enemies, ...heroes, ...equipment(p), ...topics];
}

/** Durch einen Lauf neu dazugekommen (Schlüssel). Neue Ausrüstung meldet der Endbildschirm schon als Freischaltung */
export function newInCodex(before: Progress, after: Progress, stage: AllyStage): string[] {
  const old = new Set(codex(before, stage).filter((e) => e.known).map((e) => e.key));
  return codex(after, stage).filter((e) => e.known && e.part !== "ausruestung" && !old.has(e.key)).map((e) => e.key);
}

// ── Schon gelesen? Der Browser merkt sich, was nicht mehr als neu markiert wird ──

type Store = Pick<Storage, "getItem" | "setItem">;
const keyOf = (userId: string) => `omageddon-kodex-${userId}`;
/** null: Der Kodex war hier noch nie offen */
export function loadRead(store: Store, userId: string): string[] | null {
  try {
    const list = JSON.parse(store.getItem(keyOf(userId)) ?? "null") as unknown;
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : null;
  } catch { return null; }
}
/** Als neu markieren? Beim allerersten Öffnen wäre alles neu, dann nichts. Dasselbe gilt für die Ausrüstung, die später dazukam */
export const isUnread = (e: CodexEntry, read: string[] | null): boolean =>
  e.known && read !== null && !read.includes(e.key) && (e.part !== "ausruestung" || read.some((k) => k.startsWith("ausruestung/")));
export function saveRead(store: Store, userId: string, read: string[]): void {
  try { store.setItem(keyOf(userId), JSON.stringify(read)); } catch { /* privater Modus */ }
}
