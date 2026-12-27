// ============================================
// OMAgeddon — das Kaffeekränzchen: Hilde, Rosi, Gerda und Heinz als Vektorgrafik
// ============================================
// Gleiche Maße wie Mini-Oma in sprites.ts (Kugelradius rund 200, 0/0 ist die Mitte). Die Augen nutzen den Verlauf
// „lens“, den sprites.ts je Stimmung einfärbt.

import type { HeroId } from "@/lib/omageddon/data";
import type { Mood } from "./sprites";

const INK="#07070d",RED="#ff5c6c",GOLD="#fbbf24";
const fill=(d:string,f:string,x="") =>`<path d="${d}" fill="${f}" ${x}/>`;
const line=(d:string,c:string,w:number,x="") =>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const ink=(w:number) =>`stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"`;
const O=ink(13),T=ink(8);
const m=(s:string) =>`<g transform="scale(-1 1)">${s}</g>`, both=(s:string) =>s+m(s);
const c=(x:number,y:number,r:number,f:string,a="") =>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${a}/>`;
const el=(x:number,y:number,a:number,b:number,f:string,z="") =>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${z}/>`;
const lin=(id:string,s:string[],d='x2="1" y2="1"') =>`<linearGradient id="${id}" ${d}>${s.map((k,i) =>`<stop offset="${i/(s.length-1)}" stop-color="${k}"/>`).join("")}</linearGradient>`;
export const KIT_DEFS=lin("hair",["#f4f6fc","#bcc1d2","#777c94"])+lin("lilac",["#efe2ff","#b79af0","#6b4bb0"])
 +lin("sk1",["#f6c4a8","#e0a184","#ad6b5c"],'x2="1" y2="0"')+lin("sk2",["#f3bfa4","#dd9d86","#a9655a"],'x2="1" y2="0"')+lin("sk3",["#b87a58","#965b40","#643527"],'x2="1" y2="0"')+lin("sk4",["#e9b08c","#c98a68","#925340"],'x2="1" y2="0"')
 +lin("pot",["#7db7ff","#2f74e0","#173a86"])+lin("pink",["#ff8fc6","#e42f86","#7d1150"])+lin("yel",["#ffe27a","#f0a51c","#96560a"])+lin("pur",["#a676f2","#6b35c0","#371670"])+lin("den",["#5b8bd0","#2f5596","#182f5c"])+lin("brass",["#ffe9a3","#d99a2b","#7c4a10"])+lin("steel",["#eef1fa","#a9afc4","#5c6179"])
 +`<pattern id="chk" width="44" height="44" patternUnits="userSpaceOnUse"><rect width="44" height="44" fill="#fff"/><rect width="22" height="44" fill="#ef4444" opacity=".55"/><rect width="44" height="22" fill="#ef4444" opacity=".55"/></pattern>`
 +`<pattern id="chk2" width="50" height="50" patternUnits="userSpaceOnUse"><rect width="50" height="50" fill="#f08a3c"/><rect width="20" height="50" fill="#9a3f10" opacity=".55"/><rect width="50" height="20" fill="#9a3f10" opacity=".55"/></pattern>`
 +`<filter id="gl" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="14"/></filter>`;
const SHADE="M60 178C130 130 160 60 150 -40L196 -30C204 60 160 150 60 178Z";
const COLLAR="M-172 112C-110 160 110 160 172 112C184 136 180 158 160 172C90 214 -90 214 -160 172C-180 158 -184 136 -172 112Z";
const head=(sk:string,rx=204) =>el(0,0,rx,186,`url(#${sk})`,O)+fill(SHADE,"#5a2428",'opacity=".35"');
const pupil=(x:number,y:number,r=12) =>fill(`M${x-36} ${y+4}Q${x} ${y-26} ${x+36} ${y+4}Q${x} ${y+26} ${x-36} ${y+4}Z`,"#07201e",'opacity=".8"')+c(x,y+1,r,"#fff");
const lensR=(x:number,y:number,r:number,frame:string) =>c(x,y,r,"url(#lens)",ink(24))+c(x,y,r+1,"none",`stroke="${frame}" stroke-width="10"`)+fill(`M${x-r*.72} ${y-6}A${r*.76} ${r*.76} 0 0 1 ${x-6} ${y-r*.74}L${x-r*.33} ${y-r*.42}A${r*.55} ${r*.55} 0 0 0 ${x-r*.55} ${y}Z`,"#fff",'opacity=".9"')+pupil(x,y);

const teeth=(x:number,y:number) =>`<g transform="translate(${x} ${y})">${fill("M-44 -14H44V14H-44Z","#fff",T)}${line("M-22 -14V14M0 -14V14M22 -14V14",INK,5)}</g>`;
/** Böse Brauen über beiden Augen */
const angry=(x:number,y:number) =>both(fill(`M${x-70} ${y-30}L${x+52} ${y+12}L${x+48} ${y+36}L${x-74} ${y-4}Z`,"#f4f6fc",T));

const hilde=(mood:Mood) => {
  const curls=[[-196,-10,34],[-204,34,28],[-176,-34,34]].map(([x,y,r]) =>c(x,y,r,"url(#hair)",O)).join("");
  return both(line("M-176 -196C-250 -204 -250 -130 -190 -134",INK,46)+line("M-176 -196C-250 -204 -250 -130 -190 -134","#2f74e0",22))
  +line("M96 -240L176 -356",INK,40)+line("M96 -240L176 -356","#d9a066",18)+el(190,-374,46,36,"#d9a066",O)+el(184,-380,26,17,"#8a5528")
  +head("sk1",214)+both(curls)
  +fill("M-194 -62L-172 -240Q-168 -268 -138 -268H138Q168 -268 172 -240L194 -62Z","url(#pot)",O)
  +[[-120,-210,17],[-46,-160,20],[40,-218,17],[112,-150,20],[-136,-116,15],[30,-112,15]].map(([x,y,r]) =>c(x,y,r,"#fff",'opacity=".92"')).join("")
  +line("M-160 -96L-146 -226","#dcebff",10,'opacity=".8"')+`<rect x="-224" y="-86" width="448" height="42" rx="21" fill="#f4f6fc" ${O}/>`+line("M-196 -72H120","#fff",7)
  +both(c(-134,76,34,"#ff6f7d",'opacity=".42"'))+line("M-18 54Q0 72 18 54","#6e3f38",9)
  +lensR(-78,8,54,"#ffd9a0")+lensR(78,8,54,"#ffd9a0")+line("M-18 2Q0 -8 18 2","#ffd9a0",10)
  +(mood==="low"?teeth(0,104)+angry(-78,-58):fill("M-66 84Q0 102 66 84Q48 142 0 142Q-48 142 -66 84Z","#7c2530",T)+fill("M-54 90Q0 104 54 90L48 106Q0 118 -48 106Z","#fff"))
  +fill(COLLAR,"url(#chk)",O)+fill("M-6 178L-58 238L-8 226L0 250L12 226L60 238L8 178Z","url(#chk)",O);
};
const rosi=(mood:Mood,still:boolean) => {
  const spoil=both(line("M-70 -206L-86 -262",INK,34)+line("M-70 -206L-86 -262","#a9afc4",14))+fill("M-164 -292H164L150 -252H-150Z","#f4f6fc",O)+line("M-140 -278H100","#fff",6)+both(fill("M-176 -314H-146V-236H-168Z","url(#pink)",O));
  return (still?fill("M-150 140C-230 120 -260 176 -336 150C-320 190 -340 206 -352 220C-270 236 -220 210 -140 190Z","url(#yel)",O):"")
  +fill("M-160 40C-230 10 -250 66 -322 30C-312 62 -330 76 -346 84C-300 104 -296 104 -318 126C-240 138 -200 110 -150 104Z","url(#hair)",O)+line("M-300 62C-250 78 -220 62 -180 66","#7d8299",8)
  +spoil+head("sk2")
  +fill("M-210 6C-218 -134 -112 -216 0 -216C112 -216 218 -134 210 6Q188 -48 146 -62Q0 -104 -146 -62Q-188 -48 -210 6Z","url(#pink)",O)
  +fill("M-52 -210Q0 -220 52 -210L42 -84Q0 -92 -42 -84Z","#fff",T)+fill("M-20 -214H20L16 -88H-16Z",INK)+line("M-182 -76C-160 -130 -120 -162 -84 -178","#ffd0e6",10)
  +both(el(-196,42,30,48,"#5b3420",O)+c(-196,42,10,GOLD))
  +fill("M-164 -44Q0 -84 164 -44Q184 14 144 58Q74 78 30 46Q0 26 -30 46Q-74 78 -144 58Q-184 14 -164 -44Z","url(#lens)",ink(26))+line("M-164 -44Q0 -84 164 -44Q184 14 144 58Q74 78 30 46Q0 26 -30 46Q-74 78 -144 58Q-184 14 -164 -44Z","#ededf5",10)
  +fill("M-140 -34L-84 -48L-120 34L-144 20Z","#fff",'opacity=".85"')+fill("M40 -56L62 -54L26 20L12 16Z","#fff",'opacity=".6"')+pupil(-76,4)+pupil(80,4)
  +both(c(-128,92,22,"#ff6f9d",'opacity=".4"'))+line("M-14 66Q0 78 14 66","#6e3f38",8)
  +(mood==="low"?teeth(6,106):fill("M-44 92Q20 104 74 76Q66 128 14 130Q-30 128 -44 92Z","#7c2530",T)+fill("M-34 97Q20 106 64 86L58 102Q16 116 -28 108Z","#fff")+`<rect x="8" y="98" width="13" height="16" fill="#7c2530"/>`)
  +fill(COLLAR,"url(#yel)",O)+line("M-158 150C-90 188 90 188 158 150","#96560a",9);
};
const gerda=(mood:Mood) => {
  const puff=[[-196,-20,54],[-214,-90,58],[-178,-164,64],[-110,-222,68],[0,-246,74],[110,-222,68],[178,-164,64],[214,-90,58],[196,-20,54]];
  const card=(x:number,y:number,r:number,s:string,k:string) =>`<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-44" y="-62" width="88" height="124" rx="12" fill="#fff" ${O}/><g transform="scale(1.1)">${fill(s,k)}</g></g>`;
  const spade="M0 -34C10 -14 32 -4 32 14C32 30 14 32 6 20L12 38H-12L-6 20C-14 32 -32 30 -32 14C-32 -4 -10 -14 0 -34Z",heart="M0 34C-40 6 -36 -28 -14 -28C-4 -28 0 -18 0 -14C0 -18 4 -28 14 -28C36 -28 40 6 0 34Z";
  const lens="M22 -10Q90 -26 182 -62Q178 34 108 58Q34 62 22 -10Z";
  return card(168,-306,24,heart,"#e32c40")+card(104,-330,-2,spade,INK)
  +puff.map(([x,y,r]) =>c(x,y,r,"url(#lilac)",O)).join("")+puff.map(([x,y,r]) =>line(`M${x-r*.5} ${y}A${r*.5} ${r*.5} 0 0 1 ${x+r*.2} ${y-r*.45}`,"#fff",7,'opacity=".7"')).join("")
  +head("sk3")+[[-128,-128,52],[-44,-160,56],[44,-160,56],[128,-128,52]].map(([x,y,r]) =>c(x,y,r,"url(#lilac)",T)).join("")
  +fill("M-196 -76Q0 -156 196 -76L206 -34Q0 -112 -206 -34Z","#0f7a45",O)+fill("M-206 -40Q0 -118 206 -40Q214 6 156 -2Q0 -56 -156 -2Q-214 6 -206 -40Z","#34d980",'opacity=".78" '+O)+line("M-170 -26Q-90 -66 -20 -68","#d6ffe8",9)
  +both(fill(lens,"url(#lens)",ink(22))+line(lens,"#ffd66b",10))
  +fill("M44 -2L74 -8L62 36Q48 26 44 -2Z","#fff",'opacity=".8"')+fill("M-160 -44L-126 -34L-140 28Q-162 6 -160 -44Z","#fff",'opacity=".8"')+line("M-22 -6Q0 -18 22 -6","#ffd66b",10)
  +pupil(-98,12)+line("M62 22Q98 -2 138 14",INK,13)+line("M70 24L58 36M98 12V30M130 14L142 28",INK,7)
  +both(`<g transform="translate(-206 78) rotate(-12)"><rect x="-21" y="-21" width="42" height="42" rx="8" fill="#fff" ${T}/>${c(-9,-9,5,INK)}${c(9,9,5,INK)}${c(0,0,5,INK)}</g>`)
  +line("M-12 60Q2 72 14 60","#3f1d15",9)+c(74,82,8,"#2c110c")
  +(mood==="low"?teeth(4,104):fill("M-46 98Q-22 82 -4 92Q24 78 62 82Q42 130 4 128Q-30 126 -46 98Z","#d61f4a",T)+line("M-40 100Q10 112 56 86",INK,6))
  +fill(COLLAR,"url(#pur)",O)+Array.from({length:11},(_,i) => {const t=(i-5)/5;return c(t*150,168-t*t*32,17,"#fff7ea",T)}).join("");
};
const heinz=(mood:Mood) => {
  const tuft=[[-206,-40,34],[-222,8,36],[-206,52,30]].map(([x,y,r]) =>c(x,y,r,"url(#hair)",O)).join("");
  const gear=Array.from({length:10},(_,i) =>`<rect x="-13" y="-98" width="26" height="30" rx="5" transform="rotate(${i*36})" fill="url(#brass)" ${T}/>`).join("");
  return line("M150 -96L252 -214",INK,42)+line("M150 -96L238 -198",GOLD,20)+fill("M226 -200L244 -184L266 -230Z","#f2d2ae",T)+both(tuft)+head("sk4")
  +el(-60,-138,56,22,"#fff",'opacity=".5" transform="rotate(-18 -60 -138)"')
  +fill("M-196 -62Q0 -142 196 -62L203 -22Q0 -102 -203 -22Z","#2b2d42",O)+line("M-180 -52Q0 -124 180 -52","#5d6284",7)
  +c(-6,-110,62,"#fff3b0",'filter="url(#gl)" opacity=".7"')+c(-6,-110,46,"url(#steel)",O)+c(-6,-110,28,"#fff6c2",T)
  +lensR(-84,8,56,"#ededf5")
  +`<g transform="translate(88 4)">${gear}${c(0,0,80,"url(#brass)",O)}${c(0,0,56,"url(#lens)",ink(14))}${c(0,0,34,"none",'stroke="#0e6f64" stroke-width="7" opacity=".8"')}${c(0,0,16,"#07201e")}${c(6,-6,6,"#fff")}${fill("M-42 -8A44 44 0 0 1 -6 -42L-14 -28A30 30 0 0 0 -30 -4Z","#fff",'opacity=".9"')}</g>`
  +(mood==="low"?angry(-84,-56):fill("M-156 -70Q-96 -104 -34 -64L-40 -40Q-96 -66 -150 -44Z","#f4f6fc",T))
  +el(0,62,36,28,"url(#sk4)",T)+el(-10,54,10,6,"#fff",'opacity=".5"')
  +both(fill("M0 84C44 58 92 66 126 100C146 120 168 112 180 92C186 150 122 176 66 152C34 142 12 126 0 116Z","url(#hair)",O)+line("M24 98C70 90 100 128 146 134","#7d8299",7))
  +fill(COLLAR,"url(#chk2)",O)+fill("M-92 156C-40 172 40 172 92 156L84 208C40 220 -40 220 -84 208Z","url(#den)",O)+both(c(-66,176,13,GOLD,T))+line("M-34 190H34","#a9c6f5",7);
};

/** `still`: Standbild mit allem dran. Im Spiel ist Rosis Schal ein eigenes, wehendes Teil. */
export const CREW: Record<Exclude<HeroId, "oma">, (mood: Mood, still: boolean) => string> = { hilde, rosi, gerda, heinz };

/** Suppenteller (rund 190 breit) */
export const SOUP_ART = `<g transform="translate(0 0)">${line("M-20 -92C-34 -116 0 -126 -14 -152M34 -92C20 -116 54 -126 40 -152","#d5dae8",11,'opacity=".7"')}${fill("M-92 -50H92Q90 70 44 84H-44Q-90 70 -92 -50Z","#f4f6fc",O)}${el(0,-50,92,28,"#f0a51c",O)}${c(-30,-52,11,"#ef6a2e")}${c(24,-46,11,"#ef6a2e")}${c(0,-60,7,"#4ade80")}${c(52,-54,7,"#4ade80")}${line("M-70 0H70","#2f74e0",14)}</g>`;
/** Heinz' Geschütz, zeigt nach rechts */
export const TURRET_ART = `<g transform="translate(0 0)">${line("M0 10L-64 104M0 10L64 104M0 10V104",INK,38)}${line("M0 10L-64 104M0 10L64 104M0 10V104","#a9afc4",15)}<rect x="28" y="-64" width="112" height="24" rx="8" fill="url(#steel)" ${O}/><rect x="28" y="-28" width="112" height="24" rx="8" fill="url(#steel)" ${O}/><rect x="-74" y="-90" width="118" height="106" rx="20" fill="url(#brass)" ${O}/>${c(-18,-38,28,"url(#lens)",ink(12))}${c(-14,-38,9,"#07201e")}${line("M-46 -92V-128","#a9afc4",12)}${c(-46,-136,16,RED,T)}</g>`;
