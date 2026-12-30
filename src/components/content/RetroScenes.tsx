import type { ReactNode } from "react";

/**
 * Gezeichnete Szenen für „Weißt du noch?“, solange kein eigenes Foto hochgeladen ist. Zeichenfläche 760 × 620, sicher zu
 * sehen ist nur der Bereich y 90–440 (oben und unten wird beschnitten bzw. liegt die Fehlermeldung darüber).
 * Läuft auch in Satori: nur ein <svg> mit einfachen Formen, keine Fragmente.
 */
const TEAL = "#2dd4bf", YEL = "#ffe14d", RED = "#ef4e4e", WHITE = "#ffffff", DARK = "#1c1c22", CASE = "#e2d8bf", CASE2 = "#c8bc9e", PAPER = "#fff6e3", ORANGE = "#e08a4f";

const Scene = ({ w, h, children }: { w: number; h: number; children: ReactNode }) => <svg width={w} height={h} viewBox="0 0 760 620" preserveAspectRatio="xMidYMid slice">{children}</svg>;
/** Zimmer mit Schreibtisch: Wand, Lichtkegel, Tischplatte */
const room = (wall = "#274450", desk = "#8a5a35", edge = "#a87045", glow = "#f1c56a") => (
  <g><rect width="760" height="620" fill={wall} /><circle cx="380" cy="80" r="260" fill={glow} opacity="0.2" /><rect y="390" width="760" height="230" fill={desk} /><rect y="390" width="760" height="14" fill={edge} /></g>
);
const crt = (x: number, y: number, screen: ReactNode, k = 1) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <path d="M0 14Q0 0 14 0H246Q260 0 260 14V186Q260 200 246 200H14Q0 200 0 186Z" fill={CASE} /><rect x="24" y="22" width="212" height="146" rx="16" fill="#12201f" />
    {screen}<rect x="206" y="178" width="24" height="10" rx="5" fill={TEAL} /><path d="M80 200H180L204 232H56Z" fill={CASE2} />
  </g>
);
const disk = (x: number, y: number, rot: number, color: string, label: string) => (
  <g transform={`translate(${x} ${y}) rotate(${rot})`}>
    <path d="M0 10Q0 0 10 0H176L200 24V190Q200 200 190 200H10Q0 200 0 190Z" fill={color} /><rect x="52" width="104" height="66" rx="4" fill="#cfd4da" /><rect x="116" y="10" width="26" height="46" fill={color} />
    <rect x="26" y="92" width="148" height="108" fill={PAPER} /><path d={label} fill="none" stroke={DARK} strokeWidth="7" strokeLinecap="round" />
  </g>
);

const SCENES: Record<string, () => ReactNode> = {
  lan: () => (
    <g>
      <rect width="760" height="620" fill="#274450" /><circle cx="380" cy="60" r="250" fill="#f1c56a" opacity="0.22" />
      <path d="M380 0V56" stroke="#111111" strokeWidth="6" /><path d="M330 92Q380 20 430 92Z" fill={ORANGE} />
      <rect y="420" width="760" height="200" fill="#8a5a35" /><rect y="420" width="760" height="16" fill="#a87045" />
      {crt(40, 196, <g><path d="M44 140L96 84L128 112L168 60L216 140Z" fill={TEAL} /><circle cx="70" cy="58" r="13" fill={YEL} /></g>)}
      {crt(452, 196, <g><rect x="44" y="118" width="172" height="14" fill={RED} /><rect x="116" y="76" width="26" height="42" fill={YEL} /><rect x="56" y="50" width="48" height="12" fill={WHITE} /></g>)}
      <path d="M170 430C240 540 330 470 390 560S560 600 590 430" fill="none" stroke={DARK} strokeWidth="13" /><path d="M340 436C360 520 460 520 700 600" fill="none" stroke={RED} strokeWidth="9" />
      <g transform="translate(322 330)"><rect width="42" height="92" rx="7" fill="#2f9e58" /><rect y="28" width="42" height="28" fill={WHITE} /><rect x="56" y="18" width="42" height="74" rx="7" fill="#d23c3c" /><rect x="56" y="42" width="42" height="22" fill={WHITE} /></g>
      <g transform="translate(228 520)"><ellipse cx="70" cy="34" rx="110" ry="30" fill="#f6efe0" /><path d="M4 30L70 4L136 30L70 48Z" fill="#f0b23c" /><circle cx="62" cy="26" r="8" fill="#c43a2c" /><circle cx="92" cy="30" r="8" fill="#c43a2c" /></g>
    </g>
  ),
  diskette: () => (
    <g>
      {room("#5b4a78")}
      {disk(90, 190, -9, "#23407a", "M44 122H150M44 148H128M44 174H140")}
      {disk(480, 170, 10, "#a8323a", "M44 122H120M44 148H150")}
      {disk(276, 214, 1, "#1f1f26", "M50 156L70 176L106 126M124 176H152")}
    </g>
  ),
  zettel: () => (
    <g>
      {room("#3d5a4a")}
      <g transform="translate(210 100) rotate(-4)">
        <rect width="310" height="340" fill={PAPER} /><path d="M54 0V340" stroke={RED} strokeWidth="4" />
        <path d="M0 62H310M0 106H310M0 150H310M0 194H310M0 238H310M0 282H310" stroke="#b9cbe0" strokeWidth="3" />
        <g fill="none" stroke="#23407a" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round">
          <path d="M94 92V52M80 66L94 50L108 66M144 92V52M130 66L144 50L158 66" /><path d="M94 104V144M80 130L94 146L108 130M144 104V144M130 130L144 146L158 130" />
          <path d="M120 176H80M94 162L78 176L94 190M140 176H180M166 162L182 176L166 190M212 176H252M238 162L254 176L238 190" />
        </g>
        <circle cx="96" cy="230" r="20" fill={RED} /><circle cx="152" cy="230" r="20" fill="#2f9e58" /><path d="M200 214H280M200 240H262" stroke={DARK} strokeWidth="8" strokeLinecap="round" />
      </g>
      <g transform="translate(560 170) rotate(24)"><rect width="34" height="200" fill="#f0b23c" /><rect y="-34" width="34" height="34" rx="6" fill="#e58a96" /><path d="M0 200L17 246L34 200Z" fill="#e3bd8c" /><path d="M11 230L17 246L23 230Z" fill={DARK} /></g>
    </g>
  ),
  modul: () => (
    <g>
      {room("#6d3b47")}
      <path d="M560 300C640 330 640 430 540 440" fill="none" stroke={DARK} strokeWidth="11" />
      <path d="M170 300H590L620 400H140Z" fill="#b9bcc6" /><rect x="140" y="400" width="480" height="44" rx="8" fill="#8d91a0" /><rect x="280" y="316" width="200" height="26" rx="8" fill={DARK} />
      <rect x="180" y="352" width="60" height="26" rx="8" fill={RED} /><rect x="520" y="352" width="60" height="26" rx="8" fill="#5a5e6c" />
      <g transform="translate(294 104)"><path d="M0 14Q0 0 14 0H158Q172 0 172 14V176H140V194H32V176H0Z" fill="#5a5e6c" /><rect x="22" y="22" width="128" height="104" rx="6" fill={YEL} /><path d="M36 112L74 62L98 88L118 54L138 112Z" fill={RED} /><circle cx="54" cy="48" r="11" fill={WHITE} /></g>
      <g fill="none" stroke={WHITE} strokeWidth="10" strokeLinecap="round" opacity="0.85"><path d="M110 170H214Q250 170 246 140Q240 118 218 130" /><path d="M90 210H240" /><path d="M120 250H206Q236 250 234 274" /></g>
    </g>
  ),
  fernseher: () => (
    <g>
      {room("#33305a", "#6a4a38", "#85604a", TEAL)}
      <path d="M340 128L280 60M420 128L486 54" stroke={DARK} strokeWidth="9" strokeLinecap="round" />
      <rect x="196" y="124" width="368" height="266" rx="22" fill="#7a4d2e" /><rect x="220" y="148" width="256" height="216" rx="26" fill="#12201f" />
      <path d="M220 256H476" stroke={WHITE} strokeWidth="6" /><path d="M232 238L292 190L330 222L384 180L464 238Z" fill={TEAL} /><rect x="250" y="318" width="60" height="20" fill={RED} /><rect x="372" y="300" width="60" height="20" fill={YEL} />
      <circle cx="520" cy="186" r="20" fill={CASE} /><circle cx="520" cy="240" r="20" fill={CASE} /><path d="M500 292H540M500 310H540M500 328H540" stroke={DARK} strokeWidth="7" />
      <g fill="#17152e"><circle cx="150" cy="380" r="58" /><path d="M60 560Q60 440 150 440T240 560Z" /><circle cx="300" cy="404" r="50" /><path d="M222 570Q222 456 300 456T378 570Z" /><circle cx="456" cy="404" r="50" /><path d="M378 570Q378 456 456 456T534 570Z" /><circle cx="610" cy="380" r="58" /><path d="M520 560Q520 440 610 440T700 560Z" /></g>
    </g>
  ),
  telefon: () => (
    <g>
      {room("#4a6670")}
      <path d="M250 330C330 470 420 300 500 400" fill="none" stroke={DARK} strokeWidth="10" />
      <g transform="translate(90 168)"><path d="M30 80H250L286 230H-6Z" fill="#c43a2c" /><circle cx="140" cy="154" r="58" fill={PAPER} /><circle cx="140" cy="154" r="20" fill="#c43a2c" /><g fill={DARK}><circle cx="140" cy="112" r="9" /><circle cx="172" cy="126" r="9" /><circle cx="182" cy="158" r="9" /><circle cx="166" cy="186" r="9" /><circle cx="108" cy="126" r="9" /><circle cx="98" cy="158" r="9" /><circle cx="114" cy="186" r="9" /></g>
        <path d="M-20 60Q-20 0 40 0H240Q300 0 300 60V82H226V56H54V82H-20Z" fill="#9c2a20" /></g>
      <g transform="translate(470 306)"><rect width="230" height="92" rx="10" fill={CASE} /><rect x="18" y="20" width="194" height="30" rx="6" fill={DARK} /><circle cx="42" cy="35" r="8" fill={RED} /><circle cx="74" cy="35" r="8" fill="#2f9e58" /><circle cx="106" cy="35" r="8" fill={YEL} /><circle cx="138" cy="35" r="8" fill="#5a5e6c" /></g>
      <g fill="none" stroke={YEL} strokeWidth="10" strokeLinecap="round"><path d="M520 270Q585 200 650 270" /><path d="M484 236Q585 126 686 236" /></g>
    </g>
  ),
  cd: () => (
    <g>
      {room("#274450")}
      <g transform="translate(96 150) rotate(-6)"><rect width="250" height="240" rx="6" fill="#d9dde3" opacity="0.9" /><rect x="26" y="12" width="212" height="216" fill="#23407a" /><path d="M46 200L110 100L150 150L186 84L226 200Z" fill={TEAL} /><circle cx="82" cy="62" r="20" fill={YEL} /></g>
      <circle cx="470" cy="260" r="140" fill="#cfd4da" /><path d="M470 260L560 152A140 140 0 0 1 606 226Z" fill={TEAL} opacity="0.7" /><path d="M470 260L380 368A140 140 0 0 1 334 294Z" fill={ORANGE} opacity="0.7" />
      <circle cx="470" cy="260" r="48" fill="#f4f6f8" /><circle cx="470" cy="260" r="20" fill="#274450" />
      <path d="M404 176Q470 128 536 176" fill="none" stroke={DARK} strokeWidth="9" strokeLinecap="round" />
      <g transform="translate(630 220)"><rect y="150" width="86" height="20" fill={RED} /><rect y="126" width="86" height="20" fill={WHITE} /><rect y="102" width="86" height="20" fill="#2f9e58" /><rect y="78" width="86" height="20" fill={YEL} /></g>
    </g>
  ),
  auto: () => (
    <g>
      <rect width="760" height="620" fill="#2c3440" /><path d="M50 100Q56 60 100 60H660Q704 60 710 100L730 350H30Z" fill="#8fc7de" />
      <circle cx="590" cy="130" r="40" fill={YEL} /><path d="M36 350L42 270Q140 190 250 260T470 240T722 260L730 350Z" fill="#5f9e5a" /><path d="M330 350L374 262H392L450 350Z" fill="#5a5e6c" /><path d="M386 280V296M390 312V334" stroke={WHITE} strokeWidth="6" />
      <rect y="350" width="760" height="270" fill="#1b2029" /><rect y="350" width="760" height="16" fill="#3a4452" />
      <g transform="translate(228 210) rotate(-3)"><path d="M150 16Q80 -14 0 10V200Q80 176 150 206Z" fill={PAPER} /><path d="M150 16Q220 -14 300 10V200Q220 176 150 206Z" fill={WHITE} /><path d="M150 16V206" stroke="#b9ad94" strokeWidth="5" />
        <path d="M24 130L60 70L88 104L126 60V130Z" fill={TEAL} /><path d="M24 156Q74 146 126 158" fill="none" stroke="#b9ad94" strokeWidth="8" /><path d="M176 52Q226 42 276 48M176 82Q226 72 276 78M176 112Q226 102 276 108M176 142Q216 134 246 138" fill="none" stroke="#b9ad94" strokeWidth="8" /></g>
      <circle cx="216" cy="350" r="34" fill="#f0c39a" /><circle cx="540" cy="350" r="34" fill="#f0c39a" />
    </g>
  ),
  rechner: () => (
    <g>
      {room("#3a4a6b")}
      {crt(196, 78, <g><rect x="24" y="22" width="212" height="146" rx="16" fill="#dfe9f5" /><rect x="40" y="38" width="110" height="28" rx="9" fill={WHITE} /><rect x="112" y="76" width="110" height="28" rx="9" fill={TEAL} /><rect x="40" y="114" width="84" height="28" rx="9" fill={WHITE} /><path d="M52 52H130M124 90H200M52 128H106" stroke={DARK} strokeWidth="6" strokeLinecap="round" /></g>, 1.42)}
      <circle cx="586" cy="116" r="38" fill={RED} /><path d="M586 94V120M586 134V138" stroke={WHITE} strokeWidth="11" strokeLinecap="round" />
      <rect x="180" y="424" width="350" height="46" rx="8" fill={CASE} /><path d="M196 440H514M196 456H514" stroke={CASE2} strokeWidth="8" /><rect x="566" y="420" width="52" height="66" rx="24" fill={CASE} />
      <g transform="translate(64 310)"><rect width="78" height="82" rx="8" fill="#c43a2c" /><path d="M78 18Q110 18 110 42T78 66" fill="none" stroke="#c43a2c" strokeWidth="12" /></g>
    </g>
  ),
  heft: () => (
    <g>
      {room("#5a3d2e", "#9a6a42", "#b98252")}
      <g transform="translate(430 120) rotate(9)"><rect width="220" height="290" fill="#23407a" /><rect x="18" y="18" width="184" height="48" fill={YEL} /><path d="M18 250L74 150L112 200L150 130L202 250Z" fill={TEAL} /><circle cx="150" cy="104" r="18" fill={WHITE} /></g>
      <g transform="translate(130 104) rotate(-5)"><rect width="250" height="320" fill={RED} /><rect x="20" y="20" width="210" height="58" fill={WHITE} /><path d="M34 38H56M45 38V62M70 38V62M86 64V38H104V51H86M118 64V38H136V51H118M170 38H152V50H168V62H150" fill="none" stroke={DARK} strokeWidth="8" />
        <circle cx="125" cy="180" r="70" fill={YEL} /><path d="M100 160Q100 134 126 134T152 160Q152 178 126 188V204M126 222V228" fill="none" stroke={DARK} strokeWidth="16" strokeLinecap="round" /><rect x="20" y="272" width="120" height="16" fill={WHITE} /><rect x="20" y="296" width="80" height="12" fill={WHITE} /></g>
    </g>
  ),
  regal: () => {
    const boxes = (y: number, colors: string[]) => colors.map((c, i) => <g key={i} transform={`translate(${54 + i * 94} ${y})`}><rect width="80" height="112" rx="4" fill={c} /><rect x="10" y="10" width="60" height="18" fill={WHITE} opacity="0.85" /><path d={i % 2 ? "M12 96L34 52L48 74L68 96Z" : "M40 46L64 72L40 98L16 72Z"} fill={WHITE} opacity="0.55" /></g>);
    return (
      <g>
        <rect width="760" height="620" fill="#4a2f52" /><circle cx="380" cy="60" r="280" fill="#f1c56a" opacity="0.16" />
        {boxes(88, ["#c43a2c", "#23407a", "#2f9e58", "#f0b23c", "#6a3fb0", "#0b7f7c", "#d23c3c"])}<rect x="30" y="200" width="700" height="18" fill="#a87045" />
        {boxes(238, ["#0b7f7c", "#f0b23c", "#1f1f26", "#c43a2c", "#23407a", "#d86a9a", "#2f9e58"])}<rect x="30" y="350" width="700" height="18" fill="#a87045" />
        {boxes(388, ["#6a3fb0", "#d23c3c", "#0b7f7c", "#23407a", "#f0b23c", "#2f9e58", "#1f1f26"])}<rect x="30" y="500" width="700" height="18" fill="#a87045" />
        <g transform="translate(420 226) rotate(-8)"><circle cx="60" cy="60" r="62" fill={YEL} /><path d="M34 82L86 38M42 44V46M78 76V78" stroke={DARK} strokeWidth="13" strokeLinecap="round" /></g>
      </g>
    );
  },
  sommer: () => (
    <g>
      {room("#c98a4b", "#8a5a35", "#a87045", YEL)}
      <rect x="60" y="70" width="300" height="270" fill={WHITE} /><rect x="76" y="86" width="268" height="238" fill="#8fd3ee" /><circle cx="272" cy="150" r="38" fill={YEL} /><path d="M76 324V270Q140 220 210 266T344 250V324Z" fill="#5f9e5a" /><path d="M210 86V324M76 204H344" stroke={WHITE} strokeWidth="12" />
      <path d="M40 60Q60 200 34 350H92Q104 200 92 60Z" fill={RED} opacity="0.9" /><path d="M380 60Q360 200 386 350H328Q316 200 328 60Z" fill={RED} opacity="0.9" />
      {crt(440, 160, <g><path d="M24 168V120L70 96L120 128L176 84L236 120V168Z" fill="#2f9e58" /><circle cx="64" cy="58" r="14" fill={YEL} /><rect x="130" y="60" width="24" height="24" fill={RED} /></g>)}
      <g transform="translate(362 316)"><path d="M0 40H64L32 130Z" fill="#d9a25a" /><circle cx="32" cy="26" r="34" fill="#f3a6b8" /><circle cx="42" cy="14" r="9" fill={WHITE} opacity="0.7" /></g>
    </g>
  ),
};

export const DRAWN_SCENES = Object.keys(SCENES);
export function RetroScene({ scene, w, h }: { scene: string; w: number; h: number }) {
  return <Scene w={w} h={h}>{(SCENES[scene] ?? SCENES.lan)()}</Scene>;
}
