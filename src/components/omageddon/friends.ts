// ============================================
// OMAgeddon — die drei Gründer, wie sie während der Kaffeefahrt im Raum sitzen und stehen
// ============================================
// Nur zu sehen, sie greifen nicht ein. Die Plätze erzählen die Geschichte mit (docs/omageddon/kaffeefahrt-geschichte.md):
// im Bus jeder für sich, an der Raststätte jeder an seinem Tisch, im Kurpark Old Masters und KleinstormTV noch getrennt,
// im Verkaufssaal alle zusammen.

import type { RoomId } from "@/lib/omageddon/data";
import type { FounderId } from "@/lib/omageddon/story";
import { DEER_SPRITE, deerPin, FOUNDER_DEFS, founderArt, tvPin } from "./founders";
import { anim, circle, ellipse, fill, INK, ink, LENSES, line, linear, radial, rect, sprite, type SpriteDef } from "./svg";

const O = ink(13), T = ink(8);
const SKIN: Record<FounderId, string> = { kleinholz: "gsk1", erle: "gsk2", siltstorm: "gsk3" };
const SLEEVE: Record<FounderId, string> = { kleinholz: "url(#flanell)", erle: "url(#signal)", siltstorm: "url(#hoodie)" };
const DEFS = FOUNDER_DEFS + radial("lens", 'cx=".5" cy=".5" r=".6"', LENSES.normal) + linear("game", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#7fe9ff"], [1, "#2f6fe0"]]);
const BOX: SpriteDef["box"] = [-335, -370, 670, 680], SCALE = 0.178;

const hand = (id: FounderId, x: number, y: number) => ellipse(x, y, 34, 30, `url(#${SKIN[id]})`, O);
const arm = (id: FounderId, x: number, y: number) => line(`M${x < 0 ? -190 : 190} 190Q${x * 1.35} ${y + 34} ${x} ${y}`, INK, 72) + line(`M${x < 0 ? -190 : 190} 190Q${x * 1.35} ${y + 34} ${x} ${y}`, SLEEVE[id], 48);

/** Handy quer in beiden Händen, das Spiel darauf läuft (zwei Bilder) */
const phone = (id: FounderId, f: number) => arm(id, -128, 218) + arm(id, 128, 218)
  + ellipse(0, 150, 130, 44, "#bff6ff", 'opacity=".3"') + fill("M-112 156H112L130 268H-130Z", "#1a1d30", O) + fill("M-92 170H92L106 254H-106Z", "url(#game)", T)
  + fill("M-104 244L-60 218L-16 238L34 210L104 240L106 254H-106Z", "#3fae62") + circle(f ? 44 : 30, f ? 196 : 212, 13, "#ffd23f", ink(5)) + rect(f ? -52 : -66, 202, 26, 26, 5, "#ff5c6c", ink(5))
  + hand(id, -128, 222) + hand(id, 128, 222);

/** Handy auf dem Stativ mit rotem Lämpchen: Kleinholz ist auf Sendung */
const live = (f: number) => arm("kleinholz", 150, 150) + line("M176 270V70", INK, 34) + line("M176 270V70", "#9aa3bd", 16) + rect(118, -48, 116, 150, 16, "#1a1d30", O) + rect(134, -30, 84, 114, 7, "url(#game)", T) + circle(176, 14, 22, "#e0a070", T) + fill("M144 62Q176 26 208 62V78H144Z", "#d2333f", T)
  + rect(102, -124, 148, 62, 16, f ? "#ff3b4d" : "#a31224", O) + `<g fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"><path d="M122 -108V-78H136M150 -108V-78M164 -108L173 -78L182 -108M214 -108H198V-78H214M198 -93H212"/></g>` + hand("kleinholz", 172, 176);

const laptop = (f: number) => arm("siltstorm", -150, 226) + arm("siltstorm", 150, 226) + ellipse(0, 140, 140, 40, "#bff6ff", `opacity="${f ? 0.34 : 0.24}"`)
  + fill("M-136 136H136L146 262H-146Z", "#aeb6cc", O) + line("M-118 152H112", "#fff", 7, 'opacity=".7"') + tvPin(0, 208, 1.15) + rect(-166, 258, 332, 24, 10, "#7d86a2", O) + hand("siltstorm", -160, 240) + hand("siltstorm", 160, 240);

const banana = () => arm("erle", 150, 150) + fill("M150 176C214 164 248 104 236 22L254 -2L230 -10L212 20C206 84 176 124 132 138Q124 166 150 176Z", "#ffd83f", O) + line("M154 160C196 146 224 100 224 40", "#fff3a8", 9) + hand("erle", 158, 166);

/** Fahne der Old Masters */
const flag = (f: number) => line("M190 286V-300", INK, 34) + line("M190 286V-300", "#c98544", 16) + circle(190, -312, 18, "#ffd23f", T)
  + fill(f ? "M198 -290C240 -314 276 -262 324 -286V-150C276 -126 240 -178 198 -154Z" : "M198 -290C240 -268 276 -310 324 -286V-150C276 -174 240 -132 198 -154Z", "url(#signal)", O) + deerPin(260, -218, 0.92) + arm("erle", 170, 150) + hand("erle", 188, 160);

/** Unter der Kugel, damit niemand schwebt */
const shoes = (c: string) => [-78, 78].map((x) => rect(x - 52, 246, 104, 42, 20, c, O)).join("");

const friend = (id: FounderId, mood: "normal" | "level", extra: (f: number) => string, worn = false): SpriteDef =>
  anim([0, 1].map((f) => founderArt(id, mood, worn) + extra(f)), BOX, SCALE, DEFS);

export const FRIEND_SPRITES = {
  erlePhone: friend("erle", "normal", (f) => phone("erle", f), true),
  siltstormPhone: friend("siltstorm", "normal", (f) => phone("siltstorm", f), true),
  kleinholzPhone: friend("kleinholz", "normal", (f) => phone("kleinholz", f)),
  erleBanana: friend("erle", "normal", banana), erleFlag: friend("erle", "normal", flag), erleStands: friend("erle", "normal", (f) => flag(f) + shoes("#b6f03a")),
  siltstormLaptop: friend("siltstorm", "normal", laptop), kleinholzLive: friend("kleinholz", "normal", live),
};
/** Der Hirsch steht im Kurpark auf der Wiese: Schatten und ein paar Grasbüschel an den Hufen */
const tuft = (x: number, y: number) => line(`M${x - 22} ${y - 26}L${x - 8} ${y}M${x} ${y - 38}V${y}M${x + 22} ${y - 24}L${x + 8} ${y}`, "#0d1f19", 20) + line(`M${x - 22} ${y - 26}L${x - 8} ${y}M${x} ${y - 38}V${y}M${x + 22} ${y - 24}L${x + 8} ${y}`, "#4f8f5a", 10);
export const DEER_IN_PARK = sprite(ellipse(56, 296, 190, 22, "#000", 'opacity=".3"') + DEER_SPRITE.svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "") + tuft(-104, 306) + tuft(66, 310) + tuft(226, 304), [-262, -340, 530, 668], DEER_SPRITE.scale);
type Pose = keyof typeof FRIEND_SPRITES;
export const friendIcon = (pose: Pose): string => `data:image/svg+xml,${encodeURIComponent(FRIEND_SPRITES[pose].svg)}`;

/** `z`: Tiefe, damit sie vor der Lehne und hinter dem Tisch erscheinen */
export interface Friend { id: FounderId; pose: Pose; x: number; y: number; z: number }
export const FRIENDS: Partial<Record<RoomId, Friend[]>> = {
  reisebus: [
    { id: "erle", pose: "erlePhone", x: 602, y: 222, z: 315 },
    { id: "kleinholz", pose: "kleinholzPhone", x: 282, y: 852, z: 840 },
    { id: "siltstorm", pose: "siltstormPhone", x: 922, y: 852, z: 840 },
  ],
  raststaette: [
    { id: "erle", pose: "erleBanana", x: 440, y: 206, z: 337 },
    { id: "siltstorm", pose: "siltstormLaptop", x: 1060, y: 206, z: 337 },
    { id: "kleinholz", pose: "kleinholzLive", x: 1060, y: 710, z: 837 },
  ],
  kurpark: [
    { id: "erle", pose: "erleStands", x: 592, y: 262, z: 310 },
    { id: "siltstorm", pose: "siltstormLaptop", x: 1130, y: 244, z: 309 },
    { id: "kleinholz", pose: "kleinholzLive", x: 1212, y: 242, z: 310 },
  ],
  verkaufssaal: [
    { id: "erle", pose: "erleFlag", x: 840, y: 806, z: 915 },
    { id: "siltstorm", pose: "siltstormLaptop", x: 750, y: 800, z: 916 },
    { id: "kleinholz", pose: "kleinholzLive", x: 660, y: 806, z: 915 },
  ],
  lankeller: [
    { id: "erle", pose: "erleBanana", x: 336, y: 206, z: 335 },
    { id: "siltstorm", pose: "siltstormLaptop", x: 1164, y: 206, z: 335 },
    { id: "kleinholz", pose: "kleinholzLive", x: 1056, y: 706, z: 835 },
  ],
  bolzplatz: [{ id: "erle", pose: "erleStands", x: 610, y: 66, z: 114 }],
  schreinerei: [{ id: "kleinholz", pose: "kleinholzLive", x: 802, y: 462, z: 585 }],
};
