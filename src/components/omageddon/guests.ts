// ============================================
// OMAgeddon — die Gäste am Küchentisch als Vektorgrafik
// ============================================
// Gleiche Maße wie das Kaffeekränzchen in heroes.ts (Kugelradius rund 200, 0/0 ist die Mitte). Gäste kämpfen nicht mit
// und haben deshalb echte Augen statt leuchtender Brillen.

import type { GuestId } from "@/lib/omageddon/data";

const K='#07070d',GOLD='#fbbf24';
const ink=(w:number)=>`stroke="${K}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`,O=ink(13),T=ink(8);
const f=(d:string,c:string,x='')=>`<path d="${d}" fill="${c}" ${x}/>`,l=(d:string,c:string,w:number,x='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const c=(x:number,y:number,r:number,k:string,a='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${k}" ${a}/>`,e=(x:number,y:number,a:number,b:number,k:string,z='')=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${k}" ${z}/>`,r=(x:number,y:number,w:number,h:number,q:number,k:string,z='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${k}" ${z}/>`;
const m=(s:string)=>`<g transform="scale(-1 1)">${s}</g>`,both=(s:string)=>s+m(s),at=(x:number,y:number,a:number,s:string,k=1)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${s}</g>`;
const tube=(d:string,k:string,w:number)=>l(d,K,w+22)+l(d,k,w);
const lin=(id:string,s:string[],d='x2="1" y2="1"')=>`<linearGradient id="${id}" ${d}>${s.map((k,i)=>`<stop offset="${i/(s.length-1)}" stop-color="${k}"/>`).join('')}</linearGradient>`;
const SHADE='M60 178C130 130 160 60 150 -40L196 -30C204 60 160 150 60 178Z',COLLAR='M-172 112C-110 160 110 160 172 112C184 136 180 158 160 172C90 214 -90 214 -160 172C-180 158 -184 136 -172 112Z';
const head=(sk:string,rx=204)=>e(0,0,rx,186,`url(#${sk})`,O)+f(SHADE,'#5a2428','opacity=".3"');
/** Echte Augen statt leuchtender Brillen: Gäste kämpfen nicht mit */
const eye=(x:number,y:number,iris:string,o:{dx?:number;dy?:number;rx?:number;ry?:number;lid?:string;cut?:number}={})=>{const {dx=0,dy=0,rx=42,ry=48,lid='',cut=0}=o,id=`y${Math.round(x)}${Math.round(y)}`.replace(/-/g,'n');
 return `<clipPath id="${id}"><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/></clipPath>`+e(x,y,rx,ry,'#fff')+`<g clip-path="url(#${id})">${e(x,y+ry*.9,rx,ry*.6,'#c9d4ea','opacity=".5"')}${c(x+dx,y+dy+4,26,iris)}${c(x+dx,y+dy+4,26,'none',`stroke="${K}" stroke-width="6"`)}${c(x+dx,y+dy+4,13,K)}${c(x+dx-9,y+dy-8,9,'#fff')}${c(x+dx+9,y+dy+13,4.5,'#fff')}${lid?r(x-rx-4,y-ry-4,rx*2+8,ry*2*cut+4,0,lid)+l(`M${x-rx-4} ${y-ry+ry*2*cut}h${rx*2+8}`,K,9):''}</g>`+e(x,y,rx,ry,'none',ink(10))};
const blush=(y=78,k='#ff6f7d')=>both(c(-132,y,32,k,'opacity=".42"'));
const smile=(w=60,y=92)=>f(`M${-w} ${y}Q0 ${y+20} ${w} ${y}Q${w*.7} ${y+56} 0 ${y+56}Q${-w*.7} ${y+56} ${-w} ${y}Z`,'#7c2530',T)+f(`M${-w+11} ${y+6}Q0 ${y+21} ${w-11} ${y+6}L${w-18} ${y+20}Q0 ${y+33} ${-w+18} ${y+20}Z`,'#fff');

const DEFS=lin('hair',['#f4f6fc','#bcc1d2','#777c94'])+lin('sA',['#f6c4a8','#e0a184','#ad6b5c'],'x2="1" y2="0"')+lin('sB',['#8a5a3e','#6d4029','#472416'],'x2="1" y2="0"')+lin('sC',['#e2a878','#c4835a','#87503a'],'x2="1" y2="0"')+lin('sD',['#ffd9be','#f3b592','#c27f68'],'x2="1" y2="0"')+lin('sE',['#f3bfa4','#dd9d86','#a9655a'],'x2="1" y2="0"')
 +lin('post',['#ffe680','#ffc61a','#c98605'])+lin('visor',['#4d5270','#1b1d2c'])+lin('blue',['#5b8bd0','#2f5596','#182f5c'])+lin('box',['#e9b77c','#c98a4b','#8f5a2a'])+lin('coat',['#ffffff','#e6ecf8','#a9b6d2'])+lin('steel',['#f4f6fc','#a9afc4','#596080'])+lin('straw',['#ffe9a8','#e9bf62','#a57526'])+lin('teal',['#7ff0e0','#2dd4bf','#0f7f74'])+lin('red',['#ff7a88','#e32c40','#7d1020'])+lin('brown',['#b06a3a','#7d4420','#4a2410'])+lin('pink',['#ff9ac2','#e8508c','#8f1d52'])+lin('purp',['#b48cf0','#7a4fc0','#45258a'])+lin('cat',['#c9cfe2','#969db6','#5d647e'])+lin('shell',['#ffffff','#e4eaf7','#9aa8c8'])+lin('scr',['#16304d','#071220'])
 +`<pattern id="dots" width="58" height="58" patternUnits="userSpaceOnUse"><rect width="58" height="58" fill="#e8506a"/><circle cx="15" cy="15" r="9" fill="#fff"/><circle cx="44" cy="44" r="9" fill="#fff"/></pattern><pattern id="palm" width="90" height="80" patternUnits="userSpaceOnUse"><rect width="90" height="80" fill="#12897c"/><g fill="#ffd75e"><circle cx="22" cy="22" r="11"/><circle cx="68" cy="58" r="11"/></g><g fill="#ff6d8a"><circle cx="66" cy="16" r="8"/><circle cx="22" cy="62" r="8"/></g></pattern>`;

const flower=(x:number,y:number,k:string,s=1)=>at(x,y,0,[0,72,144,216,288].map(a=>e(0,-22,14,20,k,`transform="rotate(${a})" ${ink(6)}`)).join('')+c(0,0,13,GOLD,ink(6)),s);

const guenther=both(f('M-196 -40Q-232 -4 -212 52L-178 40L-176 -30Z','url(#brown)',O))+head('sA')
 +both(e(-204,30,26,38,'url(#sA)',O))
 +tube('M196 -40L262 -92','#e32c40',16)+f('M250 -100L270 -78L288 -112Z','#f2d2ae',T)
 +f('M-206 -96C-226 -236 -120 -300 0 -300C120 -300 226 -236 206 -96Q0 -160 -206 -96Z','url(#post)',O)+l('M-176 -150C-166 -214 -120 -252 -70 -266','#fff',12,'opacity=".8"')
 +f('M-208 -108Q0 -172 208 -108L206 -64Q0 -130 -206 -64Z','#2b2d42',O)+f('M-170 -78Q0 -132 170 -78Q206 -44 178 -28Q0 -86 -178 -28Q-206 -44 -170 -78Z','url(#visor)',O)+l('M-140 -66Q-40 -98 60 -92','#8f96b8',8)
 // Posthorn
 +at(0,-196,0,c(0,0,50,'#1b1d2c',T)+l('M-24 -10a17 17 0 1 0 17 17h24',GOLD,9)+f('M14 -8L36 -22V26L14 14Z',GOLD)+l('M-24 -10H6',GOLD,8))
 +eye(-74,24,'#3b78d8')+eye(74,24,'#3b78d8')+both(l('M-118 -34Q-78 -54 -36 -36','#6b3a1c',17))+blush(84)
 +both(f('M0 100C40 74 92 82 122 108C142 124 160 118 172 104C176 156 118 176 66 154C34 144 12 134 0 126Z','url(#brown)',O)+l('M26 112C70 104 100 134 140 138','#d59a6a',7))
 +e(0,82,40,31,'#e88a72',T)+e(-12,72,12,7,'#fff','opacity=".6"')+f(COLLAR,'url(#blue)',O)+both(f('M0 176L-70 150L-84 206L-20 214Z',GOLD,T))
 // Paket
 +at(214,150,7,r(-104,-86,208,168,12,'url(#box)',O)+r(-104,-26,208,34,0,'#f4dcb4',ink(5))+r(-20,-86,40,168,0,'#e8506a',ink(6))+f('M0 -90C-60 -150 -96 -104 -40 -88ZM0 -90C60 -150 96 -104 40 -88Z','#ff8ba0',O)+c(0,-92,17,'#e8506a',T)+`<text x="-60" y="62" font-family="Georgia,serif" font-weight="700" font-size="82" fill="${K}" text-anchor="middle">?</text>`+l('M-88 -70H-40','#fff',7,'opacity=".6"'));

const curls=(xs:number[][])=>xs.map(([x,y,q])=>c(x,y,q,'url(#hair)',O)).join('')+xs.map(([x,y,q])=>l(`M${x-q*.45} ${y}a${q*.5} ${q*.5} 0 0 1 ${q*.6} ${-q*.45}`,'#fff',6,'opacity=".8"')).join('');
const weber=curls([[-196,-20,40],[196,-20,40],[-190,-88,46],[190,-88,46],[-150,-152,52],[150,-152,52],[-84,-196,56],[84,-196,56],[0,-212,58]])+head('sB')+both(e(-206,34,24,36,'url(#sB)',O))
 +curls([[-140,-124,40],[-72,-152,44],[0,-160,46],[72,-152,44],[140,-124,40]])
 // Stirnspiegel
 +f('M-202 -76Q0 -158 202 -76L206 -42Q0 -122 -206 -42Z','#2b2d42',O)+at(96,-132,14,c(0,0,72,'url(#steel)',O)+c(0,0,54,'#dff6ff',T)+c(0,0,15,K)+l('M-36 -16A38 38 0 0 1 -8 -38','#fff',10))
 +eye(-78,14,'#6b3a1c',{ry:42})+eye(78,14,'#6b3a1c',{ry:42})+both(l('M-122 -40Q-80 -66 -34 -46','#e6ecf8',17))
 +both(`<path d="M-134 34H-26Q-26 88 -80 88T-134 34Z" fill="#dff6ff" fill-opacity=".35" ${ink(20)}/><path d="M-134 34H-26Q-26 88 -80 88T-134 34Z" fill="none" stroke="${GOLD}" stroke-width="8"/>`)+l('M-26 40Q0 28 26 40',K,18)+l('M-26 40Q0 28 26 40',GOLD,8)
 +f('M-30 60Q-40 92 0 94Q40 92 30 60','url(#sB)',T)
 +f('M-108 106C-60 96 -40 112 0 112S60 96 108 106C120 168 60 214 0 214S-120 168 -108 106Z','url(#hair)',O)+f('M-46 130Q0 146 46 130Q34 166 0 166T-46 130Z','#7c2530',T)+f('M-36 136Q0 149 36 136L30 147Q0 156 -30 147Z','#fff')
 +f('M-172 112C-140 150 -90 176 -70 190L-30 236H-170Q-210 190 -172 112ZM172 112C140 150 90 176 70 190L30 236H170Q210 190 172 112Z','url(#coat)',O)
 // Stethoskop
 +tube('M-128 142C-120 226 -20 236 6 214','#e32c40',13)+tube('M128 142C128 190 116 206 112 214','#e32c40',13)+c(112,214,30,'url(#steel)',O)+c(112,214,14,'#dff6ff',T)
 +at(-236,150,-14,r(-54,-70,108,140,12,'#fff',O)+r(-34,-88,68,30,8,'url(#steel)',T)+f('M-12 -34H12V-14H32V10H12V30H-12V10H-32V-14H-12Z','#e32c40',ink(6))+l('M-32 48H32','#a9b6d2',8));

const tag=(x:number,y:number,a:number,s:string,k='#fff8ea')=>at(x,y,a,l('M0 -30V-6',K,7)+f('M-42 6L-22 -14H22L42 6V66H-42Z',k,O)+c(0,4,7,K)+`<text y="50" font-family="Georgia,serif" font-weight="700" font-size="38" fill="#b3203a" text-anchor="middle">${s}</text>`);
const rudi=both(f('M-190 -70Q-236 -10 -204 60L-172 44L-170 -60Z','#3a2a22',O))+head('sC')+both(e(-204,34,25,38,'url(#sC)',O))+c(-206,72,14,GOLD,T)
 +f('M-150 60Q-146 168 0 184Q146 168 150 60Q100 96 60 78Q0 62 -60 78Q-100 96 -150 60Z','#3a2a22','opacity=".32"')
 +e(0,-104,286,58,'url(#straw)',O)+l('M-236 -108Q-150 -146 -60 -150','#fff6d2',9)+f('M-158 -116C-164 -250 -110 -292 0 -292C110 -292 164 -250 158 -116Q0 -66 -158 -116Z','url(#straw)',O)
 +f('M-160 -150Q0 -96 160 -150L158 -112Q0 -58 -158 -112Z','#e32c40',T)+l('M-120 -190V-250M-70 -178V-272M-20 -174V-278M34 -174V-278M84 -180V-268M124 -192V-244','#a57526',5,'opacity=".6"')+l('M-140 -210Q0 -168 140 -210M-126 -250Q0 -214 126 -250','#a57526',5,'opacity=".6"')
 +l('M-112 -34Q-76 -58 -36 -40','#3a2a22',20)+l('M112 -46Q76 -66 36 -40','#3a2a22',20)
 // Heruntergerutschte Sonnenbrille
 +eye(-72,8,'#4a7a34',{ry:34,rx:36})+eye(72,8,'#4a7a34',{ry:34,rx:36})
 +both(f('M-134 26H-20Q-18 84 -72 86T-134 26Z','#221a3a',ink(16))+f('M-118 36H-84L-108 66Q-118 54 -118 36Z','#b48cf0','opacity=".85"')+l('M-134 26H-20','#ff8a3c',9))+l('M-22 30Q0 18 22 30','#ff8a3c',12)
 +e(0,82,30,23,'url(#sC)',T)
 +'<g transform="translate(0 20) scale(1 .75)">'+both(f('M0 104C24 92 66 94 88 112Q58 128 0 120Z','#3a2a22',T))+f('M-74 124Q0 146 78 116Q64 182 4 182Q-56 180 -74 124Z','#7c2530',T)+f('M-62 130Q0 150 66 124L58 148Q0 166 -54 152Z','#fff',ink(5))+f('M18 140L40 136L38 154L18 158Z',GOLD,ink(4))+'</g>'
 +f(COLLAR,'url(#palm)',O)+f('M-90 158L0 238L90 158L40 178H-40Z','url(#sC)',O)+l('M-54 172Q0 226 54 172',K,20)+l('M-54 172Q0 226 54 172',GOLD,10)
 +tag(-232,-62,-10,'5')+tag(240,-56,12,'2','#ffe58a')+tag(-176,126,-6,'99');

const mia=[[-172,-214],[172,-214]].map(([x,y])=>c(x,y,74,'url(#brown)',O)+l(`M${x-40} ${y+14}a42 42 0 1 1 64 26M${x-14} ${y+4}a16 16 0 1 1 24 12`,'#d59a6a',8)).join('')+both(e(-126,-162,30,20,'#2dd4bf',O))
 +f('M-214 20C-226 -130 -120 -206 0 -206S226 -130 214 20L170 60H-170Z','url(#brown)',O)+head('sD',196)
 +f('M-198 6C-206 -110 -110 -190 0 -190S206 -110 198 6C176 -50 150 -84 112 -104Q60 -66 -20 -74Q20 -92 34 -112Q-60 -60 -130 -62Q-176 -40 -198 6Z','url(#brown)',O)+l('M-160 -62C-140 -116 -90 -150 -40 -162','#d59a6a',10)
 // Schutzbrille auf der Stirn
 +l('M-196 -96Q0 -186 196 -96',K,46)+l('M-196 -96Q0 -186 196 -96','#ff8a3c',24)+both(c(-62,-146,56,'url(#steel)',O)+c(-62,-146,38,'url(#teal)',T)+l('M-84 -150A26 26 0 0 1 -62 -172','#fff',10))
 +eye(-76,24,'#7a4fc0',{rx:50,ry:56})+eye(76,24,'#7a4fc0',{rx:50,ry:56})+both(l('M-124 -28L-136 -42M-104 -40L-112 -56',K,9))
 +blush(96,'#ff7f8c')+both([[-148,88],[-126,104],[-108,86]].map(([x,y])=>c(x,y,5.5,'#b5654a')).join(''))+l('M-14 76Q0 88 14 76','#9a5545',9)
 +smile(58,104)+r(-3,112,14,20,2,'#7c2530')+at(128,122,-18,r(-32,-11,64,22,10,'#ffe3b0',ink(5))+l('M-10 -4V4M0 -4V4M10 -4V4','#c98a4b',4))
 +f(COLLAR,'url(#red)',O)+f('M-104 160C-40 178 40 178 104 160L96 214Q0 232 -96 214Z','url(#blue)',O)+both(c(-74,182,15,GOLD,T))
 // Schraubenschlüssel
 +at(246,60,16,r(-19,-40,38,190,16,'url(#steel)',O)+f('M-58 -120L-22 -96V-62H22V-96L58 -120Q74 -56 24 -26H-24Q-74 -56 -58 -120Z','url(#steel)',O)+l('M-8 -10V120','#fff',8,'opacity=".8"'));

const curler=(x:number,y:number,a:number)=>at(x,y,a,r(-46,-27,92,54,24,'url(#pink)',O)+l('M-22 -15V15M0 -15V15M22 -15V15','#ffd0e6',7));
const krause=f('M-206 40C-240 -150 -130 -256 0 -256S240 -150 206 40Q190 130 120 176H-120Q-190 130 -206 40Z','url(#dots)',O)+l('M-186 -90C-166 -160 -120 -206 -64 -226','#fff',12,'opacity=".55"')
 +e(0,16,176,164,'url(#sE)',O)+f('M50 170C116 124 140 60 132 -30L168 -20C176 60 136 140 50 170Z','#5a2428','opacity=".28"')+curler(-92,-120,-26)+curler(92,-120,26)+curler(0,-148,0)
 +eye(-70,18,'#2f8a5c',{dx:16,ry:40,lid:'#c78a78',cut:.3})+eye(70,18,'#2f8a5c',{dx:16,ry:40,lid:'#c78a78',cut:.42})+l('M-112 -44Q-72 -56 -34 -30','#6b4a5a',15)+l('M34 -46Q72 -78 114 -56','#6b4a5a',15)
 +both(`<path d="M-126 8Q-128 -28 -72 -28T-18 8Q-20 66 -72 66T-126 8Z" fill="none" ${ink(20)}/><path d="M-126 8Q-128 -28 -72 -28T-18 8Q-20 66 -72 66T-126 8Z" fill="none" stroke="#c9aef5" stroke-width="9"/>`)+l('M-18 8Q0 -4 18 8','#c9aef5',11)
 +blush(96,'#ff6f9d').replaceAll('132','112')+f('M-24 62Q-34 96 4 94Q34 90 22 62','url(#sE)',T)+c(66,118,8,'#4a1c14')
 +f('M-34 124Q-14 110 0 118Q14 110 34 120Q18 148 0 146T-34 124Z','#d61f4a',T)+l('M-28 126Q0 134 28 122',K,6)
 +f('M-150 150Q0 218 150 150L166 196Q0 246 -166 196Z','url(#purp)',O)+f('M0 176C-60 150 -96 190 -70 224C-40 234 -14 206 0 190C14 206 40 234 70 224C96 190 60 150 0 176Z','url(#dots)',O)+c(0,186,20,'#e8506a',T)
 // Fernglas, rein zufällig dabei
 +at(-230,96,-16,both(r(-68,-62,60,118,20,'url(#visor)',O)+e(-38,-60,30,16,'url(#teal)',T)+l('M-54 -28V24','#8f96b8',8))+r(-14,-34,28,46,8,GOLD,T))
 // Leere Tasse: ob sie sich etwas Zucker leihen kann?
 +at(236,146,8,tube('M44 -14q44 -4 34 34t-44 24','#fff',16)+f('M-62 -46H54Q54 54 14 60H-22Q-62 54 -62 -46Z','url(#coat)',O)+e(-4,-46,58,16,'#c9d4ea',T)+flower(-6,12,'#e8506a',.8));

const kater=f('M176 120C290 130 330 60 290 -10C276 -40 236 -26 250 4C266 40 240 66 170 60Z','url(#cat)',O)+l('M262 84l26 22M282 48l32 6M276 12l28 -14','#4b5065',15)
 +f('M-226 214C-250 60 -140 20 0 20S250 60 226 214Z','url(#cat)',O)+both(f('M-176 -78L-190 -262Q-184 -282 -164 -268L-44 -176Z','url(#cat)',O)+f('M-156 -118L-164 -222L-86 -164Z','#ff9ab0',T))
 +f('M-208 -10C-218 -140 -120 -190 0 -190S218 -140 208 -10C204 96 110 142 0 142S-204 96 -208 -10Z','url(#cat)',O)
 +l('M0 -178V-116M-44 -172L-34 -120M44 -172L34 -120','#4b5065',19)+both(l('M-198 -30L-150 -22M-200 14L-154 12','#4b5065',17))
 +e(0,76,106,60,'#f4f6fc')+both(e(-46,70,56,42,'#fff'))
 // Ein Auge schläft, eins behält das Angebot im Blick
 +l('M-132 -12Q-86 26 -40 -12',K,15)+eye(86,-14,'#fbbf24',{rx:48,ry:44,lid:'#8188a2',cut:.45})
 +f('M-24 40H24Q20 64 0 68T-24 40Z','#ff9ab0',T)+l('M0 68V86M-46 84Q-20 112 0 86Q20 112 46 84',K,10)+both(l('M-96 62L-232 44M-96 82L-230 92',K,6)+l('M-60 74h.1M-76 90h.1',K,10))
 +f('M-150 118Q0 168 150 118L156 152Q0 204 -156 152Z','url(#red)',O)+c(0,176,30,GOLD,O)+l('M-14 174H14M0 176V192',K,7)
 +both(e(-118,206,66,40,'#f4f6fc',O)+l('M-138 200V222M-114 198V224',K,8))
 +`<g font-family="Georgia,serif" font-weight="700" fill="#fff" stroke="${K}" stroke-width="12" paint-order="stroke"><text x="-262" y="-190" font-size="92">Z</text><text x="-316" y="-272" font-size="64">z</text></g>`;

const helfi=tube('M0 -196V-262','#a9afc4',16)+c(0,-284,30,'#5b8cf5',O)+c(-8,-292,9,'#fff')+both(r(-232,-52,52,112,22,'#a9b6d2',O))
 +r(-206,-196,412,346,104,'url(#shell)',O)+l('M-168 -96Q-160 -156 -96 -166','#fff',14)+r(-164,-152,328,254,66,'url(#scr)',O)+f('M-140 -92Q-134 -130 -92 -132H-40L-124 -8Q-142 -30 -140 -92Z','#fff','opacity=".07"')
 +`<g stroke="#5ff5e2" fill="none" stroke-linecap="round"><g stroke-width="16"><path d="M-118 -66L-58 -92M118 -66L58 -92"/></g><path d="M-52 64Q0 26 52 64" stroke-width="15"/></g>`
 +both(e(-80,-16,34,40,'#5ff5e2')+c(-70,2,16,'#071220')+c(-92,-30,11,'#fff'))+f('M104 34Q128 66 108 80Q84 76 104 34Z','#8fd0ff',ink(5))
 +at(-150,-158,-34,r(-62,-21,124,42,19,'#f6cfa4',O)+r(-20,-21,40,42,0,'#fdf0de',ink(5))+[-44,44].map(x=>c(x,-7,4,'#b5764a')+c(x,8,4,'#b5764a')).join(''))
 +f('M-120 146H120L150 226H-150Z','url(#shell)',O)+f('M0 176L-66 146V210ZM0 176L66 146V210Z','url(#red)',O)+c(0,177,17,'#e32c40',T)
 // Entschuldigungsstrauß
 +at(226,92,14,l('M-34 20L-6 122M4 0L0 122M44 22L8 122','#3f9a46',13)+f('M-72 38L0 152L76 38Q0 82 -72 38Z','#fff8ea',O)+flower(-42,8,'#ff8ba0')+flower(44,8,'#c9aef5')+flower(2,-34,'#fff')+f('M-26 96L28 84L30 102L-24 114Z','#e8506a',T))+c(196,176,30,'#e4eaf7',O);

const ART: Record<GuestId, string> = { guenther, weber, rudi, mia, krause, kater, helfi };
const cache = new Map<GuestId, string>();
export const guestIcon = (id: GuestId): string => {
  let src = cache.get(id);
  if (!src) cache.set(id, src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-345 -350 690 590" width="690" height="590"><defs>${DEFS}</defs>${ART[id]}</svg>`)}`);
  return src;
};
