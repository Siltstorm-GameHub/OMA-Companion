/**
 * Zeichnet alle Pokale der App nach public/pokale (Aufruf: node scripts/generate-trophies.mjs).
 *  - gold-<spielart>.svg, gold-<spielart>-saison.svg: Turnier- und Saisonsiege, bleiben für immer
 *  - kristall-<spielart>.svg: Wanderpokale; -klein ist nur die Figur, für Größen neben Namen
 * Fertige Dateien statt Inline-SVG, weil Seiten, Bildkarten und Wallpaper dieselben Bilder brauchen.
 * Gezeichnet wird auf einem 120 Einheiten breiten Feld, der Parameter i unterscheidet die Verlaufs-IDs.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** Farben je Spielart: Grundton, Schatten, Licht. Schlüssel wie in src/lib/wanderpocal.ts, "klassik" = ohne Spielart. */
const C={racing:["#ef4444","#7f1d1d","#fca5a5"],beat_em_up:["#f97316","#7c2d12","#fdba74"],shooter:["#10b981","#064e3b","#6ee7b7"],sport:["#06b6d4","#164e63","#a5f3fc"],arcade:["#a855f7","#4c1d95","#d8b4fe"],community:["#ec4899","#831843","#fbcfe8"],strategy:["#3b82f6","#1e3a8a","#bfdbfe"],klassik:["#14b8a6","#134e4a","#99f6e4"]};

// ── Farbverläufe: g/v Gold, s Sockel, e/r Emaille, k Glanz über Mustern, h Schein ──
const stops=a=>a.map(([o,c,p])=>`<stop offset="${o}" stop-color="${c}"${p!=null?` stop-opacity="${p}"`:""}/>`).join("");
function defs(i,[c,d,l]){return `<defs>
<linearGradient id="g${i}">${stops([[0,"#5e3206"],[.13,"#c07a17"],[.3,"#ffe79a"],[.4,"#fffbe6"],[.54,"#f2b632"],[.8,"#96560c"],[.93,"#d79a35"],[1,"#5e3206"]])}</linearGradient>
<linearGradient id="v${i}" x2=".6" y2="1">${stops([[0,"#fff6cf"],[.35,"#f7c548"],[.7,"#c27c17"],[1,"#6f3c08"]])}</linearGradient>
<linearGradient id="s${i}">${stops([[0,"#08070d"],[.28,"#4b455e"],[.42,"#2a2537"],[1,"#08070d"]])}</linearGradient>
<linearGradient id="e${i}">${stops([[0,d],[.3,l],[.45,c],[.8,d],[1,d]])}</linearGradient>
<radialGradient id="r${i}" cx=".35" cy=".28" r=".85">${stops([[0,l],[.4,c],[1,d]])}</radialGradient>
<linearGradient id="k${i}">${stops([[0,"#000",.6],[.3,"#fff",.25],[.45,"#fff",0],[1,"#000",.6]])}</linearGradient>
<radialGradient id="h${i}">${stops([[0,c,.45],[1,c,0]])}</radialGradient></defs>`}

// ── Gold-Bausteine ──
const mir=s=>`${s}<g transform="translate(120 0) scale(-1 1)">${s}</g>`;
const base=(i,w=28)=>`<ellipse cx="60" cy="139" rx="${w+10}" ry="5" fill="#000" opacity=".5"/><path d="M${60-w} 113 V134 A${w} 6 0 0 0 ${60+w} 134 V113Z" fill="url(#s${i})"/><ellipse cx="60" cy="113" rx="${w}" ry="6" fill="#37314a"/><ellipse cx="60" cy="113" rx="${w}" ry="6" fill="none" stroke="#6d6585" stroke-width=".7"/><path d="M${60-w} 131 A${w} 6 0 0 0 ${60+w} 131 V134 A${w} 6 0 0 1 ${60-w} 134Z" fill="url(#g${i})"/><path d="M47 121.500 Q60 124 73 121.500 V129.500 Q60 132 47 129.500Z" fill="url(#g${i})"/>`;
const stem=(i,y)=>`<path d="M55 ${y} C57 ${y+12} 55 101 43 110 A17 4 0 0 0 77 110 C65 101 63 ${y+12} 65 ${y}Z" fill="url(#g${i})"/><ellipse cx="60" cy="${y+9}" rx="9" ry="4" fill="url(#g${i})"/><path d="M51.500 ${y+10} A9 4 0 0 0 68.500 ${y+10}" fill="none" stroke="#5e3206" stroke-width=".8"/>`;
const wing=i=>mir([["M37 60 C20 60 9 50 5 34 C16 44 26 45 36 45Z"],["M37 50 C20 49 8 38 3 21 C15 32 26 34 35 34Z"],["M36 39 C20 37 8 25 4 8 C16 20 27 23 35 24Z"]].map(([d])=>`<path d="${d}" fill="url(#v${i})" stroke="#5e3206" stroke-width=".9"/>`).join(""));
const king=(f,e)=>`<path d="M57 4h6v5h5v6h-5v7h-6v-7h-5v-6h5Z" ${f}/><path d="M41 34 C44 22 54 21 60 25 C66 21 76 22 79 34 L71 53H49Z" ${f}/><path d="M48 35 Q60 29 72 35 L67.500 48H52.500Z" ${e}/>`;
const checks=(x0,y0,s,c,r)=>{let o="";for(let y=0;y<r;y++)for(let x=0;x<c;x++)o+=`<rect x="${x0+x*s}" y="${y0+y*s}" width="${s}" height="${s}" fill="${(x+y)%2?"#f8fafc":"#15121c"}"/>`;return o};
/** Goldpokale (Turnier- und Saisonsiege), stehen auf y = 113 */
function gold(m,i){
 if(m==="racing")return wing(i)+stem(i,80)+`<clipPath id="c${i}"><path d="M33 22 C33 58 44 80 60 82 C76 80 87 58 87 22Z"/></clipPath><g clip-path="url(#c${i})"><rect x="30" y="16" width="60" height="70" fill="url(#g${i})"/><rect x="30" y="34" width="60" height="20" fill="url(#e${i})"/>${checks(32,37,7,8,2)}<rect x="30" y="37" width="60" height="14" fill="url(#k${i})"/></g><ellipse cx="60" cy="22" rx="27" ry="6.500" fill="url(#v${i})"/><ellipse cx="60" cy="22.500" rx="23.500" ry="4.700" fill="#4a2705"/><path d="M42 58 Q46 70 54 75" fill="none" stroke="#fffbe6" stroke-width="2" stroke-linecap="round" opacity=".7"/>`+base(i);
 if(m==="shooter")return stem(i,82)+`<g>${[0,90,180,270].map(a=>`<path d="M57 3h6l1.500 13h-9Z" fill="url(#v${i})" stroke="#5e3206" stroke-width=".8" transform="rotate(${a} 60 48)"/>`).join("")}</g><circle cx="60" cy="48" r="36" fill="url(#v${i})" stroke="#5e3206" stroke-width=".9"/><circle cx="60" cy="48" r="29.500" fill="#4a2705"/><circle cx="60" cy="48" r="28" fill="url(#r${i})"/><circle cx="60" cy="48" r="19" fill="#f3f0e6"/><circle cx="60" cy="48" r="12.500" fill="url(#r${i})"/><circle cx="60" cy="48" r="5.500" fill="url(#v${i})"/><path d="M60 21v17M60 58v17M33 48h17M70 48h17" stroke="#15121c" stroke-width="1.800"/><path d="M36 38 sculpture6 26 0 0 1 56 23" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".55"/><path d="M27.500 42 A33 33 0 0 1 46 18" fill="none" stroke="#fff" stroke-width="1.800" stroke-linecap="round" opacity=".8"/>`+base(i);
 if(sculpture[m])return sculpture[m](i,C[m]);
 return `<path d="M50 60 C50 84 45 96 36 105 H84 C75 96 70 84 70 60Z" fill="url(#g${i})"/><path d="M33 105 H87 V110 sculpture7 5 0 0 1 33 110Z" fill="url(#g${i})"/><ellipse cx="60" cy="105" rx="27" ry="4.500" fill="url(#v${i})"/>`+king(`fill="url(#g${i})" stroke="#5e3206" stroke-width=".7"`,`fill="url(#e${i})" stroke="#5e3206" stroke-width=".8"`)+`<ellipse cx="60" cy="61" rx="17" ry="4" fill="url(#g${i})"/><ellipse cx="60" cy="55.500" rx="20" ry="4.800" fill="url(#g${i})" stroke="#5e3206" stroke-width=".6"/>`+base(i,31);
}

// ── Glas: Facetten hell oder dunkel je nach Neigung zum Licht (oben links) ──
const hex=h=>[1,3,5].map(k=>parseInt(h.slice(k,k+2),16));
const mix=(a,b,t)=>"#"+hex(a).map((v,k)=>Math.round(v+(hex(b)[k]-v)*t).toString(16).padStart(2,"0")).join("");
const shade=(s,[c,d,l])=>s>0?mix(c,l,Math.min(1,s)):mix(c,d,Math.min(1,-s));
const pol=(p,s,c,op=.95)=>'<path d="M'+p.map(q=>q.map(v=>+v.toFixed(1)).join(" ")).join("L")+'Z" fill="'+shade(s,c)+'" fill-opacity="'+op+'" stroke="'+c[2]+'" stroke-opacity=".5" stroke-width=".5" stroke-linejoin="round"/>';
const mid=p=>[0,1].map(k=>p.reduce((n,q)=>n+q[k],0)/p.length);
const lit=(dx,dy)=>{const h=Math.hypot(dx,dy)||1;return(-dx*.55-dy*.83)/h};
const fan=(p,z,c)=>p.map((a,k)=>{const b=p[(k+1)%p.length];let nx=b[1]-a[1],ny=a[0]-b[0];const e=mid([a,b]);if(nx*(e[0]-z[0])+ny*(e[1]-z[1])<0){nx=-nx;ny=-ny}return pol([a,b,z],lit(nx,ny)*.95,c)}).join("");
const bev=(p,c,k=.62,f=.12)=>{const z=mid(p),q=p.map(a=>[z[0]+(a[0]-z[0])*k,z[1]+(a[1]-z[1])*k]);return p.map((a,j)=>{const n=(j+1)%p.length,e=mid([a,p[n]]);return pol([a,p[n],q[n],q[j]],lit(e[0]-z[0],e[1]-z[1])*.95,c)}).join("")+pol(q,f,c)};
const GOLD=["#eeb02e","#7a430a","#fff3c4"];
const ring=(r,n,o,x,y)=>Array.from({length:n},(_,k)=>{const a=(k+o)/n*2*Math.PI-Math.PI/2;return[x+r*Math.cos(a),y+r*Math.sin(a)]});
const star=(R,r,x,y)=>ring(R,5,0,x,y).flatMap((p,k)=>[p,ring(r,5,.5,x,y)[k]]);
const heart=(x,y,s,f)=>'<path transform="translate('+x+' '+y+') scale('+s+')" d="M0 9C-13 0-11-10-5-10C-2-10 0-8 0-6C0-8 2-10 5-10C11-10 13 0 0 9Z" fill="'+f+'"/>';
// Pixelkönig: G Krone, X Körper, E Auge, P Pupille, M Mund
const PIXELKING=["..G..G..G..","..GG.G.GG..","..GGGGGGG..",".XXXXXXXXX.","XXXXXXXXXXX","XXEPXXXEPXX","XXEEXXXEEXX","XXXXXXXXXXX","XXXMMMMMXXX",".XXXXXXXXX.","..XX...XX.."];
const pixels=(x,y,s,fn)=>PIXELKING.flatMap((r,j)=>[...r].map((q,k)=>q==="."?"":fn(x+k*s,y+j*s,s,q))).join("");
const E='stroke="#5e3206" stroke-width=".9"';
const ball=(i,x,y,R,dark)=>'<circle cx="'+x+'" cy="'+y+'" r="'+R+'" fill="#f8fafc"/><clipPath id="b'+i+'"><circle cx="'+x+'" cy="'+y+'" r="'+R+'"/></clipPath><g clip-path="url(#b'+i+')" fill="'+dark+'" stroke="'+dark+'" stroke-width="1.3"><path d="M'+ring(R*.36,5,0,x,y).join("L")+'Z"/>'+ring(R*.36,5,0,x,y).map((p,k)=>'<path fill="none" d="M'+p+'L'+ring(R*.68,5,0,x,y)[k]+'"/><path d="M'+ring(R*.36,5,.5,...ring(R*1.0,5,0,x,y)[k]).join("L")+'Z"/>').join("")+'</g><circle cx="'+x+'" cy="'+y+'" r="'+R+'" fill="url(#q'+i+')"/>';
const orb=i=>'<radialGradient id="q'+i+'" cx=".35" cy=".28" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#020617" stop-opacity=".75"/></radialGradient>';
const sculpture={
klassik:i=>mir('<path d="M36 24 C4 16 6 58 44 62" fill="none" stroke="#5e3206" stroke-width="8.500" stroke-linecap="round"/><path d="M36 24 C4 16 6 58 44 62" fill="none" stroke="url(#v'+i+')" stroke-width="6.500" stroke-linecap="round"/>')+stem(i,80)+'<path d="M33 16 C33 58 44 80 60 82 C76 80 87 58 87 16Z" fill="url(#g'+i+')" '+E+'/><ellipse cx="60" cy="16" rx="27" ry="6.500" fill="url(#v'+i+')"/><ellipse cx="60" cy="16.500" rx="23.500" ry="4.700" fill="#4a2705"/><circle cx="60" cy="46" r="16.500" fill="url(#r'+i+')" '+E+'/>'+fan(star(12,5,60,46),[60,46],GOLD)+base(i),
// Meistergürtel
beat_em_up:i=>stem(i,82)+'<ellipse cx="60" cy="38" rx="54" ry="17" fill="#5a2206" '+E+'/><ellipse cx="60" cy="40" rx="50" ry="14" fill="#2b1005"/><path d="M6 38 A54 17 0 0 0 114 38 V60 A54 17 0 0 1 6 60Z" fill="url(#e'+i+')" '+E+'/><path d="M6 42 A54 17 0 0 0 114 42 M6 56 A54 17 0 0 0 114 56" fill="none" stroke="#ffe79a" stroke-width="1.100" stroke-dasharray="3 2"/>'
 +mir('<ellipse cx="21" cy="59" rx="9.500" ry="12.500" transform="rotate(14 21 59)" fill="url(#v'+i+')" '+E+'/>'+fan(star(6,2.600,21,59),[21,59],C.beat_em_up))
 +'<path d="M44 34 L41 18 L51 26 L60 13 L69 26 L79 18 L76 34Z" fill="url(#v'+i+')" '+E+'/><path d="M'+Array.from({length:32},(_,k)=>{const a=k/32*2*Math.PI,r=k%2?28:31;return[(60+r*Math.cos(a)).toFixed(1),(60+r*Math.sin(a)).toFixed(1)]}).join("L")+'Z" fill="url(#g'+i+')" '+E+'/><circle cx="60" cy="60" r="24" fill="#5e3206"/><circle cx="60" cy="60" r="22.500" fill="url(#r'+i+')"/>'+fan(star(18,7.500,60,61),[60,61],GOLD)+'<path d="M40 53 A22 22 0 0 1 55 39.500" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" opacity=".6"/>'+base(i),
sport:i=>orb(i)+'<path d="M42 110 C53 94 45 80 34 62 C27 50 29 38 38 33 C42 54 78 54 82 33 C91 38 93 50 86 62 C75 80 67 94 78 110Z" fill="url(#g'+i+')" '+E+'/><path d="M36 38 C34 62 72 64 72 110 M84 38 C86 62 48 66 48 110" fill="none" stroke="#5e3206" stroke-width="1.6" opacity=".75"/><path d="M39 40 C39 60 70 66 70 96" fill="none" stroke="#fffbe6" stroke-width="1.2" opacity=".7"/><path d="M45 100 Q60 105 75 100 L78 108 Q60 114 42 108Z" fill="url(#e'+i+')" '+E+'/>'+ball(i,60,29,25,"#0e7490")+base(i,29),
arcade:i=>'<path d="M33 24 H87 L90 40 L83 44 V68 L93 78 V112 H27 V78 L37 68 V44 L30 40Z" fill="url(#g'+i+')" '+E+'/><path d="M41 24 V8 L50 15 L60 3 L70 15 L79 8 V24Z" fill="url(#v'+i+')" '+E+'/><circle cx="60" cy="16" r="3.4" fill="url(#r'+i+')"/><path d="M35 27 H85 L87 38 H33Z" fill="url(#e'+i+')" stroke="#5e3206" stroke-width=".7"/>'+[44,54,64,74].map(x=>'<rect x="'+(x-1.500)+'" y="30.500" width="4" height="4" fill="#fff" opacity=".9"/>').join("")+'<rect x="40" y="44" width="40" height="25" rx="2" fill="#0a0712" stroke="#5e3206"/>'+pixels(48.500,45,2.1,(x,y,s,q)=>'<rect x="'+x.toFixed(2)+'" y="'+y.toFixed(2)+'" width="2.150" height="2.150" fill="'+{G:"#fcd34d",X:"#c084fc",E:"#fff",P:"#0a0712",M:"#0a0712"}[q]+'"/>')+'<path d="M36 70 H84 L92 80 H28Z" fill="#1b1528" '+E+'/><path d="M46 76 V66" stroke="#e5e7eb" stroke-width="2.200" stroke-linecap="round"/><circle cx="46" cy="65" r="3.800" fill="url(#r'+i+')"/><g fill="#d8b4fe"><circle cx="64" cy="75" r="2.200"/><circle cx="71" cy="73.500" r="2.200"/><circle cx="78" cy="75.500" r="2.200"/></g><rect x="46" y="87" width="28" height="19" rx="1.500" fill="none" stroke="#5e3206"/><path d="M54 91v7M66 91v7" stroke="#5e3206" stroke-width="2"/>'+base(i,33),
community:i=>mir('<path d="M33 112 C31 100 21 92 24 79 C27 72 37 72 43 55 L50 59 C48 74 43 82 43 92 L53 112Z" fill="url(#v'+i+')" '+E+'/><circle cx="27" cy="62" r="8" fill="url(#v'+i+')" '+E+'/>')+'<path d="M'+star(40,17,60,42).join("L")+'Z" fill="none" stroke="#5e3206" stroke-width="2.400" stroke-linejoin="round"/>'+fan(star(40,17,60,42),[60,42],GOLD)+heart(60,44,1.15,"#5e3206")+heart(60,43.6,1,"url(#r"+i+")")+base(i,30)};

// ── Kristallfiguren (Wanderpokale); claw ist die Goldfassung darunter ──
const claw=(i,y=98)=>'<path d="M40 '+(y-6)+' L50 '+(y+1)+' H70 L80 '+(y-6)+' L75 110 A17 4 0 0 1 45 110Z" fill="url(#g'+i+')" '+E+'/>';
/** Facetten links zeichnen und rechts spiegeln, die rechte Seite liegt im Schatten */
const RED=C.racing,WHITE=["#e8ecf4","#8b95ab","#ffffff"],GLASS=["#26304a","#0b0f1c","#7f9bd1"];
const both=l=>l.map(([p,s,c])=>pol(p,s,c)+pol(p.map(([x,y])=>[120-x,y]),s-.22,c)).join("");
const wings=both([[[[44,74],[38,62],[14,58],[22,68]],-.1,RED],[[[38,62],[33,50],[6,40],[14,54]],.1,RED],[[[14,54],[38,62],[14,58],[8,48]],-.5,RED],[[[33,50],[35,38],[1,20],[6,36]],.3,RED],[[[6,36],[33,50],[8,42],[2,30]],-.45,RED],[[[35,38],[44,26],[2,0],[3,16]],.7,RED],[[[3,16],[35,38],[6,24],[1,10]],-.35,RED]]);
const crystal={
// Flügelrad
racing:i=>stem(i,84)+wings+(()=>{const a=ring(32,20,.5,60,54),b=ring(25,20,.5,60,54),d=ring(20.500,20,.5,60,54);return a.map((p,k)=>{const n=(k+1)%20,e=mid([p,a[n]]),s=lit(e[0]-60,e[1]-54);return pol([p,a[n],b[n],b[k]],s*.9,GLASS)+pol([b[k],b[n],d[n],d[k]],-s*.8+.2,k%5===0?WHITE:RED)}).join("")})()
 +'<circle cx="60" cy="54" r="20" fill="#0b0f1c"/>'+[0,1,2,3,4].map(k=>'<path d="M56.500 54 L54 36 Q60 33.500 66 36 L63.500 54Z" fill="url(#v'+i+')" '+E+' transform="rotate('+k*72+' 60 54)"/>').join("")+'<circle cx="60" cy="54" r="6" fill="url(#r'+i+')" '+E+'/>',
beat_em_up:(i,c)=>bev([[44,80],[82,80],[85,108],[41,108]],c,.6,-.2)+bev([[27,44],[97,44],[93,84],[36,84]],c,.7,-.1)+[27,44.5,62,79.5].map((x,k)=>{const y=k===0?16:k===3?14:9;return bev([[x+3,y],[x+14,y],[x+17,y+6],[x+17,y+36],[x+13,y+42],[x+4,y+42],[x,y+36],[x,y+6]],c,.6,.2)}).join("")+bev([[21,56],[30,50],[64,50],[71,57],[69,66],[60,71],[30,73],[22,67]],c,.6,.3)+'<path d="M40 88 H84 L85 98 H39Z" fill="url(#g'+i+')" '+E+'/>'+claw(i,104),
shooter:(i,c)=>{const a=ring(46,16,0,60,50),b=ring(37,16,0,60,50),d=ring(27,16,0,60,50);return a.map((p,k)=>{const n=(k+1)%16,e=mid([p,a[n]]),s=lit(e[0]-60,e[1]-50);return pol([p,a[n],b[n],b[k]],s*.95,c)+pol([b[k],b[n],d[n],d[k]],-s*.8,c)}).join("")+[0,90,180,270].map(r=>'<path d="M57.500 2h5l-.8 33h-3.400Z" fill="url(#v'+i+')" '+E+' transform="rotate('+r+' 60 50)"/>').join("")+fan(ring(9.500,8,.5,60,50),[60,50],c)+claw(i,100)},
sport:(i,c)=>{const x=60,y=51,p=ring(15,5,0,x,y),q=ring(31,10,0,x,y),o=ring(44,20,0,x,y);let s="";const sh=f=>{const m=mid(f);return lit(m[0]-x,m[1]-y)*Math.hypot(m[0]-x,m[1]-y)/40+.15};const add=(f,k=0)=>s+=pol(f,sh(f)+k,c);
 for(let k=0;k<5;k++){const n=(k+1)%5;add([p[k],q[2*k],q[2*k+1]]);add([p[k],p[n],q[2*k+1]]);add([p[n],q[2*k+1],q[(2*k+2)%10]])}
 for(let k=0;k<10;k++){const n=(k+1)%10;add([q[k],o[2*k],o[2*k+1]],k%2?0:-.5);add([q[k],q[n],o[2*k+1]]);add([q[n],o[2*k+1],o[(2*k+2)%20]],n%2?0:-.5)}
 return s+pol(p,1,[...c.slice(0,2),"#ffffff"])+'<path d="M24 62 C28 84 40 96 52 100 H68 C80 96 92 84 96 62 C98 90 82 106 72 111 H48 C38 106 22 90 24 62Z" fill="url(#g'+i+')" '+E+'/>'},
arcade:(i,c)=>pixels(14.350,5,8.3,(x,y,s,q)=>bev([[x,y],[x+s,y],[x+s,y+s],[x,y+s]],q==="G"?GOLD:q==="X"?c:q==="E"?["#e2e8f0","#94a3b8","#ffffff"]:["#1e1330","#0b0712","#4c1d95"],.55,.1))+claw(i,100),
community:(i,c)=>fan(star(57,24,60,57),[60,57],c)+fan(star(20,8.500,60,57),[60,57],GOLD)+claw(i,103),
strategy:(i,c)=>{const T="56,4 50,16 60,14|50,16 60,14 62,40|50,16 38,30 62,40|38,30 20,54 44,48|38,30 44,48 62,40|20,54 24,66 44,48|24,66 34,68 44,48|34,68 48,60 44,48|44,48 48,60 62,40|48,60 54,62 62,40|60,14 76,26 62,40|76,26 70,66 62,40|76,26 88,52 70,66|88,52 86,84 70,66|62,40 54,62 70,66|54,62 40,84 62,88|54,62 62,88 70,66|70,66 86,84 62,88|40,84 44,110 62,88|44,110 82,110 62,88|82,110 86,84 62,88".split("|").map(t=>t.split(" ").map(q=>q.split(",").map(Number)));
 return T.map((t,k)=>{const m=mid(t);return pol(t,lit(m[0]-62,m[1]-60)*.65+(k%2?.28:-.22),c)}).join("")+'<path d="M47 37l6-2-2 5Z" fill="#fff"/><path d="M60 14 L76 26 L88 52 L86 84 L90 84 L94 50 L80 21 L63 9Z" fill="url(#v'+i+')" '+E+'/>'+claw(i,104)}};

// ── Zusammenbau ──
/** Lorbeer und zweite Sockelstufe für Saisonsiege */
const laurel=mir('<path d="M34 146 C4 138 -12 112 -8 74" fill="none" stroke="#8a5a12" stroke-width="2"/>'+[[24,144,78],[11,138,58],[0,128,42],[-7,115,26],[-11,101,12],[-11,87,0],[-8,74,-10]].map(([x,y,r])=>'<g transform="translate('+x+' '+y+') rotate('+-r+')"><path d="M0 2 C-9 -3 -9 -13 -4 -19 C2 -13 4 -5 0 2Z" fill="#4ade80" stroke="#14532d" stroke-width=".8"/><path d="M0 2 C9 0 12 -8 10 -15 C3 -12 -1 -5 0 2Z" fill="#16a34a" stroke="#14532d" stroke-width=".8"/></g>').join(""));
const step=i=>'<ellipse cx="60" cy="157" rx="52" ry="5" fill="#000" opacity=".5"/><path d="M18 137 V151 A42 8 0 0 0 102 151 V137Z" fill="url(#s'+i+')"/><ellipse cx="60" cy="137" rx="42" ry="8" fill="#37314a"/><ellipse cx="60" cy="137" rx="42" ry="8" fill="none" stroke="#6d6585" stroke-width=".7"/><path d="M18 148 A42 8 0 0 0 102 148 V151 A42 8 0 0 1 18 151Z" fill="url(#g'+i+')"/>';
/** Ausschnitt der Kleinfassung: nur die Figur, ohne Sockel und Schein */
/** Fassung, die in der Kleinfassung entfällt */
const CLAW_Y={beat_em_up:104,shooter:100,arcade:100,community:103,strategy:104};
const CROP={racing:"1 -15 118 118",beat_em_up:"8 6 104 104",shooter:"11 1 98 98",sport:"7 4 106 108",arcade:"13 4 94 94",community:"4 -2 112 112",strategy:"3 3 106 108"};
const svg=(m,box,body)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+box+'" width="600" height="600">'+defs(0,C[m])+body+'</svg>\n';

const out=join(dirname(fileURLToPath(import.meta.url)),"..","public","pokale");
mkdirSync(out,{recursive:true});
const save=(name,s)=>writeFileSync(join(out,name+".svg"),s.replace(/\n(?!$)/g,""));
for(const m of Object.keys(C)){
 save("gold-"+m,svg(m,"-15 -5 150 150",gold(m,0)));
 save("gold-"+m+"-saison",svg(m,"-24 -5 168 168",laurel+step(0)+gold(m,0)));
 if(!crystal[m])continue;
 save("kristall-"+m,svg(m,"-15 -5 150 150",'<circle cx="60" cy="54" r="59" fill="url(#h0)"/>'+base(0,26)+crystal[m](0,C[m])));
 save("kristall-"+m+"-klein",svg(m,CROP[m],crystal[m](0,C[m]).replace(CLAW_Y[m]?claw(0,CLAW_Y[m]):stem(0,84),"")));
}
