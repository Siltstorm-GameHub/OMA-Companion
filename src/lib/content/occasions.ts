/**
 * Anlässe im Jahr als Beitragsvorschläge. Nur Tage, deren Datum feststeht oder sich berechnen lässt. Client-sicher.
 */
import type { ContentSlide } from "./types";
import type { SeriesId } from "./series";

type Raw = Omit<ContentSlide, "key">;
export interface Occasion {
  id: string;
  name: string;
  /** Tag im Jahr (Monat 1–12) */
  on: (year: number) => { month: number; day: number };
  series: SeriesId;
  title: string;
  slides: Raw[];
  caption?: string;
}

/** Ostersonntag (gregorianisch, Verfahren nach Gauß/Butcher) */
export function easter(year: number): Date {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}
const parts = (d: Date) => ({ month: d.getUTCMonth() + 1, day: d.getUTCDate() });
const afterEaster = (days: number) => (y: number) => parts(new Date(easter(y).getTime() + days * 86_400_000));
const fixed = (month: number, day: number) => () => ({ month, day });
const lastSunday = (month: number) => (y: number) => { const d = new Date(Date.UTC(y, month, 0)); d.setUTCDate(d.getUTCDate() - d.getUTCDay()); return parts(d); };
/** Erster Advent: vierter Sonntag vor dem 25. Dezember */
const advent = (y: number) => { const d = new Date(Date.UTC(y, 11, 24)); d.setUTCDate(d.getUTCDate() - d.getUTCDay() - 21); return parts(d); };

const chat = (titel: string, ...rows: [string, string, string][]): Raw => ({ layout: "chat", f: { titel, tippt: "" }, rows: rows.map(([name, zeit, text]) => ({ name, zeit, text })) });
const vote = (a: string, symbolA: string, b: string, symbolB: string): Raw => ({ layout: "wahl", f: { a, symbolA, b, symbolB } });
const word = (begriff: string, satz: string, eigentlich: string, bei_uns: string, danach: string): Raw[] => [
  { layout: "begriff", f: { begriff, satz } }, { layout: "bedeutung", f: { oben: "Eigentlich", eigentlich, unten: "Bei uns", bei_uns, satz: danach } }];

export const OCCASIONS: Occasion[] = [
  { id: "neujahr", name: "Neujahr", on: fixed(1, 1), series: "stapel", title: "Vorsätze für den Stapel", slides: [
    { layout: "stapel", f: { frage: "Welches Spiel spielst du dieses Jahr wirklich durch?" }, rows: ["Vorsatz von letztem Jahr", "Vorsatz von vorletztem Jahr", "„Diesmal aber“", "Noch in Folie", "Bis zum Tutorial gekommen"].map(text => ({ text })) },
    { layout: "beichte", f: { titel: "Guter Vorsatz" }, rows: ["Ein Spiel aussuchen", "Installieren", "Nichts Neues kaufen", "Wirklich anfangen"].map(text => ({ text })) }] },
  { id: "valentin", name: "Valentinstag", on: fixed(2, 14), series: "entscheide", title: "Valentinstag zu zweit", slides: [vote("Essen gehen", "herz", "Koop auf dem Sofa", "pad")] },
  { id: "mario", name: "Mario-Tag (MAR10)", on: fixed(3, 10), series: "weisst", title: "Das erste Hüpfspiel", slides: [
    { layout: "frage", f: { fenster: "Erinnerung", titel: "Lebenspunkte werden gesucht …", zeile1: "Letzter Versuch: von 47", zeile2: "Schuld war: der Controller", frage: "Welches Hüpfspiel war dein erstes?", eingabe: "Antwort hier eingeben", uhr: "16:10" } }] },
  { id: "sommerzeit", name: "Umstellung auf Sommerzeit", on: lastSunday(3), series: "kennst", title: "Eine Stunde weniger", slides: [
    chat("Zeitumstellung", ["Frühschicht", "01:55", "Eine Runde geht noch."], ["Papa von zwei", "01:58", "Wir haben doch noch eine Stunde."], ["Frühschicht", "03:00", "Haben wir nicht."])] },
  { id: "backup", name: "Welttag des Backups", on: fixed(3, 31), series: "erklaert", title: "Speicherstand", slides: word("Backup", "Heute ist der Tag dafür", "Sicherungskopie wichtiger Daten", "Drei Speicherstände. Alle vom selben Moment.", "Lieber einmal zu oft speichern.") },
  { id: "ostern", name: "Ostern", on: afterEaster(0), series: "entscheide", title: "Ostereier suchen", slides: [vote("Eier im Garten", "sonne", "Easter Eggs im Spiel", "pad")] },
  { id: "starwars", name: "Star-Wars-Tag (4. Mai)", on: fixed(5, 4), series: "entscheide", title: "Helle oder dunkle Seite", slides: [vote("Helle Seite", "sonne", "Dunkle Seite", "mond")] },
  { id: "vatertag", name: "Vatertag", on: afterEaster(39), series: "kennst", title: "Vatertag", slides: [
    chat("Vatertag", ["Papa von zwei", "09:12", "Heute darf ich zocken, solange ich will."], ["Frühschicht", "09:13", "Und wie lange ist das?"], ["Papa von zwei", "09:41", "War schön mit euch."])] },
  { id: "freundschaft", name: "Tag der Freundschaft", on: fixed(7, 30), series: "weisst", title: "Freunde aus dem Netz", slides: [
    { layout: "fehler", f: { motiv: "rechner", datei: "Freundesliste.txt", titel: "Zuletzt online: vor 11 Jahren", text: "Trotzdem noch in der Freundesliste behalten?", ja: "Natürlich", nein: "Für immer", uhr: "20:00" } }], caption: "Schreib der Person heute mal wieder." },
  { id: "winterzeit", name: "Umstellung auf Winterzeit", on: lastSunday(10), series: "kennst", title: "Eine Stunde geschenkt", slides: [
    chat("Zeitumstellung", ["Papa von zwei", "02:50", "Gleich bekommen wir eine Stunde geschenkt!"], ["Frühschicht", "02:51", "Zum Schlafen."], ["Papa von zwei", "02:52", "Zum was?"])] },
  { id: "halloween", name: "Halloween", on: fixed(10, 31), series: "reicht", title: "Gruselkarte", slides: [
    { layout: "karte", f: { titel: "Gruselkarte" }, rows: [
      { art: "Leicht gruselig", spiel: "Luigi’s Mansion 3", zeit: "1 Std.", satz: "Staubsauger statt Schusswaffe" },
      { art: "Zu viert schreien", spiel: "Phasmophobia", zeit: "30 Min.", satz: "Licht aus, Mikro an" },
      { art: "Mit Sicherheitsabstand", spiel: "Lethal Company", zeit: "1 Std.", satz: "Einer bleibt immer im Schiff" }] }] },
  { id: "advent", name: "Erster Advent", on: advent, series: "entscheide", title: "Plätzchen oder Chips", slides: [vote("Plätzchen", "herz", "Chips", "pad")], caption: "Es geht um den Snack beim Zocken. Also um alles." },
  { id: "nikolaus", name: "Nikolaus", on: fixed(12, 6), series: "stapel", title: "Was im Stiefel steckt", slides: [
    { layout: "stapel", f: { frage: "Welches Spiel hättest du gern im Stiefel?" }, rows: ["Passt nicht in den Stiefel", "Gibt es nur als Download", "Hab ich schon. Zweimal.", "Fürs Kind. Also für mich."].map(text => ({ text })) }] },
  { id: "weihnachten", name: "Heiligabend", on: fixed(12, 24), series: "kennst", title: "Heiligabend", slides: [
    chat("Heiligabend", ["Papa von zwei", "18:30", "Neue Konsole fürs Kind ist angeschlossen."], ["Frühschicht", "18:31", "Und, freut sich das Kind?"], ["Papa von zwei", "22:47", "Das schläft schon."])] },
  { id: "silvester", name: "Silvester", on: fixed(12, 31), series: "kennst", title: "Silvester", slides: [
    chat("Silvester", ["Frühschicht", "23:52", "Eine Runde noch dieses Jahr."], ["Papa von zwei", "23:53", "Letzte. Wirklich."], ["Frühschicht", "00:34", "Frohes Neues übrigens."])] },
];

export interface DueOccasion { key: string; occasion: Occasion; date: { year: number; month: number; day: number }; inDays: number }
/** Anlässe der nächsten `days` Tage ab dem Berliner Datum `today` */
export function upcomingOccasions(today: { year: number; month: number; day: number }, days = 24): DueOccasion[] {
  const start = Date.UTC(today.year, today.month - 1, today.day);
  return [today.year, today.year + 1].flatMap(year => OCCASIONS.map(o => {
    const { month, day } = o.on(year);
    return { key: `anlass:${o.id}:${year}`, occasion: o, date: { year, month, day }, inDays: Math.round((Date.UTC(year, month - 1, day) - start) / 86_400_000) };
  })).filter(x => x.inDays >= 0 && x.inDays <= days).sort((a, b) => a.inDays - b.inDays);
}
