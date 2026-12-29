// ============================================
// OMAgeddon — was das Kaffeekränzchen am Küchentisch sagt
// ============================================
// Am Tisch sitzen bis zu vier von denen, mit denen man gerade nicht spielt. Eine Person kommentiert den Lauf: zuerst, was
// gleich wichtig wird (Endgegner), dann, wie es lief, sonst ein Tipp zum nächsten Raum oder etwas Tratsch.
// In den Kapiteln gibt es nur Oma und die drei Gründer: Hilde, Rosi und Gerda kommen in der Geschichte nicht vor. Jeder Raum
// eines Kapitels braucht deshalb Sprüche von mindestens zweien der vier.

import { ENEMIES, HERO_IDS, type HeroId, type RoomId } from "./data";
import type { OmageddonEngine } from "./engine";

type Line = [HeroId, string];
const CHAPTER_CREW: HeroId[] = ["oma", "erle", "kleinholz", "siltstorm"];
/** Wer bei diesem Lauf zum Kaffeekränzchen gehört, ohne die eigene Figur */
const company = (g: OmageddonEngine): HeroId[] => (g.endless || g.custom ? HERO_IDS : CHAPTER_CREW).filter((h) => h !== g.hero);
export interface Talk { hero: HeroId; happy: boolean; text: string; aboutRoom: boolean }

const BOSS: Line[] = [
  ["kleinholz", "Gleich kommt {boss}. Das wird Kleinholz! Also, nicht ich."], ["oma", "Gleich kommt {boss}. Pack ein, was du tragen kannst."],
  ["hilde", "Gleich kommt {boss}. Mit leerem Magen gehst du mir da nicht hin!"], ["gerda", "Gleich kommt {boss}. Ich habe auf dich gesetzt."],
  ["erle", "Gleich kommt {boss}. Kopf hoch, Bass an, den schaffst du!"], ["siltstorm", "Gleich kommt {boss}. Dafür gibt es bestimmt ein Programm. Moment …"],
];
const CLOSE: Line[] = [
  ["rosi", "Das war knapp. Setz dich, trink was, und dann lauf schneller!"], ["hilde", "Du bist ja ganz blass! Iss erst mal was."],
  ["oma", "Das war aber knapp, Schätzchen. Nimm dir was zum Durchhalten mit."], ["kleinholz", "Knapp daneben ist auch vorbei! Ich kenne das."],
  ["erle", "Puh, das war knapp! Setz dich, durchatmen, was essen."], ["siltstorm", "Das war knapp. Mein Programm hat kurz weggesehen."],
];
const FLAWLESS: Line[] = [
  ["hilde", "Kein einziger Treffer! Dafür gibt es ein extra großes Stück."], ["rosi", "Keine Schramme im Lack! So fährt man ein Rennen."],
  ["gerda", "Kein Treffer? Entweder du schummelst, oder ich habe dir was beigebracht."],
  ["erle", "Kein Treffer? Mir reicht ja Platz vier. Aber das war stark!"], ["siltstorm", "Null Treffer! Ich habe mitgezählt. Extra programmiert."],
  ["oma", "Nicht ein Kratzer! Das hast du von mir."], ["kleinholz", "Kein Treffer! Und ich habe es verpasst. War kurz weg."],
];
const HEIRLOOM: Line[] = [
  ["oma", "Das Erbstück da hüte ich seit 1962. Aber für dich mache ich eine Ausnahme."], ["gerda", "Siehst du das Erbstück? Wenn du es nicht nimmst, nehme ich es."],
  ["kleinholz", "Das Erbstück da ist noch echte Handarbeit. Greif zu!"],
  ["erle", "Ein Erbstück! Wenn du das nicht nimmst, frage ich Oma, ob ich darf."], ["siltstorm", "So ein Erbstück kommt selten. Ich habe es ausgerechnet."],
];
const RICH: Line[] = [
  ["gerda", "Ich wette, unter den nächsten vier ist was Gutes. Lass neu auftischen!"], ["kleinholz", "So viele Münzen! Kauf was Ordentliches, das hält ewig."],
  ["hilde", "Vom Sparen wird niemand satt. Greif zu!"],
  ["erle", "So viele Münzen? Dann geht der Kuchen heute auf dich!"], ["siltstorm", "Dein Geldbeutel läuft über. Das ist kein Fehler, das darfst du ausgeben."], ["oma", "Das letzte Hemd hat keine Taschen. Gönn dir was, Schätzchen."],
];
const ROOM: Record<RoomId, Line[]> = {
  wohnzimmer: [["rosi", "Im Wohnzimmer ist Platz. Da kannst du richtig Gas geben."], ["hilde", "Ab ins Wohnzimmer. Aber Schuhe aus!"], ["oma", "Im Wohnzimmer hast du Platz. Nur den Teppich lass mir heil!"], ["kleinholz", "Im Wohnzimmer steht wenig im Weg. Außer mir vielleicht."]],
  kueche: [["hilde", "In meiner Küche ist der Boden nass. Pass auf den Pfützen auf!"], ["rosi", "In der Küche rutschst du auf den Pfützen. Nimm die Kurven weit!"], ["erle", "In der Küche liegen Pfützen. Da rutscht selbst ein Profi aus!"], ["kleinholz", "In der Küche ist es glatt. Frag nicht, woher ich das weiß."]],
  garten: [["oma", "Draußen im Garten halten meine Zwerge Schüsse auf."], ["hilde", "Lauf im Garten um die Beete herum, die halten Gegner auf."], ["erle", "Im Garten laufen wir immer außen um die Beete. Die halten Gegner auf!"]],
  keller: [["siltstorm", "Im Keller geben dir die Fernseher Deckung. Einer läuft sogar noch."], ["gerda", "Im Keller sitzt es sich gut hinter den Fernsehern."], ["kleinholz", "Stell dich im Keller hinter die Fernseher. Die sind noch solide gebaut."]],
  reisebus: [["rosi", "Im Bus rutscht in jeder Kurve alles zur Seite. Herrlich!"], ["oma", "Halt dich im Bus gut fest, wenn das Kurvenschild kommt."], ["erle", "Gleich rutscht im Bus wieder alles. Ich zähle danach durch!"], ["kleinholz", "Die Sitze im Bus sind fest verschraubt. Ich habe nachgesehen."]],
  raststaette: [["kleinholz", "In der Raststätte stehst du hinter den Stehtischen sicher vor Schüssen."], ["hilde", "Der Kaffee an der Raststätte taugt nur zum Ausrutschen."], ["oma", "Pass an der Raststätte auf den verschütteten Kaffee auf."], ["siltstorm", "An der Raststätte ist der Boden glatt. Der Kaffee übrigens auch."]],
  kurpark: [["oma", "Im Kurpark drehst du am besten Runden um den Brunnen."], ["rosi", "Der Brunnen im Kurpark? Ein Kreisverkehr! Immer schön rundherum."], ["erle", "Der Hirsch im Kurpark? Der gehört quasi zu uns. Geh in Deckung!"], ["siltstorm", "Der Brunnen im Kurpark hält Schüsse auf. Einfach außen herum."]],
  verkaufssaal: [["gerda", "Im Verkaufssaal unterschreibst du nichts! Und bleib hinter den Tischen."], ["kleinholz", "Die Verkaufstische sind stabil. Stell dich dahinter."], ["erle", "Letzter Halt: der Verkaufssaal. Da holen wir alle raus!"], ["oma", "Im Verkaufssaal kauft hier niemand was. Hinter die Tische!"]],
  lankeller: [["siltstorm", "Im LAN-Keller hängt alles an einer Sicherung. Rate mal, welcher."], ["oma", "Geht im LAN-Keller das Licht aus, bleib ganz ruhig und lauf weiter."], ["erle", "LAN-Keller! Wer den Toaster einsteckt, sitzt gleich im Dunkeln."]],
  bolzplatz: [["erle", "Auf dem Bolzplatz liegt ein riesiger Ball. Schubs ihn mitten in die Gegner!"], ["rosi", "Nimm auf dem Bolzplatz ordentlich Anlauf. Der Ball räumt alles ab."]],
  schreinerei: [["kleinholz", "In meiner Schreinerei laufen die Bänder. Lass dich ruhig mal mitnehmen."], ["oma", "Auf Kleinholz’ Bändern bist du schneller, wenn du mit ihnen läufst."]],
};
const CHAT: Line[] = [
  ["hilde", "Nimm ruhig zwei Stück. Ihr seid doch alle viel zu dünn."], ["rosi", "Trink aus, ich habe den Motor laufen lassen."],
  ["gerda", "Wer verliert, macht den Abwasch. Also gewinn lieber."], ["kleinholz", "Zwei gleiche Waffen? Gib her, ich leime sie zusammen."],
  ["oma", "Kaffee ist fertig. Und danach zeigen wir es denen."], ["rosi", "Wer steht, der rostet. Immer in Bewegung bleiben!"],
  ["gerda", "Gefällt dir was, aber das Geld reicht nicht? Schloss dran und warten."], ["hilde", "Der Kater schläft seit Welle eins. Der hat es gut."],
  ["erle", "Iss was. Und Finger weg von der Banane, die ist meine!"], ["siltstorm", "Ich programmiere gerade einen Kuchenzähler. Den braucht keiner, ich weiß."],
  ["erle", "Heute Abend um acht wird gezockt. Ich habe dich schon eingetragen."], ["kleinholz", "Bin wieder da! Hab ich was verpasst?"],
  ["kleinholz", "Gut, dass die Waffen selbst zielen. Ich hätte ja Kartoffel-Aim."],
];

export function tableTalk(g: OmageddonEngine): Talk {
  const { flawless, hpLeft } = g.waveReport, now = g.waveDef(g.wave), next = g.waveDef(g.wave + 1);
  const newRoom = next.room !== now.room;
  const pool = next.boss ? BOSS : hpLeft < 0.25 ? CLOSE : g.offers.some((o) => o.type === "item" && o.rarity === 3) ? HEIRLOOM : newRoom ? ROOM[next.room] : flawless ? FLAWLESS : g.coins >= g.offers.reduce((sum, o) => sum + o.price, 0) ? RICH : CHAT;
  const there = company(g), lines = pool.filter(([hero]) => there.includes(hero));
  const [hero, text] = lines[g.wave % lines.length];
  return { hero, happy: pool === FLAWLESS || pool === RICH || pool === HEIRLOOM, text: text.replace("{boss}", next.boss ? inSentence(ENEMIES[next.boss].name) : ""), aboutRoom: pool === ROOM[next.room] };
}

/** Name mitten im Satz: „der Vollautomat“, „das Küchenwunder 3000“, aber „ALLY“ */
const inSentence = (name: string): string => name.replace(/^Der /, "der ").replace(/^Küchenwunder/, "das Küchenwunder");

/** Wer am Tisch sitzt: bis zu vier der anderen, jede Welle etwas anders gemischt, und immer die Person, die gerade spricht */
export function guests(g: OmageddonEngine, speaker: HeroId): HeroId[] {
  const others = company(g).filter((h) => h !== speaker);
  const seated = [speaker, ...[0, 1, 2].map((i) => others[(g.wave + i) % others.length])];
  return HERO_IDS.filter((h) => seated.includes(h));
}
