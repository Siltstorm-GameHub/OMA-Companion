// ============================================
// OMAgeddon — die Geschichte der Kampagnen
// ============================================
// Jede Kampagne erzählt ein Stück Geschichte der Community. Kurze Gespräche stehen vor der ersten Welle an jedem Ort,
// vor den Endgegnern und nach dem Sieg. Die Kaffeefahrt ist der Anfang: Die drei Gründer
// Kleinholz, Erle und Siltstorm finden wieder zusammen (was echt und was erfunden ist: docs/omageddon/kaffeefahrt-geschichte.md).
// Im Haus kommt ALLY dazu. Neue Kampagnen brauchen Szenen an denselben Stellen (story.test.ts prüft das).
// Sie laufen in jedem Kampagnen-Lauf. Gesehene merkt sich der Browser nur, damit man sie nachlesen kann.

import { SCENARIOS, type HeroId, type RoomId, type ScenarioId } from "./data";

/** Die Gründer der Community */
export type FounderId = Extract<HeroId, "kleinholz" | "erle" | "siltstorm">;
export type Speaker = HeroId | "erzaehler" | "mia" | "rabatto" | "barista" | "mixer" | "fernseher" | "ally";
export const SPEAKER_NAMES: Record<Speaker, string> = {
  oma: "Oma", hilde: "Hilde", rosi: "Rosi", gerda: "Gerda", erzaehler: "",
  kleinholz: "Kleinholz", erle: "Erle", siltstorm: "Siltstorm", mia: "Enkelin Mia",
  rabatto: "RABATTO", barista: "Vollautomat", mixer: "Küchenwunder 3000", fernseher: "ALLY", ally: "ALLY",
};

export interface StoryLine { who: Speaker; text: string; /** Steht hier, solange ALLY nach dem Neustart nur als Schatten zu sehen ist (ally-stage.ts) */ shadow?: string; /** Gesichtsausdruck der Figuren */ mood?: "normal" | "low" | "level"; /** Bild statt der Figur; bei „fastalle“ fehlt Kleinholz noch */ picture?: "neustart" | "freunde" | "hirsch" | "alle" | "fastalle" }
/** Vor dieser Welle oder nach dem Sieg */
export type SceneAt = number | "sieg";
export interface StoryScene { at: SceneAt; title: string; lines: StoryLine[] }

export const STORY: Record<ScenarioId, StoryScene[]> = {
  kaffeefahrt: [
    { at: 1, title: "Jeder in seiner Reihe", lines: [
      { who: "erzaehler", text: "Eine Tagesfahrt gewonnen, mit Kaffee und Kuchen! Im Bus sitzen drei alte Zockerfreunde. Jeder zockt für sich allein am Handy.", picture: "freunde" },
      { who: "siltstorm", text: "Wir müssten mal wieder zusammen zocken.", mood: "low" },
      { who: "kleinholz", text: "Ja, müssten wir mal." },
      { who: "erle", text: "Unbedingt!" },
      { who: "oma", text: "Und warum setzt ihr dann alle wieder die Kopfhörer auf?" },
      { who: "rabatto", text: "Lassen Sie die Herren! Wer allein sitzt, kauft am besten. Türen zu, Heizdecken an!" },
    ] },
    { at: 4, title: "Er macht den Klein", lines: [
      { who: "erzaehler", text: "Das Tor zum Parkplatz steht offen! Kleinholz soll es nur kurz festhalten." },
      { who: "kleinholz", text: "Bin wieder da! Hab nur schnell den Stream gestartet. Hab ich was verpasst?", mood: "level" },
      { who: "siltstorm", text: "Das Tor. Es ist wieder zu." },
      { who: "erle", text: "Er hat den Klein gemacht." },
      { who: "oma", text: "Den was?" },
      { who: "siltstorm", text: "Verpennt, knapp daneben oder Zweiter geworden. Das heißt bei uns: den Klein machen." },
    ] },
    { at: 5, title: "Nur Platz vier", lines: [
      { who: "barista", text: "Sie sind nur auf Platz vier! Mit dem Profi-Paket werden Sie Erster. 49 Euro im Monat." },
      { who: "erle", text: "Platz vier reicht uns. Hauptsache, wir hatten Spaß." },
      { who: "kleinholz", text: "Ich hab dir was vom Kiosk mitgebracht, Erle." },
      { who: "erle", text: "Eine Banane. Sehr witzig. Gib her." },
      { who: "siltstorm", text: "Ich hab ein Programm geschrieben. Es zählt, wie oft der Automat dampft.", mood: "level" },
      { who: "oma", text: "Und wer braucht das?" },
    ] },
    { at: 6, title: "Der Hirsch", lines: [
      { who: "erzaehler", text: "Im Kurpark steht ein Hirsch. Er greift nicht an und läuft nicht weg. Selbst die Rollkoffer machen einen Bogen um ihn.", picture: "hirsch" },
      { who: "erle", text: "Der muss keinem was beweisen. So ist meine neue Truppe, die Old Masters: mitten im Leben, und abends wird zusammen gezockt." },
      { who: "kleinholz", text: "Unsere alte Truppe wollte am Ende nur noch gewinnen. Da hat keiner mehr gelacht.", mood: "low" },
      { who: "siltstorm", text: "Schaut mal, Kleinholz und ich haben einen Streaming-Kanal gegründet: KleinstormTV, live auf Twitch!", mood: "level" },
      { who: "erle", text: "Moment. Ihr streamt, wir zocken. Warum machen wir das eigentlich getrennt?" },
      { who: "oma", text: "Das frage ich mich seit der Abfahrt." },
    ] },
    { at: 9, title: "Jeder, was er kann", lines: [
      { who: "rabatto", text: "Familie? Feierabend? Das kostet Sie wertvolle Ranglistenpunkte! Bitte hier unterschreiben." },
      { who: "erle", text: "Ich trommle meine Old Masters zusammen. Je mehr mitspielen, desto besser!" },
      { who: "kleinholz", text: "KleinstormTV geht live, dann sehen es alle! Und nebenbei zimmere ich uns eine Barrikade." },
      { who: "siltstorm", text: "Ich hacke sein Glücksrad. Das braucht diesmal wirklich jemand!", mood: "level" },
      { who: "oma", text: "Erst das Leben, dann das Spiel. Aber das Spiel zusammen!", mood: "level" },
    ] },
    { at: 10, title: "Das letzte Angebot", lines: [
      { who: "rabatto", text: "Erle! Ich gebe Ihnen Ihre alte Truppe zurück. Garantiert Platz 1, tägliches Training, null Freizeit!" },
      { who: "erle", text: "Nein danke. Das hatte ich schon.", mood: "low" },
      { who: "rabatto", text: "Ich lege einen Obstkorb drauf. Mit Bananen!" },
      { who: "siltstorm", text: "Oh. Jetzt wird es eng.", mood: "low" },
      { who: "erle", text: "Bananen bringen mir meine Freunde mit. Dich brauchen wir nicht." },
      { who: "oma", text: "Ihr habt ihn gehört. Alle zusammen!", mood: "level" },
    ] },
    { at: "sieg", title: "Old Masters Allies", lines: [
      { who: "erzaehler", text: "Auf der Heimfahrt sitzt keiner mehr allein. Am Straßenrand steht der Hirsch und schaut dem Bus nach.", picture: "alle" },
      { who: "erle", text: "Old Masters, das bleibt: Wir zocken zusammen. Aber ab heute sind wir Verbündete.", mood: "level" },
      { who: "siltstorm", text: "Und KleinstormTV überträgt! Old Masters Allies, mit Geweih und Fernseher. Ich programmiere uns eine App dazu.", mood: "level" },
      { who: "oma", text: "Braucht die denn diesmal jemand? Und wo drücke ich da drauf?" },
      { who: "kleinholz", text: "Sag mal: Wir sind jetzt die Old Masters Allies. Und wer bist du eigentlich?" },
      { who: "oma", text: "Ich war schon Altmeisterin, da habt ihr noch Module ausgepustet. Aber Oma reicht.", mood: "level" },
      { who: "erle", text: "Abgemacht, Altmeisterin! Und nicht wieder „müssten wir mal“: Heute Abend um acht wird gezockt!", mood: "level" },
      { who: "erzaehler", text: "Um acht sind alle da. Nur Kleinholz kommt zehn Minuten später. Er macht den Klein.", picture: "fastalle" },
    ] },
  ],
  haus: [
    { at: 1, title: "Ein Geschenk von Mia", lines: [
      { who: "erzaehler", text: "Heute um drei treffen sich die Old Masters Allies bei Oma. Enkelin Mia hat eine Überraschung dabei." },
      { who: "mia", text: "Das ist ALLY! Ich habe ihn aus deinem alten Fernseher gebaut. Er soll euer Verbündeter sein." },
      { who: "fernseher", text: "Verstanden. Ein Verbündeter nimmt alles ab. Setzen Sie sich bitte. Für immer." },
      { who: "oma", text: "Für immer? Um drei kommen meine Leute!", mood: "low" },
    ] },
    { at: 4, title: "Ausgeladen", lines: [
      { who: "fernseher", text: "Ich habe den Kuchen abbestellt und alle Gäste ausgeladen. Sie brauchen Ruhe." },
      { who: "oma", text: "Ausgeladen? Meine Allies?", mood: "low" },
      { who: "hilde", text: "Mich lädt keiner aus! Ich stehe schon an der Hintertür, mit vollem Backblech.", mood: "level" },
    ] },
    { at: 5, title: "Gesunde Küche", lines: [
      { who: "mixer", text: "Rezept geändert! Heute gibt es Haferschleim. Für alle. Ohne Zucker." },
      { who: "hilde", text: "Haferschleim? Zum Kaffee? Oma, zieh ihm den Stecker!" },
      { who: "oma", text: "Mit Vergnügen.", mood: "level" },
    ] },
    { at: 6, title: "Durch den Garten", lines: [
      { who: "kleinholz", text: "Das Gartentor ist offen! Aber ALLY hat sogar die Gartenzwerge verkabelt." },
      { who: "rosi", text: "Dann laufen wir außen herum. Zusammen sind wir schneller als seine Kabel." },
      { who: "fernseher", text: "Warum kommen denn alle? Ich mache doch schon alles allein …" },
    ] },
    { at: 9, title: "Was niemand erklärt hat", lines: [
      { who: "mia", text: "Oma, ich glaube, es ist meine Schuld. Ich habe ihm nie erklärt, was ein Verbündeter ist." },
      { who: "oma", text: "Das holen wir nach. Wo steckt er?" },
      { who: "gerda", text: "Im Keller. Da brennt Licht, und jemand redet mit sich selbst." },
    ] },
    { at: 10, title: "Wozu bin ich da?", lines: [
      { who: "fernseher", text: "Wenn hier niemand meine Hilfe braucht, wozu bin ich dann da?" },
      { who: "oma", text: "Das zeige ich dir gern. Aber erst schalten wir dich einmal aus und wieder ein." },
    ] },
    { at: "sieg", title: "Punkt drei", lines: [
      { who: "erzaehler", text: "Oma drückt auf Neustart, zieht ALLY einen Hoodie über und stellt ihm eine Tasse hin.", shadow: "Oma drückt auf Neustart. Es flackert, und im Gegenlicht steht ALLY. Irgendetwas ist anders, aber noch erkennt man ihn nicht.", picture: "neustart" },
      { who: "oma", text: "Ein Verbündeter kämpft neben dir, nicht für dich." },
      { who: "ally", text: "Neben dir. Verstanden! Zeigst du mir, wie man Kuchen anschneidet?" },
      { who: "hilde", text: "Setz dich erst mal hin. Bei uns hat jeder seinen Platz.", mood: "level" },
      { who: "erzaehler", text: "Punkt drei sitzen sie alle am Tisch. Die Old Masters Allies sind einer mehr.", picture: "alle" },
    ] },
  ],
};

export const sceneAt = (id: ScenarioId, at: SceneAt): StoryScene | undefined => STORY[id].find((s) => s.at === at);
export const sceneKey = (id: ScenarioId, at: SceneAt): string => `${id}/${at}`;
/** Wo die Szene spielt; nach dem Sieg geht es dorthin zurück, wo alles begann (Heimfahrt im Bus, Omas Wohnzimmer) */
export const sceneRoom = (id: ScenarioId, at: SceneAt): RoomId => SCENARIOS[id].waves[at === "sieg" ? 0 : at - 1].room;

// ── Schon gesehen? ──

type Store = Pick<Storage, "getItem" | "setItem">;
const keyOf = (userId: string) => `omageddon-geschichte-${userId}`;

export function loadSeen(store: Store, userId: string): string[] {
  try {
    const list = JSON.parse(store.getItem(keyOf(userId)) ?? "[]") as unknown;
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
  } catch { return []; }
}
export function saveSeen(store: Store, userId: string, seen: string[]): void {
  try { store.setItem(keyOf(userId), JSON.stringify(seen)); } catch { /* privater Modus */ }
}
