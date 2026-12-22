/**
 * Licht und Farbverläufe der Wallpaper: je Bildpunkt mit Fließkommazahlen gerechnet und erst am Ende mit
 * feinem Korn auf 8 Bit gebracht. Normale Canvas-Verläufe rechnen von Anfang an in 8 Bit — im Dunkeln
 * sieht man dann Stufen. Läuft auf der Grafikkarte (WebGL); ohne WebGL rechnet `evalLight` dasselbe in
 * kleiner Auflösung. Dieselben Formeln wie im Generator der Download-Motive (wallpapers/v2/_generator.cjs).
 *
 * Alle Maße stehen in Bildpunkten des Zielbilds.
 */
export type Rgb = [number, number, number];
type V4 = [number, number, number, number];

export type Light = { kind: 0 | 1 | 2; a: V4; b: V4; d: V4; c: Rgb; op: number };

export type LightField = {
  /** Grundton außen / in der Mitte (0…255) */
  bg0: Rgb;
  bg1: Rgb;
  /** Mitte des hellen Grundtons als Anteil von Breite/Höhe */
  bgAt: [number, number];
  lights: Light[];
  /** Wellen, die die Lichtflecken verbiegen (Aurora) */
  warp?: boolean;
};

export const MAX_LIGHTS = 16;
/** Stärke des Korns in Helligkeitsstufen (Standardabweichung) — kaum sichtbar, verhindert aber Stufen */
const GRAIN = 1.3;

export function hexToRgb(hex: string): Rgb {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgba(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
export function mixHex(a: string, b: string, t: number): string {
  const x = hexToRgb(a), y = hexToRgb(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}

const rad = (d: number) => (d * Math.PI) / 180;
export const polar = (cx: number, cy: number, r: number, deg: number): [number, number] =>
  [cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg))];
const color01 = (hex: string) => hexToRgb(hex).map((v) => v / 255) as Rgb;
const ZERO: V4 = [0, 0, 0, 0];

/** Weicher Lichtfleck; rx/ry = Abstand, bei dem noch rund 14 % übrig sind */
export const blob = (cx: number, cy: number, rx: number, ry: number, color: string, op: number): Light =>
  ({ kind: 0, a: [cx, cy, rx, ry], b: ZERO, d: ZERO, c: color01(color), op });
/** Leuchten entlang einer Strecke */
export const segGlow = (x0: number, y0: number, x1: number, y1: number, s: number, color: string, op: number): Light =>
  ({ kind: 1, a: [x0, y0, x1, y1], b: [s, 0, 0, 0], d: ZERO, c: color01(color), op });
/** Leuchten entlang eines Kreisbogens (Winkel in Grad) */
export function arcGlow(cx: number, cy: number, r: number, a0: number, a1: number, s: number, color: string, op: number): Light {
  const mid = rad((a0 + a1) / 2);
  return {
    kind: 2, a: [cx, cy, r, s], b: [Math.cos(mid), Math.sin(mid), Math.cos(rad((a1 - a0) / 2)), 0],
    d: [...polar(cx, cy, r, a0), ...polar(cx, cy, r, a1)], c: color01(color), op,
  };
}

/** Helligkeit einer Lichtquelle an einem Punkt (0…op) */
export function evalLight(l: Light, x: number, y: number): number {
  const [a0, a1, a2, a3] = l.a;
  if (l.kind === 0) {
    const ex = (x - a0) / a2, ey = (y - a1) / a3;
    return l.op * Math.exp(-2 * (ex * ex + ey * ey));
  }
  let d2: number, s: number;
  if (l.kind === 1) {
    const dx = a2 - a0, dy = a3 - a1;
    const t = Math.max(0, Math.min(1, ((x - a0) * dx + (y - a1) * dy) / (dx * dx + dy * dy)));
    d2 = (x - a0 - t * dx) ** 2 + (y - a1 - t * dy) ** 2;
    s = l.b[0];
  } else {
    const X = x - a0, Y = y - a1, dist = Math.hypot(X, Y);
    d2 = X * l.b[0] + Y * l.b[1] >= l.b[2] * dist
      ? (dist - a2) ** 2
      : Math.min((x - l.d[0]) ** 2 + (y - l.d[1]) ** 2, (x - l.d[2]) ** 2 + (y - l.d[3]) ** 2);
    s = a3;
  }
  return l.op * Math.pow(1 + d2 / (s * s), -1.5);
}

function warpPoint(x: number, y: number, k: number): [number, number] {
  const a = x / (1000 * k), b = y / (1000 * k);
  return [
    x + (190 * Math.sin(b * 1.7 + 0.6) + 90 * Math.sin(b * 3.1 + a * 1.1 + 2)) * k,
    y + (170 * Math.sin(a * 1.45 + 1.1) + 80 * Math.sin(a * 2.7 - b * 1.3)) * k,
  ];
}

/** Farbe des Lichtfelds an einem Punkt, 0…1 (ohne Korn) */
export function evalField(f: LightField, w: number, h: number, x: number, y: number): Rgb {
  const bx = x - w * f.bgAt[0], by = y - h * f.bgAt[1];
  const b = Math.exp((-(bx * bx + by * by) * 5.6) / (w * w + h * h));
  const out = f.bg0.map((v, i) => (v + (f.bg1[i] - v) * b) / 255) as Rgb;
  const [X, Y] = f.warp ? warpPoint(x, y, Math.min(w, h) / 2160) : [x, y];
  for (const l of f.lights) {
    const v = evalLight(l, X, Y);
    for (let i = 0; i < 3; i++) out[i] += l.c[i] * v * (1 - out[i]);
  }
  return out;
}

const VERT = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }";
// Alle Längen werden durch die kürzere Bildseite geteilt (uS), damit die Genauigkeit auch auf Handys reicht.
const FRAG = `
precision highp float;
uniform vec2 uSize; uniform vec2 uTile; uniform float uS;
uniform vec3 uBg0; uniform vec3 uBg1; uniform vec2 uBgAt;
uniform float uWarp; uniform float uGrain; uniform int uCount;
uniform vec4 uA[${MAX_LIGHTS}]; uniform vec4 uB[${MAX_LIGHTS}]; uniform vec4 uD[${MAX_LIGHTS}]; uniform vec4 uC[${MAX_LIGHTS}];
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float neon(float d2, float s){ float q = 1.0 / (1.0 + d2 / (s * s)); return q * sqrt(q); }
void main(){
  vec2 px = vec2(gl_FragCoord.x + uTile.x, gl_FragCoord.y + uTile.y);
  px.y = uSize.y - px.y;
  vec2 P = px / uS, size = uSize / uS;
  vec2 bd = P - size * uBgAt;
  vec3 col = mix(uBg0, uBg1, exp(-dot(bd, bd) * 5.6 / dot(size, size)));
  if (uWarp > 0.5) {
    float k = 1.0 / 2160.0; float a = P.x * 2.16, b = P.y * 2.16;
    P += k * vec2(190.0 * sin(b * 1.7 + 0.6) + 90.0 * sin(b * 3.1 + a * 1.1 + 2.0),
                  170.0 * sin(a * 1.45 + 1.1) + 80.0 * sin(a * 2.7 - b * 1.3));
  }
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= uCount) break;
    vec4 A = uA[i], B = uB[i], D = uD[i], C = uC[i];
    float v;
    if (B.w < 0.5) { vec2 e = (P - A.xy) / A.zw; v = exp(-2.0 * dot(e, e)); }
    else if (B.w < 1.5) {
      vec2 d = A.zw - A.xy; float t = clamp(dot(P - A.xy, d) / dot(d, d), 0.0, 1.0);
      vec2 e = P - A.xy - t * d; v = neon(dot(e, e), B.x);
    } else {
      vec2 q = P - A.xy; float r = length(q); float d2;
      if (dot(q, B.xy) >= B.z * r) d2 = (r - A.z) * (r - A.z);
      else { vec2 e = P - D.xy, g = P - D.zw; d2 = min(dot(e, e), dot(g, g)); }
      v = neon(d2, A.w);
    }
    col += C.rgb * v * C.a * (1.0 - col);
  }
  float n = hash(px) + hash(px + 71.7) + hash(px + 153.3) + hash(px + 239.1) - 2.0;
  vec3 dither = vec3(hash(px + 311.5), hash(px + 419.9), hash(px + 503.3)) - 0.5;
  gl_FragColor = vec4(col + (n * uGrain + dither) / 255.0, 1.0);
}`;

const TILE = 2048;
type Gl = { canvas: HTMLCanvasElement; gl: WebGLRenderingContext; loc: (n: string) => WebGLUniformLocation | null };
let shared: Gl | null | undefined;

function createGl(): Gl | null {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  if (!gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision) return null;
  const prog = gl.createProgram();
  if (!prog) return null;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.warn("Wallpaper-Shader:", gl.getShaderInfoLog(sh)); return null; }
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  return { canvas, gl, loc: (n) => gl.getUniformLocation(prog, n) };
}

function drawWithGl(g: Gl, ctx: CanvasRenderingContext2D, w: number, h: number, f: LightField): boolean {
  const { gl, canvas, loc } = g;
  const s = Math.min(w, h), lights = f.lights.slice(0, MAX_LIGHTS);
  const pack = (pick: (l: Light) => number[]) => {
    const out = new Float32Array(MAX_LIGHTS * 4);
    lights.forEach((l, i) => out.set(pick(l), i * 4));
    return out;
  };
  const div = (v: number[]) => v.map((n) => n / s);
  gl.uniform2f(loc("uSize"), w, h);
  gl.uniform1f(loc("uS"), s);
  gl.uniform3f(loc("uBg0"), f.bg0[0] / 255, f.bg0[1] / 255, f.bg0[2] / 255);
  gl.uniform3f(loc("uBg1"), f.bg1[0] / 255, f.bg1[1] / 255, f.bg1[2] / 255);
  gl.uniform2f(loc("uBgAt"), f.bgAt[0], f.bgAt[1]);
  gl.uniform1f(loc("uWarp"), f.warp ? 1 : 0);
  gl.uniform1f(loc("uGrain"), GRAIN * Math.sqrt(3));
  gl.uniform1i(loc("uCount"), lights.length);
  gl.uniform4fv(loc("uA"), pack((l) => div(l.a)));
  gl.uniform4fv(loc("uB"), pack((l) => (l.kind === 1 ? [l.b[0] / s, 0, 0, 1] : [l.b[0], l.b[1], l.b[2], l.kind])));
  gl.uniform4fv(loc("uD"), pack((l) => div(l.d)));
  gl.uniform4fv(loc("uC"), pack((l) => [...l.c, l.op]));
  // In Kacheln zeichnen: 4K und Ultrawide passen nicht auf jedem Gerät in einem Stück auf die Grafikkarte
  for (let y = 0; y < h; y += TILE) for (let x = 0; x < w; x += TILE) {
    const tw = Math.min(TILE, w - x), th = Math.min(TILE, h - y);
    if (canvas.width !== tw || canvas.height !== th) { canvas.width = tw; canvas.height = th; }
    gl.viewport(0, 0, tw, th);
    gl.uniform2f(loc("uTile"), x, h - y - th);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (gl.isContextLost()) return false;
    ctx.drawImage(canvas, x, y);
  }
  return true;
}

/** Ersatz ohne WebGL: klein rechnen, mit Korn versehen, hochskalieren. */
function drawWithCpu(ctx: CanvasRenderingContext2D, w: number, h: number, f: LightField) {
  const scale = Math.min(1, 640 / Math.max(w, h));
  const sw = Math.max(1, Math.round(w * scale)), sh = Math.max(1, Math.round(h * scale));
  const small = document.createElement("canvas");
  small.width = sw; small.height = sh;
  const sctx = small.getContext("2d")!;
  const img = sctx.createImageData(sw, sh);
  for (let y = 0, i = 0; y < sh; y++) for (let x = 0; x < sw; x++, i += 4) {
    const c = evalField(f, w, h, ((x + 0.5) / sw) * w, ((y + 0.5) / sh) * h);
    for (let k = 0; k < 3; k++) img.data[i + k] = Math.floor(c[k] * 255 + Math.random());
    img.data[i + 3] = 255;
  }
  sctx.putImageData(img, 0, 0);
  ctx.save();
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(small, 0, 0, w, h);
  ctx.restore();
}

export function drawLightField(ctx: CanvasRenderingContext2D, w: number, h: number, f: LightField) {
  if (shared === undefined || shared?.gl.isContextLost()) shared = createGl();
  if (shared && drawWithGl(shared, ctx, w, h, f)) return;
  drawWithCpu(ctx, w, h, f);
}
