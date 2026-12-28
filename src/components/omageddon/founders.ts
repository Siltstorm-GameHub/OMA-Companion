// ============================================
// OMAgeddon — die drei Gründer Kleinholz, Erle und Siltstorm als Vektorgrafik, dazu der Hirsch im Kurpark
// ============================================
// Gleiche Maße wie heroes.ts (Kugelradius rund 200, 0/0 ist die Mitte), Verlauf „lens“ je Stimmung aus sprites.ts.

import type { FounderId } from "@/lib/omageddon/story";
import type { Mood } from "./sprites";
import { circle as c, ellipse as el, fill, INK, ink, line, linear, mirror, rect, sprite } from "./svg";

const both = (s: string) => s + mirror(s);
const lin = (id: string, s: string[], d = 'x2="1" y2="1"') => linear(id, d, s.map((k, i): [number, string] => [i / (s.length - 1), k]));
const O = ink(13), T = ink(8);
const twice = (d: string, col: string, w: number) => line(d, INK, w + 22) + line(d, col, w);

export const FOUNDER_DEFS = lin("gsk1", ["#f3bd9c", "#d99878", "#a3614e"], 'x2="1" y2="0"') + lin("gsk2", ["#f8cdb0", "#e5a98a", "#b0705f"], 'x2="1" y2="0"') + lin("gsk3", ["#fbd6bd", "#ebb497", "#b97c69"], 'x2="1" y2="0"')
  + lin("braun", ["#8d5a34", "#5f3820", "#341c10"]) + lin("bart", ["#9a6238", "#6b3f23", "#3a2012"], 'x2=".3" y2="1"') + lin("blond", ["#fff0a8", "#f2c14a", "#b07a1c"]) + lin("weizen", ["#ffeeb8", "#e6bd62", "#a5782b"])
  + lin("signal", ["#ffb03a", "#f9701a", "#a8380a"]) + lin("hoodie", ["#4b7cf0", "#2a4fc0", "#142a72"]) + lin("muschel", ["#565c80", "#2f3350", "#181a2c"]) + lin("gmess", ["#ffe9a3", "#d99a2b", "#7c4a10"])
  + `<pattern id="flanell" width="52" height="52" patternUnits="userSpaceOnUse"><rect width="52" height="52" fill="#d2333f"/><rect width="24" height="52" fill="#3a0f1c" opacity=".5"/><rect width="52" height="24" fill="#3a0f1c" opacity=".5"/><path d="M38 0V52M0 38H52" stroke="#ffd9a0" stroke-width="3" opacity=".7"/></pattern>`;

const SHADE = "M60 178C130 130 160 60 150 -40L196 -30C204 60 160 150 60 178Z";
const COLLAR = "M-172 112C-110 160 110 160 172 112C184 136 180 158 160 172C90 214 -90 214 -160 172C-180 158 -184 136 -172 112Z";
const head = (sk: string, rx: number) => el(0, 0, rx, 186, `url(#${sk})`, O) + fill(SHADE, "#5a2428", 'opacity=".3"');
const pupil = (x: number, y: number, r = 12) => fill(`M${x - 36} ${y + 4}Q${x} ${y - 26} ${x + 36} ${y + 4}Q${x} ${y + 26} ${x - 36} ${y + 4}Z`, "#07201e", 'opacity=".8"') + c(x, y + 1, r, "#fff");
const teeth = (x: number, y: number) => `<g transform="translate(${x} ${y})">${fill("M-44 -14H44V14H-44Z", "#fff", T)}${line("M-22 -14V14M0 -14V14M22 -14V14", INK, 5)}</g>`;
/** KleinstormTV: der kleine Fernseher */
export const tvPin = (x: number, y: number, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${line("M-10 -26L-22 -46M10 -26L22 -46", INK, 14)}${line("M-10 -26L-22 -46M10 -26L22 -46", "#eef1fa", 6)}${rect(-34, -28, 68, 52, 12, "#eef1fa", T)}${rect(-23, -18, 46, 32, 7, "#16908d", ink(5))}${line("M-13 -6L-3 -12", "#d6fff8", 5)}</g>`;
/** Old Masters: das Geweih */
export const deerPin = (x: number, y: number, s = 1) => { const a = "M-4 14C-12 -4 -30 0 -32 -26M-17 -3C-16 -12 -14 -16 -12 -22M-28 -8C-36 -10 -40 -14 -42 -20"; return `<g transform="translate(${x} ${y}) scale(${s})">${c(0, 0, 48, "url(#gmess)", O)}${both(line(a, "#3a1c08", 9))}${fill("M-9 8H9L6 30Q0 36 -6 30Z", "#3a1c08")}</g>`; };

/** Schreiner und Streamer: Vollbart, Holzfällerhemd, Schutzbrille auf der Stirn, Headset */
const kleinholz = (mood: Mood) => {
  const low = mood === "low";
  const eye = (x: number) => el(x, 2, 40, 42, "#fff", T) + c(x + (x < 0 ? 6 : -6), 6, 21, "#4b2c18", ink(5)) + c(x + (x < 0 ? 0 : -12), -2, 8, "#fff");
  const curl = (x: number, y: number, r: number) => `<g transform="translate(${x} ${y}) rotate(${r})">${line("M-20 8C-22 -18 16 -22 18 0C18 16 -4 16 -4 2", INK, 17)}${line("M-20 8C-22 -18 16 -22 18 0C18 16 -4 16 -4 2", "#ffdf9e", 8)}</g>`;
  return fill("M-176 112C-262 126 -304 170 -306 236C-200 288 200 288 306 236C304 170 262 126 176 112Z", "url(#flanell)", O) + both(line("M-206 142C-236 176 -240 214 -234 248", INK, 7))
    + twice("M-226 0C-250 -290 250 -290 226 0", "#565c80", 26)
    + line("M178 -86L286 -236", INK, 44) + line("M178 -86L272 -217", "#f97316", 24) + line("M184 -98L266 -212", "#ffc27a", 6) + fill("M259 -208L281 -192L300 -254Z", "#f2d2ae", T) + fill("M290 -226L297 -221L300 -254Z", INK)
    + head("gsk1", 224)
    + fill("M-216 -14C-232 -150 -132 -212 0 -212C132 -212 232 -150 216 -14C204 -72 178 -112 120 -122C40 -134 -40 -134 -120 -122C-178 -112 -204 -72 -216 -14Z", "url(#braun)", O) + line("M-150 -150C-110 -182 -60 -194 -10 -196", "#c08a5a", 9)
    + fill("M-216 -66Q0 -146 216 -66L219 -40Q0 -118 -219 -40Z", "#23253a", T)
    + fill("M-150 -158Q0 -196 150 -158Q166 -110 140 -82Q70 -96 22 -84Q0 -106 -22 -84Q-70 -96 -140 -82Q-166 -110 -150 -158Z", "url(#lens)", ink(24)) + line("M-150 -158Q0 -196 150 -158Q166 -110 140 -82Q70 -96 22 -84Q0 -106 -22 -84Q-70 -96 -140 -82Q-166 -110 -150 -158Z", "#ffb03a", 10)
    + fill("M-128 -146L-84 -156L-108 -102L-130 -104Z", "#fff", 'opacity=".85"') + fill("M56 -160L78 -157L52 -104L36 -104Z", "#fff", 'opacity=".55"')
    + eye(-80) + eye(80)
    + (low ? both(fill("M-140 -62L-24 -20L-30 8L-144 -28Z", "url(#braun)", T)) : both(fill("M-134 -42Q-84 -78 -30 -48L-36 -22Q-84 -48 -128 -16Z", "url(#braun)", T)))
    + fill("M-222 -6C-246 118 -206 222 -112 246C-84 282 -34 268 0 288C34 268 84 282 112 246C206 222 246 118 222 -6C206 56 168 78 122 74C74 70 42 84 0 84C-42 84 -74 70 -122 74C-168 78 -206 56 -222 -6Z", "url(#bart)", O)
    + both(line("M-186 96C-184 150 -160 190 -126 212M-128 118C-128 164 -110 204 -80 232M-54 196C-46 220 -34 236 -20 248", "#c28a55", 8, 'opacity=".75"'))
    + (low ? teeth(0, 138) : fill("M-70 118Q0 138 70 118Q54 180 0 180Q-54 180 -70 118Z", "#7c2530", T) + fill("M-58 125Q0 142 58 125L52 142Q0 156 -52 142Z", "#fff"))
    + both(fill("M0 74C36 56 82 62 112 92C124 104 138 104 150 96C142 134 92 142 56 126C32 118 12 112 0 104Z", "url(#braun)", T))
    + el(0, 56, 38, 29, "url(#gsk1)", T) + el(-10, 48, 11, 6, "#fff", 'opacity=".5"') + both(c(-140, 50, 24, "#ff6f7d", 'opacity=".4"'))
    + curl(-96, 206, 10) + curl(112, 178, -40)
    + both(rect(-262, -58, 58, 116, 26, "url(#muschel)", O) + rect(-250, -34, 14, 68, 7, "#2dd4bf"))
    + twice("M-232 56C-226 122 -186 150 -128 148", "#565c80", 11) + el(-112, 148, 25, 18, "#23253a", T) + c(-236, 82, 12, "#ff3b4d", T);
};

/** Kopfhörer auf den Ohren: Bügel hinter den Haaren, Muscheln davor */
const band = twice("M-206 20C-236 -300 236 -300 206 20", "#565c80", 22);
const cups = (c: string) => both(rect(-250, -46, 62, 116, 26, "url(#muschel)", O) + rect(-238, -22, 14, 68, 7, c));

/** Organisator mit Techno im Blut: Spikes, sportliche Brille, Signaljacke, Kopfhörer um den Hals */
const erle = (mood: Mood, worn = false) => {
  const low = mood === "low";
  const glass = "M-164 -40Q-90 -56 -24 -36Q-14 6 -36 40Q-90 58 -146 38Q-170 6 -164 -40Z";
  return both(el(-196, 18, 28, 40, "url(#gsk2)", O)) + (worn ? band : "") + head("gsk2", 198)
    + fill("M-200 6C-222 -30 -226 -70 -216 -104L-258 -138L-202 -158L-232 -226L-164 -212L-170 -292L-106 -248L-84 -336L-34 -262L12 -350L46 -262L112 -326L122 -242L188 -272L182 -196L244 -196L212 -142L256 -106L214 -94C226 -60 222 -28 200 6C196 -34 184 -58 168 -74L138 -58L122 -108L84 -76L58 -122L18 -84L-14 -126L-50 -82L-88 -116L-110 -70L-146 -88L-170 -56C-186 -40 -196 -20 -200 6Z", "url(#blond)", O)
    + line("M-168 -160L-184 -190M-120 -186L-130 -230M-62 -200L-76 -270M8 -206L10 -286M76 -198L94 -268M136 -180L160 -224M176 -142L206 -164", "#fff7cf", 10) + line("M-90 -150L-94 -178M-22 -160L-26 -200M50 -154L56 -192M112 -138L124 -166", "#b98325", 8)
    + (low ? both(fill("M-160 -86L-36 -50L-40 -26L-162 -62Z", "#c98f28", T)) : fill("M-160 -66Q-96 -94 -36 -66L-40 -46Q-96 -68 -154 -46Z", "#c98f28", T) + fill("M36 -80Q96 -112 160 -78L154 -58Q96 -86 42 -60Z", "#c98f28", T))
    + both(fill(glass, "url(#lens)", ink(24)) + line(glass, "#c6ff3d", 11)) + line("M-24 -10Q0 -20 24 -10", INK, 26) + line("M-24 -10Q0 -20 24 -10", "#c6ff3d", 11) + both(line("M-168 -20L-196 -12", INK, 24) + line("M-168 -20L-194 -13", "#c6ff3d", 10))
    + fill("M-146 -28L-106 -36L-128 24L-146 18Z", "#fff", 'opacity=".85"') + fill("M58 -36L76 -38L54 26L42 20Z", "#fff", 'opacity=".6"') + pupil(-92, 2) + pupil(94, 2)
    + line("M-14 58Q4 74 18 58", "#8a4a3c", 9) + both(c(-140, 80, 24, "#ff6f7d", 'opacity=".35"')) + both([[-128, 120], [-104, 136], [-80, 148], [-112, 112], [-90, 126]].map(([x, y]) => c(x, y, 4, "#a8783a", 'opacity=".7"')).join(""))
    + (low ? teeth(6, 108) : fill("M-66 84Q10 106 84 74Q78 142 14 142Q-46 140 -66 84Z", "#7c2530", T) + fill("M-55 91Q12 110 74 85L68 105Q12 126 -46 108Z", "#fff"))
    + fill(COLLAR, "url(#signal)", O) + line("M-156 160C-90 198 90 198 156 160", "#eaffb0", 15) + line("M-156 160C-90 198 90 198 156 160", "#ffffff", 5)
    + (worn ? cups("#c6ff3d") : twice("M-196 96C-190 138 -168 164 -140 178", "#565c80", 16) + twice("M196 96C190 138 168 164 140 178", "#565c80", 16)
    + both(`<g transform="translate(-164 168) rotate(18)">${rect(-42, -48, 84, 96, 36, "url(#muschel)", O)}${c(0, 0, 27, "none", 'stroke="#c6ff3d" stroke-width="11"')}${c(0, 0, 9, "#c6ff3d")}</g>`))
    + deerPin(0, 204, .92);
};

/** Nerd: Frisur, Brille und Augen wie in seinem Logo, dazu Kapuzenpulli mit Merkzettel */
const siltstorm = (mood: Mood, worn = false) => {
  const low = mood === "low";
  // Brille in den Maßen des Logos (Mitte 497/480)
  const frame = "M0 -96C63 -108 143 -133 211 -133Q263 -137 309 -130L385 -116Q400 -112 398 -88Q397 -68 379 -60C361 -34 367 0 355 40C343 86 319 114 288 127H171C99 120 59 60 31 -22Q25 -40 0 -40C-0 -40 -25 -40 -31 -22C-59 60 -99 120 -171 127H-288C-319 114 -343 86 -355 40C-367 0 -361 -34 -379 -60Q-397 -68 -398 -88Q-400 -112 -385 -116L-309 -130Q-263 -137 -211 -133C-143 -133 -63 -108 0 -96Z";
  const lens = "M61 -62C143 -82 243 -100 343 -78C319 -40 323 0 309 40C295 82 263 92 223 90C143 86 113 60 91 10C75 -26 77 -44 61 -62Z";
  const eye = low ? "M130 -14L222 -40Q226 10 178 14Q138 16 130 -14Z" : "M128 2A48 48 0 0 1 224 2Q226 18 210 13Q176 -6 142 13Q126 18 128 2Z";
  const glasses = `<g transform="translate(0 14) scale(.56)">${fill(frame, "#262c52", ink(24))}${both(fill(lens, "url(#lens)", ink(9)) + fill(eye, "#07201e") + (low ? c(176, -6, 10, "#fff") : c(160, -22, 9, "#fff")))}${fill("M-318 -64L-272 -74L-292 20L-306 10Z", "#fff", 'opacity=".75"')}${fill("M92 -56L134 -68L122 20L106 0Z", "#fff", 'opacity=".55"')}${line("M-372 -94L-306 -110Q-250 -117 -200 -112C-140 -110 -80 -92 -40 -84", "#7f8cd0", 11)}</g>`;
  const hair = "M-206 20C-222 -92 -176 -178 -97 -200C-50 -213 -34 -235 -56 -257Q-58 -263 -44 -261C-8 -253 -14 -235 -16 -224C14 -225 26 -240 6 -264Q8 -270 20 -266C46 -252 46 -235 30 -219C52 -221 60 -232 62 -246Q70 -252 78 -244C84 -228 74 -214 58 -205C74 -206 82 -210 84 -217Q94 -221 96 -214C96 -208 90 -203 84 -200C176 -178 222 -92 206 20C196 -22 176 -46 146 -56C118 -106 70 -128 28 -122C14 -118 8 -114 0 -112C-8 -114 -14 -118 -28 -122C-70 -128 -118 -106 -146 -56C-176 -46 -196 -22 -206 20Z";
  return fill("M-206 66C-262 90 -262 176 -196 200C-90 252 90 252 196 200C262 176 262 90 206 66Z", "url(#hoodie)", O) + line("M-222 116C-226 150 -206 172 -180 184", "#9db8ff", 9)
    + both(el(-200, 30, 28, 42, "url(#gsk3)", O)) + (worn ? band : "") + head("gsk3", 200)
    + both(c(-110, 106, 24, "#ff6f7d", 'opacity=".3"') + [[-122, 104], [-102, 114], [-106, 98]].map(([x, y]) => c(x, y, 5, "#b9705a")).join(""))
    + fill(hair, "url(#weizen)", `${ink(19)} paint-order="stroke"`) + line("M-172 -106C-154 -158 -116 -185 -70 -195M-30 -249C-22 -238 -24 -227 -34 -215M28 -251C34 -240 30 -229 20 -218M-40 -160C-14 -168 20 -168 46 -160", "#fffbe0", 9) + line("M168 -112C150 -150 122 -176 90 -192", "#b98a34", 8)
    + (low ? both(fill("M-132 -112L-26 -84L-30 -64L-134 -90Z", "#b98a34", T)) : "")
    + glasses + (worn ? cups("#9db8ff") : "")
    + line("M-14 82Q0 94 14 82", "#96584a", 9)
    + (low ? teeth(0, 124) : fill("M-46 106Q4 122 58 100Q50 150 6 150Q-34 148 -46 106Z", "#7c2530", T) + fill("M-36 112Q6 124 48 108L43 124Q6 136 -30 126Z", "#fff"))
    + fill("M-184 112C-110 172 110 172 184 112C204 140 196 168 170 184C90 226 -90 226 -170 184C-196 168 -204 140 -184 112Z", "url(#hoodie)", O) + line("M-162 150C-90 190 90 190 162 150", "#142a72", 9)
    + twice("M-58 186C-62 214 -56 232 -66 254", "#f4f6fc", 9) + twice("M58 186C62 210 54 226 64 244", "#f4f6fc", 9) + tvPin(0, 210, .95)
    + `<g transform="translate(156 172) rotate(12) scale(.8)">${rect(-46, -44, 92, 88, 6, "#ffe45c", O)}${line("M-28 -18L-20 -10L-8 -26M-28 14L-20 22L-8 6", "#1d7a45", 8)}${line("M6 -14H30M6 18H30", "#6b5410", 8)}</g>`;
};


/** Im Spiel etwas kleiner, damit Bart und Anhänger nicht über den Schuhen hängen. `still`: Standbild in voller Größe */
const inGame = (art: (mood: Mood) => string, scale: number, up: number) => (mood: Mood, still: boolean) => (still ? art(mood) : `<g transform="translate(0 ${-up}) scale(${scale})">${art(mood)}</g>`);
export const FOUNDERS: Record<FounderId, (mood: Mood, still: boolean) => string> = { kleinholz: inGame(kleinholz, 0.88, 32), erle: inGame(erle, 0.93, 14), siltstorm: inGame(siltstorm, 0.94, 14) };
/** Ohne Verkleinerung, für die Plätze im Raum (friends.ts). `worn`: Kopfhörer auf den Ohren */
export const founderArt = (id: FounderId, mood: Mood, worn: boolean): string => ({ kleinholz, erle, siltstorm })[id](mood, worn);
const url = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

/** Der Hirsch aus dem Old-Masters-Logo, von der Seite, das Gesicht zu uns: steht da und muss keinem was beweisen */
export const DEER_SPRITE = (() => {
  const antler = "M52 -128C70 -190 150 -196 172 -262C184 -298 176 -326 168 -348M96 -186C92 -226 84 -252 66 -280M146 -216C190 -222 222 -246 236 -284M176 -286C200 -296 214 -312 220 -334";
  const face = both(twice(antler, "#e6c58d", 26)) + both(line("M66 -150C92 -186 140 -198 160 -238", "#fff0c9", 7))
    + both(fill("M84 -84C130 -128 196 -128 224 -98C206 -44 146 -26 92 -44Z", "url(#fell)", ink(18)) + fill("M114 -78C146 -102 180 -104 200 -92C184 -62 146 -52 114 -58Z", "#f0b9a0"))
    + fill("M0 -140C78 -140 116 -92 104 -22C96 28 70 58 62 104C56 146 34 164 0 164C-34 164 -56 146 -62 104C-70 58 -96 28 -104 -22C-116 -92 -78 -140 0 -140Z", "url(#fell)", ink(18))
    + fill("M0 50C36 50 52 76 48 108C44 140 26 150 0 150C-26 150 -44 140 -48 108C-52 76 -36 50 0 50Z", "#f0d9b4")
    + both(el(-58, -14, 21, 25, "#1a0d08", T) + c(-52, -24, 8, "#fff") + line("M-90 -50Q-62 -66 -34 -50", "#5f3820", 10))
    + fill("M-32 74Q0 58 32 74Q30 104 0 110Q-30 104 -32 74Z", "#2a1610", T) + el(-9, 77, 9, 5, "#fff", 'opacity=".55"') + line("M0 110V124M-24 128Q0 142 24 128", "#5f3820", 8);
  /** Bein mit Huf, Ansatz bei x/y. Oben ohne Kontur, damit es aus dem Körper wächst. `back`: Hinterbein mit Schenkel und Sprunggelenk */
  const leg = (x: number, y: number, back: boolean, near: boolean) => {
    const at = (d: string) => d.replace(/(-?\d+) (-?\d+)/g, (_, a, b) => `${+a + x} ${+b + y}`);
    const left = back ? "M-46 -62C-72 -10 -30 44 -4 90C4 118 -14 150 -14 188" : "M-26 -20C-28 40 -20 70 -18 96C-18 130 -16 160 -16 188", right = back ? "C22 154 38 126 38 94C40 60 40 20 38 -30" : "C20 160 20 130 22 96C26 66 34 30 32 -20";
    return fill(at(`${left}L20 188${right}Z`), near ? "url(#leib)" : "#6b3f23") + line(at(left), INK, 13) + line(at(`M20 188${right}`), INK, 13) + fill(at("M-20 184L22 184L30 218Q2 226 -28 218Z"), "#2a1610", O);
  };
  return sprite(
    leg(8, 78, false, false) + leg(122, 78, true, false)
    + fill("M196 -34C226 -62 250 -46 244 -14C238 14 214 26 196 14Z", "#f0d9b4", O)
    + fill("M-118 -96C-150 -20 -150 54 -122 98C-96 136 -30 128 24 126C84 126 122 140 176 122C226 104 232 26 210 -20C190 -58 130 -56 84 -50C36 -44 8 -66 0 -110Z", "url(#leib)", O)
    + fill("M-34 122C20 116 84 118 120 128C96 138 14 138 -34 122Z", "#f0d9b4")
    + [[96, -14], [136, -20], [172, -6], [104, 22], [60, -8], [68, 28]].map(([x, y]) => el(x, y, 9, 7, "#f7dcae", 'opacity=".8"')).join("")
    + leg(-64, 82, false, true) + leg(184, 78, true, true)
    + fill("M-122 -40C-158 0 -160 60 -134 96L-116 74L-104 114L-82 82L-62 112L-46 74L-26 90C-14 40 -22 -10 -36 -40Z", "#f0d9b4", O) + line("M-118 14L-112 46M-86 20L-84 56M-56 16L-58 46", "#c9a273", 7)
    + `<g transform="translate(-78 -86) scale(.66)">${face}</g>`,
    [-262, -340, 530, 652], 0.235, lin("fell", ["#c98d55", "#96592f", "#5a3018"]) + lin("leib", ["#c08450", "#9a5c31", "#6e3f21"], 'gradientUnits="userSpaceOnUse" x1="-90" y1="-90" x2="150" y2="310"'),
  );
})();
export const DEER = url(DEER_SPRITE.svg);
