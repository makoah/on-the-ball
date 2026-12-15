import { rnd, type Scene } from "../engine";

// Alles wordt getekend op 320 x 180 beeldpunten, en daarna grof uitvergroot.
export const W = 320, H = 180;
type C = CanvasRenderingContext2D;
export interface Kit { a: string; b: string }
const SKIN = ["#f0c39a", "#e3ad82", "#c98a5b", "#8a5a3a", "#5e3b26"];
const HAIR = ["#2b1a10", "#6b4423", "#d9b25a", "#111111", "#a8552a"];

export const TIMES = { build: 3300, flight: 480 };
export const sceneLength = (s: Scene) => TIMES.build + TIMES.flight + (s.outcome === "goal" ? 3000 : 1900);

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const cl = (x: number) => Math.max(0, Math.min(1, x));
const ease = (t: number) => t * t * (3 - 2 * t);
const gy = (z: number) => 88 + z * 80;
const lineX = (z: number) => 258 + z * 34;

function seg(c: C, x0: number, y0: number, x1: number, y1: number, w: number, col: string) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  c.fillStyle = col;
  for (let i = 0; i <= n; i++) c.fillRect(Math.round(lerp(x0, x1, i / n) - w / 2), Math.round(lerp(y0, y1, i / n) - w / 2), w, w);
}

type Pose = "run" | "stand" | "kick" | "head" | "slide" | "dive" | "joy" | "sad" | "wall";
interface Man { x: number; z: number; h?: number; kit: Kit; pose: Pose; ph?: number; face?: 1 | -1; look: number; keeper?: boolean; lean?: number }

function man(c: C, m: Man) {
  const s = 0.82 + m.z * 0.34, f = m.face ?? 1;
  const X = m.x, Y = gy(m.z) - (m.h ?? 0);
  const skin = SKIN[m.look % SKIN.length], hair = HAIR[(m.look * 3) % HAIR.length];
  const w = s > 1 ? 3 : 2;
  c.fillStyle = "rgba(0,0,0,.28)";
  c.fillRect(Math.round(X - 7 * s), Math.round(gy(m.z) - 1), Math.round(14 * s), 2);
  // Het lijf in eigen maten, x naar voren en y omhoog.
  const P = (x: number, y: number): [number, number] => {
    if (m.pose === "dive" || m.pose === "slide") {
      const k = m.lean ?? 1, a = (m.pose === "slide" ? -1 : 1) * k * 1.32, cy = m.pose === "slide" ? 4 : 12;
      const dx = x, dy = y - cy;
      return [X + f * s * (dx * Math.cos(a) + dy * Math.sin(a)), Y - s * (cy * (1 - k * 0.5) + dy * Math.cos(a) - dx * Math.sin(a))];
    }
    return [X + f * x * s, Y - y * s];
  };
  const limb = (a: [number, number], b: [number, number], d: [number, number], col: string, end: string, ww = w) => {
    seg(c, ...a, ...b, ww, col); seg(c, ...b, ...d, ww, end);
  };
  const ph = m.ph ?? 0;
  const leg = (swing: number, bend: number) => {
    const kx = Math.sin(swing) * 8, ky = 16 - Math.cos(swing) * 8;
    const a = swing - bend;
    limb(P(0, 16), P(kx, ky), P(kx + Math.sin(a) * 8, ky - Math.cos(a) * 8), skin, m.kit.b === "#ffffff" ? "#f4f4f4" : m.kit.a);
    const [fx, fy] = P(kx + Math.sin(a) * 8 + 1, ky - Math.cos(a) * 8);
    c.fillStyle = "#101010"; c.fillRect(Math.round(fx - 1), Math.round(fy - 1), w + 1, 2);
  };
  const arm = (a: number, up = 0) => {
    const ex = Math.sin(a) * 5, ey = 26 - Math.cos(a) * 5 + up * 8;
    limb(P(0, 26), P(ex, ey), P(ex + Math.sin(a + 0.9) * 5, ey - Math.cos(a + 0.9) * 5 + up * 8), m.kit.a, skin, 2);
  };
  if (m.pose === "run") { leg(Math.sin(ph) * 0.9, Math.max(0, Math.cos(ph)) * 1.2); arm(-Math.sin(ph) * 0.9); }
  else if (m.pose === "kick") { leg(-0.25, 0.1); arm(-0.9); }
  else if (m.pose === "head") { leg(-0.5, 0.9); arm(1.4); }
  else if (m.pose === "slide") { leg(0.5, 1.4); arm(-1.2); }
  else if (m.pose === "dive") { leg(-0.15, 0.5); arm(Math.PI * 0.92, 0); }
  else if (m.pose === "joy") { leg(Math.sin(ph) * 0.8, Math.max(0, Math.cos(ph))); arm(2.5); }
  else { leg(-0.12, 0); arm(m.pose === "sad" ? 2.3 : 0.1); }
  // Romp, broek, hoofd
  seg(c, ...P(0, 17), ...P(0, 18), Math.round(6 * s), m.kit.b === m.kit.a ? "#fff" : m.kit.b);
  seg(c, ...P(0, 20.5), ...P(m.pose === "run" ? 1.5 : 0, 26), Math.round(6 * s), m.kit.a);
  seg(c, ...P(-0.8, 21), ...P(0.4, 26), 1, m.kit.b);
  const [hx, hy] = P(m.pose === "run" ? 2.5 : 0.5, 32);
  const r = Math.round(5 * s);
  c.fillStyle = skin; c.fillRect(Math.round(hx - r / 2), Math.round(hy - r / 2), r, r);
  c.fillStyle = hair; c.fillRect(Math.round(hx - r / 2), Math.round(hy - r / 2) - 1, r, 2); c.fillRect(Math.round(f > 0 ? hx - r / 2 : hx + r / 2 - 1), Math.round(hy - r / 2), 1, 3);
  if (m.pose === "run") { leg(-Math.sin(ph) * 0.9, Math.max(0, -Math.cos(ph)) * 1.2); arm(Math.sin(ph) * 0.9); }
  else if (m.pose === "kick") { leg(lerp(-1.1, 1.3, cl(ph)), lerp(1.2, 0, cl(ph * 1.5))); arm(1.1); }
  else if (m.pose === "head") { leg(0.3, 1.2); arm(-1.2); }
  else if (m.pose === "slide") { leg(0.05, 0); arm(1.8); }
  else if (m.pose === "dive") { leg(0.25, 0.2); arm(Math.PI * 1.02, 0); }
  else if (m.pose === "joy") { leg(-Math.sin(ph) * 0.8, Math.max(0, -Math.cos(ph))); arm(-2.7); }
  else if (m.pose === "wall") { leg(0.1, 0); seg(c, ...P(1, 25), ...P(3, 17), 2, skin); }
  else { leg(0.14, 0); arm(m.pose === "sad" ? -2.3 : -0.15); }
}

function ball(c: C, x: number, z: number, h: number, spin: number) {
  const r = z > 0.5 ? 5 : 4;
  c.fillStyle = "rgba(0,0,0,.35)"; c.fillRect(Math.round(x - r / 2), Math.round(gy(z) - 1), r, 2);
  const X = Math.round(x - r / 2), Y = Math.round(gy(z) - h - r);
  c.fillStyle = "#fff"; c.fillRect(X + 1, Y, r - 2, r); c.fillRect(X, Y + 1, r, r - 2);
  c.fillStyle = "#222"; const k = Math.floor(spin * 10) % 4; c.fillRect(X + 1 + (k % 2), Y + 1 + (k >> 1), 1, 1); c.fillRect(X + r - 2 - (k % 2), Y + r - 2 - (k >> 1), 1, 1);
}

/* ---------- Tribune en veld ---------- */
const cache = new Map<string, HTMLCanvasElement>();
function crowdTile(kit: Kit, fill: number, frame: number): HTMLCanvasElement {
  const key = `${kit.a}${kit.b}${Math.round(fill * 20)}${frame}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (cache.size > 24) cache.clear();
  const el = document.createElement("canvas"); el.width = W + 8; el.height = 62;
  const c = el.getContext("2d")!, d = { rng: 99 };
  c.fillStyle = "#343a46"; c.fillRect(0, 0, W + 8, 62);
  for (let y = 4; y < 62; y += 5) {
    c.fillStyle = y % 10 === 4 ? "#2a2f3a" : "#3d4452"; c.fillRect(0, y + 3, W + 8, 2);
    for (let x = (y % 2) * 2; x < W + 8; x += 4) {
      const r = rnd(d), t = rnd(d), j = rnd(d) < 0.5 ? 1 : 0;
      if (r > fill) continue;
      const up = frame ? (j ? -1 : 1) : 0;
      c.fillStyle = t < 0.4 ? kit.a : t < 0.6 ? kit.b : t < 0.75 ? "#39506e" : t < 0.88 ? "#7a6a55" : "#8c2f2f";
      c.fillRect(x, y + 1 + up, 3, 3);
      c.fillStyle = SKIN[Math.floor(t * 50) % 5]; c.fillRect(x + 1, y - 1 + up, 2, 2);
    }
  }
  cache.set(key, el);
  return el;
}
const ADS = ["KWARK KING", "PILS VAN OPA", "AUTOHANDEL ROEST", "KRAKELING CHIPS", "TURBO 486", "LEK & ZN."];
// Een minilettertype van 3 x 5 punten, net genoeg voor de reclameborden.
const FONT: Record<string, string[]> = {
  A: ["010", "101", "111", "101", "101"], B: ["110", "101", "110", "101", "110"], C: ["011", "100", "100", "100", "011"], D: ["110", "101", "101", "101", "110"], E: ["111", "100", "110", "100", "111"],
  G: ["011", "100", "101", "101", "011"], H: ["101", "101", "111", "101", "101"], I: ["111", "010", "010", "010", "111"], K: ["101", "110", "100", "110", "101"], L: ["100", "100", "100", "100", "111"],
  N: ["110", "101", "101", "101", "101"], O: ["010", "101", "101", "101", "010"], P: ["110", "101", "110", "100", "100"], R: ["110", "101", "110", "110", "101"], S: ["011", "100", "010", "001", "110"], T: ["111", "010", "010", "010", "010"],
  U: ["101", "101", "101", "101", "111"], V: ["101", "101", "101", "101", "010"], W: ["101", "101", "101", "111", "101"], Z: ["111", "001", "010", "100", "111"], "4": ["101", "101", "111", "001", "001"], "8": ["111", "101", "111", "101", "111"], "6": ["100", "100", "111", "101", "111"], "&": ["010", "101", "010", "101", "011"], ".": ["000", "000", "000", "000", "010"],
};
function tiny(c: C, s: string, x: number, y: number, col: string) {
  c.fillStyle = col;
  for (const ch of s) { FONT[ch]?.forEach((r, j) => [...r].forEach((v, i) => { if (v === "1") c.fillRect(x + i, y + j, 1, 1); })); x += 4; }
}

export interface View { home: Kit; fill: number; night: boolean; noise: number }
function backdrop(c: C, v: View, t: number, flip: boolean) {
  c.fillStyle = v.night ? "#0b1230" : "#7fb2e0"; c.fillRect(0, 0, W, 14);
  const exc = v.noise;
  const tile = crowdTile(v.home, v.fill, exc > 0.2 && Math.floor(t / (exc > 0.7 ? 130 : 320)) % 2 ? 1 : 0);
  c.drawImage(tile, exc > 0.7 ? Math.floor(t / 130) % 2 * -2 : 0, 10);
  if (v.night) { c.fillStyle = "rgba(6,10,40,.35)"; c.fillRect(0, 10, W, 62); }
  c.fillStyle = "#20242c"; c.fillRect(0, 8, W, 3);
  // Reclameborden. De tekst blijft leesbaar als het beeld gespiegeld is.
  c.save();
  if (flip) { c.translate(W, 0); c.scale(-1, 1); }
  ADS.slice(0, 5).forEach((a, i) => { c.fillStyle = ["#f4f1e4", "#1b4fa0", "#ffd400", "#b7202a", "#0f6b45"][i]; c.fillRect(i * 66 - 4, 71, 65, 10); tiny(c, a, i * 66 + Math.floor((62 - a.length * 4) / 2) - 2, 74, i === 0 || i === 2 ? "#111" : "#fff"); });
  c.restore();
  for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? (v.night ? "#2a8040" : "#3b9a44") : (v.night ? "#257539" : "#348d3d"); c.fillRect(0, 81 + i * 10, W, 10); }
}

function goal(c: C, front: boolean, shake: number) {
  const a = 0.26, b = 0.8, hA = 40, hB = 48, dx = 20;
  const ax = lineX(a), bx = lineX(b), ay = gy(a), by = gy(b);
  if (!front) {
    c.globalAlpha = 0.55;
    for (let i = 0; i <= 12; i++) { const z = i / 12, x = lerp(ax, bx, z), y = lerp(ay, by, z), h = lerp(hA, hB, z); seg(c, x, y - h, x + dx + shake, y - h * 0.55, 1, "#dfe6ea"); seg(c, x + dx + shake, y - h * 0.55, x + dx, y, 1, "#dfe6ea"); }
    for (let j = 0; j <= 6; j++) { const k = j / 6; seg(c, ax + dx + shake * k, ay - hA * 0.55 * k, bx + dx + shake * k, by - hB * 0.55 * k, 1, "#dfe6ea"); }
    for (const z of [0, 1]) { const x = z ? bx : ax, y = z ? by : ay, h = z ? hB : hA; for (let j = 1; j < 6; j++) seg(c, x, y - h * j / 6, x + dx, y - h * 0.55 * j / 6, 1, "#c9d3d8"); }
    c.globalAlpha = 1;
    seg(c, ax, ay, ax, ay - hA, 3, "#ffffff"); seg(c, ax, ay - hA, bx, by - hB, 3, "#ffffff");
  } else seg(c, bx, by, bx, by - hB, 3, "#ffffff");
}
function marks(c: C) {
  const L = (z0: number, z1: number, off: number) => seg(c, lineX(z0) - off, gy(z0), lineX(z1) - off, gy(z1), 1, "#e8f3e4");
  L(0, 1.12, 0); L(0.02, 1.08, 118); seg(c, lineX(0.02) - 118, gy(0.02), lineX(0.02), gy(0.02), 1, "#e8f3e4"); seg(c, lineX(1.08) - 118, gy(1.08), lineX(1.08), gy(1.08), 1, "#e8f3e4");
  L(0.16, 0.92, 42); seg(c, lineX(0.16) - 42, gy(0.16), lineX(0.16), gy(0.16), 1, "#e8f3e4"); seg(c, lineX(0.92) - 42, gy(0.92), lineX(0.92), gy(0.92), 1, "#e8f3e4");
  c.fillStyle = "#fff"; c.fillRect(Math.round(lineX(0.53) - 84), Math.round(gy(0.53)), 3, 2);
}

/** Tekent een hele kans op tijdstip t (ms). Aanval gaat naar rechts, voor de uitploeg gespiegeld. */
export function drawScene(c: C, s: Scene, t: number, atk: Kit, def: Kit, view: View) {
  const d = { rng: s.seed };
  const r = Array.from({ length: 12 }, () => rnd(d));
  const { build: B, flight: F } = TIMES;
  const p = cl(t / B), fly = cl((t - B) / F), after = Math.max(0, t - B - F);
  const run = t / 75, out = s.outcome, flip = s.side === 1;
  const look = Math.floor(r[0] * 5), look2 = Math.floor(r[1] * 5);
  c.save();
  if (flip) { c.translate(W, 0); c.scale(-1, 1); }
  const isGoal = out === "goal" && fly >= 1;
  backdrop(c, { ...view, noise: isGoal ? 1 : after > 0 && after < 700 ? 0.4 : p > 0.75 ? 0.3 : 0.1 }, t, flip);
  marks(c); goal(c, false, isGoal && after < 500 ? Math.sin(after / 40) * 5 + 4 : 0);

  const men: Man[] = [];
  // Doel van de bal
  const tz = out === "wide" ? (r[2] < 0.5 ? 0.12 : 0.97) : out === "post" ? (r[2] < 0.5 ? 0.27 : 0.79) : 0.34 + r[2] * 0.38;
  const th = out === "over" ? 66 + r[3] * 14 : out === "post" ? 18 + r[3] * 14 : 5 + r[3] * 28;
  // Waar de schutter staat op het moment van schieten
  const at = { solo: [186, 0.6], cross: [206, 0.52], long: [112, 0.62], one: [204, 0.56], freekick: [124, 0.6], corner: [214, 0.5], penalty: [lineX(0.53) - 84, 0.53] }[s.kind] as [number, number];
  let bx = at[0], bz = at[1], bh = 0;
  const airborne = s.kind === "cross" || s.kind === "corner";
  const kicking = t >= B - 130 && t < B + 320;

  // Schutter
  const sh: Man = { x: at[0], z: at[1], kit: atk, pose: "run", ph: run, look };
  if (s.kind === "solo") { sh.x = lerp(30, at[0], p); sh.z = at[1] + Math.sin(p * 7) * 0.1 * (1 - p); }
  if (s.kind === "one") { sh.x = lerp(84, at[0], p); }
  if (s.kind === "long") { sh.x = lerp(52, at[0], ease(p)); if (p < 0.35) sh.pose = "stand"; }
  if (airborne) { const q = cl((p - 0.35) / 0.65); sh.x = lerp(at[0] - 74, at[0], q); sh.z = lerp(0.75, at[1], q); if (p < 0.35) sh.pose = "stand"; }
  if (s.kind === "freekick" || s.kind === "penalty") { const q = cl((p - 0.68) / 0.32); sh.x = lerp(at[0] - 44, at[0] - 4, q); sh.z = at[1] + 0.06 * (1 - q); if (q <= 0) sh.pose = "stand"; }
  if (kicking) {
    if (airborne) { sh.pose = "head"; sh.h = Math.sin(cl((t - B + 130) / 450) * Math.PI) * 13; }
    else { sh.pose = "kick"; sh.ph = cl((t - B + 130) / 260); }
  } else if (t >= B + 320) {
    if (isGoal) { sh.pose = "joy"; sh.ph = t / 80; sh.x = at[0] - cl(after / 2600) * 90; sh.z = lerp(at[1], 0.95, cl(after / 1400)); sh.face = -1; sh.h = Math.abs(Math.sin(t / 150)) * 5; }
    else sh.pose = out === "offside" || out === "save" || out === "block" ? "stand" : "sad";
  }

  // Bal tot aan het schot
  if (t < B) {
    if (s.kind === "solo" || s.kind === "one") { bx = sh.x + 8 + Math.sin(run) * 3; bz = sh.z + 0.03; }
    else if (s.kind === "long") { if (p < 0.35) { const q = p / 0.35; bx = lerp(14, 60, q); bz = lerp(0.2, at[1], q); bh = Math.abs(Math.sin(q * 6)) * 7 * (1 - q); } else { bx = sh.x + 8 + Math.sin(run) * 2; bz = sh.z; } }
    else if (airborne) {
      const corner = s.kind === "corner", q = cl((p - 0.62) / 0.38);
      const hx = corner ? 286 : lerp(96, 226, ease(cl(p / 0.6))), hz = corner ? 1.02 : 0.06;
      men.push({ x: hx - (corner ? -7 : 2), z: hz, kit: atk, look: look2, pose: p < 0.56 ? (corner ? "stand" : "run") : p < 0.7 ? "kick" : "stand", ph: p < 0.56 ? run : cl((p - 0.56) / 0.1), face: corner ? -1 : 1 });
      if (q <= 0) { bx = hx + (corner ? 0 : 7); bz = hz; } else { bx = lerp(hx, at[0] + 4, q); bz = lerp(hz, at[1], q); bh = lerp(0, 40, q) + Math.sin(q * Math.PI) * 26; }
    }
  } else {
    // Vlucht en nasleep
    const sx = at[0] + 8, sz = at[1], s0 = airborne ? 40 : 2;
    const gx = lineX(tz) - 2;
    if (out === "block" || out === "offside") {
      const bxx = out === "block" ? lerp(sx, 238, 0.45) : sx + 30;
      if (fly < 1) { bx = lerp(sx, bxx, fly); bz = sz; bh = lerp(s0, 8, fly); }
      else { bx = out === "block" ? bxx - after * 0.05 : bxx + Math.min(after * 0.02, 12); bz = sz + (out === "block" ? after * 0.0002 : 0); bh = out === "block" ? Math.abs(Math.sin(after / 260)) * 18 * Math.max(0, 1 - after / 1500) : 0; }
    } else {
      const curve = s.kind === "freekick" ? Math.sin(fly * Math.PI) * 22 : Math.sin(fly * Math.PI) * 5;
      bx = lerp(sx, gx, fly); bz = lerp(sz, tz, fly); bh = lerp(s0, th, fly) + curve;
      if (fly >= 1) {
        const a = after / 1000;
        if (out === "goal") { bx = gx + Math.min(17, after * 0.12); bh = Math.max(0, th - a * a * 190); }
        if (out === "save") { const held = r[4] < 0.45; if (held) { bx = gx - 10; bh = Math.max(3, th - a * a * 110); } else { bx = gx - 6 - after * 0.03; bz = tz + after * 0.0005; bh = Math.max(0, th + a * 24 - a * a * 130); } }
        if (out === "post") { bx = gx - after * 0.1; bh = Math.max(0, th + a * 30 - a * a * 140); bz = tz + after * 0.0003; }
        if (out === "wide") { bx = gx + after * 0.12; bh = Math.max(0, th - a * a * 100); }
        if (out === "over") { bx = gx + after * 0.14; bh = th + a * 22; bz = tz - after * 0.0003; }
      }
    }
  }

  // Keeper
  const kz = 0.53, k: Man = { x: lineX(kz) - 9, z: kz, kit: gloves(def, atk), pose: "stand", face: -1, look: (look + 2) % 5, keeper: true };
  k.z += Math.sin(t / 260) * 0.02;
  if (s.kind === "one") k.x -= ease(p) * 22;
  const reach = cl((t - B - 60) / (F - 80));
  if (t > B + 60 && out !== "block" && out !== "offside" && out !== "over") {
    const wrong = out === "goal" ? (r[6] < 0.35 ? -1 : 0.62) : 1;
    const goalZ = kz + (tz - kz) * wrong;
    const side = goalZ > kz ? 1 : -1;
    k.z = lerp(kz, Math.min(0.86, Math.max(0.2, goalZ)), ease(reach));
    if (Math.abs(tz - kz) > 0.05 || out === "goal") {
      k.pose = "dive"; k.lean = ease(reach); k.face = side > 0 ? -1 : 1;
      k.h = Math.max(0, Math.sin(cl((t - B - 60) / 750) * Math.PI) * Math.min(18, th * 0.6));
    }
    if (out === "save" && after > 900) { k.pose = "stand"; k.h = 0; }
  }

  // Verdedigers en meelopers
  if (s.kind === "solo") {
    const q = cl((p - 0.35) / 0.35);
    men.push({ x: lerp(168, sh.x < 120 ? 126 : 120, q), z: 0.64, kit: def, pose: p > 0.5 ? "slide" : "run", lean: cl((p - 0.5) * 6), ph: run, face: -1, look: look2 });
    men.push({ x: lerp(206, 224, p), z: 0.32, kit: def, pose: p < 0.95 ? "run" : "stand", ph: run * 0.7, face: -1, look: (look2 + 1) % 5 });
    men.push({ x: lerp(60, 178, p), z: 0.2, kit: atk, pose: p < 1 ? "run" : "stand", ph: run + 1, look: (look + 3) % 5 });
  }
  if (s.kind === "one") men.push({ x: lerp(52, at[0] - 40, p), z: 0.66, kit: def, pose: p < 1 ? "run" : "sad", ph: run * 1.1, look: look2 });
  if (s.kind === "long") {
    men.push({ x: 176, z: 0.42, kit: def, pose: out === "block" && t > B ? "slide" : "stand", lean: cl((t - B) / 200), face: -1, look: look2 });
    men.push({ x: 206, z: 0.75, kit: def, pose: "stand", face: -1, look: (look2 + 2) % 5 }); men.push({ x: 190, z: 0.18, kit: atk, pose: "stand", look: (look + 1) % 5 });
  }
  if (airborne) {
    const q = cl((p - 0.5) / 0.5);
    men.push({ x: lerp(196, at[0] + 14, q), z: at[1] + 0.1, kit: def, pose: kicking ? "head" : q > 0 && q < 1 ? "run" : "stand", h: kicking ? Math.sin(cl((t - B + 60) / 400) * Math.PI) * 8 : 0, ph: run, face: -1, look: look2 });
    men.push({ x: 188, z: 0.24, kit: def, pose: "stand", face: -1, look: (look2 + 2) % 5 }); men.push({ x: 172, z: 0.36, kit: atk, pose: "stand", look: (look + 2) % 5 });
    if (s.kind === "corner") { men.push({ x: 232, z: 0.3, kit: def, pose: "stand", face: -1, look: 1 }); men.push({ x: 196, z: 0.82, kit: atk, pose: "stand", look: 3 }); }
  }
  if (s.kind === "freekick") for (let i = 0; i < 4; i++) men.push({ x: 184 + i * 3, z: 0.44 + i * 0.1, kit: def, pose: "wall", face: -1, look: (look2 + i) % 5, h: t > B && t < B + 420 ? Math.sin(((t - B) / 420) * Math.PI) * 9 : 0 });
  if (out === "block" && s.kind !== "long" && s.kind !== "freekick") men.push({ x: lerp(sh.x + 62, lerp(at[0] + 8, 238, 0.45) + 5, cl((t - B + 500) / 650)), z: at[1] + 0.02, kit: def, pose: t > B - 350 ? "slide" : "run", lean: cl((t - B + 350) / 250), ph: run, face: -1, look: (look2 + 3) % 5 });
  if (isGoal) for (const m of men) { if (m.kit === atk) { m.pose = "joy"; m.ph = t / 85; m.x -= cl(after / 2000) * 30; m.face = -1; } else { m.pose = "sad"; m.h = 0; } }
  men.push(sh, k);

  const drawBall = () => ball(c, bx, bz, bh, t / 600);
  const behind = bz < 0.8 && bx > lineX(bz);
  if (behind) drawBall();
  let done = behind;
  for (const m of men.sort((a, b) => a.z - b.z)) { if (!done && m.z > bz) { drawBall(); done = true; } man(c, m); }
  if (!done) drawBall();
  goal(c, true, 0);

  if (out === "offside" && t > B * 0.9) {
    // De grensrechter met zijn vlag
    man(c, { x: 150, z: 1.02, kit: { a: "#151515", b: "#151515" }, pose: "stand", look: 1 });
    seg(c, 150, gy(1.02) - 30, 150, gy(1.02) - 52, 2, "#ddd"); c.fillStyle = Math.floor(t / 160) % 2 ? "#ffde2e" : "#e2231a"; c.fillRect(151, Math.round(gy(1.02) - 53), 12, 8);
  }
  c.restore();
}

/* ---------- Overzicht van het veld, zolang er niets gebeurt ---------- */
export class Pitch {
  private men: { x: number; y: number; bx: number; by: number; side: 0 | 1; gk: boolean }[] = [];
  private bx = 0.5; private by = 0.5; private tx = 0.5; private ty = 0.5; private who = 0; private wait = 0;
  constructor(home: string, away: string) {
    for (const side of [0, 1] as const) {
      const f = (side ? away : home).split("-").map(Number);
      this.men.push({ x: 0, y: 0, bx: side ? 0.96 : 0.04, by: 0.5, side, gk: true });
      f.forEach((n, l) => { for (let i = 0; i < n; i++) { const x = 0.2 + l * (0.56 / Math.max(1, f.length - 1)); this.men.push({ x: 0, y: 0, bx: side ? 1 - x : x, by: (i + 0.5) / n, side, gk: false }); } });
    }
    for (const m of this.men) { m.x = m.bx * 0.5 + (m.side ? 0.5 : 0); m.y = m.by; }
  }
  update(dt: number, press: number) {
    this.wait -= dt;
    if (this.wait <= 0) {
      const side: 0 | 1 = Math.random() < 0.5 + press * 0.3 ? 0 : 1;
      const own = this.men.map((m, i) => ({ m, i })).filter((x) => x.m.side === side && !x.m.gk).sort((a, b) => Math.hypot(a.m.x - this.bx, a.m.y - this.by) - Math.hypot(b.m.x - this.bx, b.m.y - this.by));
      this.who = own[Math.floor(Math.random() * Math.min(6, own.length))]?.i ?? 0;
      this.wait = 500 + Math.random() * 800;
    }
    const w = this.men[this.who];
    this.tx = w.x + (w.side ? -0.012 : 0.012); this.ty = w.y;
    const k = Math.min(1, dt / 170);
    this.bx += (this.tx - this.bx) * k; this.by += (this.ty - this.by) * k;
    this.men.forEach((m, i) => {
      const shift = (this.bx - 0.5) * 0.42;
      let x = m.gk ? m.bx : m.bx * 0.82 + 0.09 + shift, y = m.gk ? 0.5 + (this.by - 0.5) * 0.2 : m.by * 0.8 + 0.1 + (this.by - 0.5) * 0.18;
      const dist = Math.hypot(m.x - this.bx, m.y - this.by);
      if (!m.gk && dist < 0.13 && i !== this.who) { x = lerp(x, this.bx, 0.6); y = lerp(y, this.by, 0.6); }
      if (i === this.who) x += m.side ? -0.05 : 0.05;
      const sp = Math.min(1, dt / 620);
      m.x += (cl(x) - m.x) * sp; m.y += (cl(y) - m.y) * sp;
    });
  }
  draw(c: C, home: Kit, away: Kit, view: View, t: number) {
    backdrop(c, { ...view, noise: view.noise }, t, false);
    const P = (x: number, y: number): [number, number] => { const inset = lerp(42, 10, y); return [lerp(inset, W - inset, x), lerp(87, 174, y)]; };
    const L = (a: [number, number], b: [number, number]) => seg(c, ...P(...a), ...P(...b), 1, "#e8f3e4");
    L([0, 0], [1, 0]); L([0, 1], [1, 1]); L([0, 0], [0, 1]); L([1, 0], [1, 1]); L([0.5, 0], [0.5, 1]);
    for (const s of [0, 1]) { const x = s ? 0.85 : 0.15; L([s, 0.2], [x, 0.2]); L([x, 0.2], [x, 0.8]); L([x, 0.8], [s, 0.8]); const [gx, g0] = P(s, 0.4), [gx2, g1] = P(s, 0.6); seg(c, gx, g0, gx, g0 - 10, 2, "#fff"); seg(c, gx2, g1, gx2, g1 - 11, 2, "#fff"); seg(c, gx, g0 - 10, gx2, g1 - 11, 1, "#fff"); }
    for (let a = 0; a < 40; a++) { const q = (a / 40) * Math.PI * 2, [x, y] = P(0.5 + Math.cos(q) * 0.085, 0.5 + Math.sin(q) * 0.16); c.fillStyle = "#e8f3e4"; c.fillRect(Math.round(x), Math.round(y), 1, 1); }
    const [bx, by] = P(this.bx, this.by);
    for (const m of [...this.men].sort((a, b) => a.y - b.y)) {
      const [x, y] = P(m.x, m.y), kit = m.gk ? (m.side ? gloves(away, home) : gloves(home, away)) : m.side ? away : home, X = Math.round(x), Y = Math.round(y), st = Math.floor(t / 130 + m.bx * 9) % 2;
      c.fillStyle = "rgba(0,0,0,.3)"; c.fillRect(X - 2, Y, 6, 1);
      c.fillStyle = "#e3ad82"; c.fillRect(X, Y - 3, 1, 3 - st); c.fillRect(X + 2, Y - 3, 1, 2 + st); c.fillRect(X, Y - 11, 3, 3);
      c.fillStyle = kit.b; c.fillRect(X, Y - 5, 3, 2); c.fillStyle = kit.a; c.fillRect(X - 1, Y - 8, 5, 3);
    }
    c.fillStyle = "#fff"; c.fillRect(Math.round(bx) + 3, Math.round(by) - 2, 3, 3);
  }
}

const rgb = (x: string) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
const far = (x: string, y: string) => Math.hypot(...rgb(x).map((v, i) => v - rgb(y)[i]));
/** Het keepersshirt dat het minst op de andere shirts lijkt. */
function gloves(own: Kit, other: Kit): Kit {
  const best = ["#e8d33f", "#6fd06f", "#e07ab8", "#8d939c"].map((x) => ({ x, d: Math.min(far(x, own.a), far(x, other.a)) })).sort((p, q) => q.d - p.d)[0];
  return { a: best.x, b: "#222222" };
}
/** Als de shirts te veel op elkaar lijken, speelt de uitploeg in het wit of zwart. */
export function kits(h: [string, string], a: [string, string]): [Kit, Kit] {
  const home: Kit = { a: h[0], b: h[1] };
  if (far(h[0], a[0]) > 120) return [home, { a: a[0], b: a[1] }];
  if (far(h[0], a[1]) > 120) return [home, { a: a[1], b: a[0] }];
  return [home, far(h[0], "#ffffff") > 160 ? { a: "#ffffff", b: "#1b2a4a" } : { a: "#1b2a4a", b: "#ffffff" }];
}
