import * as T from "three";
import { rnd, type Scene } from "../../engine";
import type { Kit, View } from "../scenes";
import { lerp, loadAssets, Man, type Assets, type ClipName } from "./man";
import { buildGround, type Ground } from "./ground";
import { Painter } from "./painter";

export const VW = 800, VH = 340;
const cl = (x: number) => Math.max(0, Math.min(1, x));
const ease = (t: number) => t * t * (3 - 2 * t);
const GX = 52.5, G = 9.81;

const FLY: Record<Scene["kind"], number> = { solo: 520, cross: 430, long: 900, one: 430, freekick: 880, corner: 430, penalty: 430 };
/** Alle tijden van een scène in milliseconden: aanloop, vlucht van de bal, en totaal. */
export const timing = (s: Scene) => ({ build: 3400, flight: FLY[s.kind], total: 3400 + FLY[s.kind] + (s.outcome === "goal" ? 4300 : 1900) });

interface Plan { s: Scene; k: 1 | -1; r: number[]; K: T.Vector3; target: T.Vector3; kick: ClipName; head: boolean }
const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

export class Stage {
  private gl: T.WebGLRenderer;
  private world = new T.Scene();
  private cam = new T.PerspectiveCamera(30, VW / VH, 0.3, 400);
  private sun = new T.DirectionalLight(0xffe2b8, 3);
  private sky = new T.HemisphereLight(0xcfe0ff, 0x4a6a35, 1.1);
  private painter: Painter;
  private ground: Ground;
  private ball: T.Mesh;
  private home: Man[] = []; private away: Man[] = [];
  private gkHome!: Man; private gkAway!: Man;
  private plan?: Plan;
  private look = V(0, 1, 0);
  private mid: { m: Man; x: number; z: number; bx: number; bz: number; side: 0 | 1; ph: number; v: number; hx: number; hz: number }[] = [];
  private mb = { x: 0, z: 0, who: 0, wait: 0, fx: 0, fz: 0, t: 1, camx: 0 };

  static async create(canvas: HTMLCanvasElement, base: string, home: Kit, away: Kit, view: View, forms: [string, string]) {
    return new Stage(canvas, await loadAssets(base), home, away, view, forms);
  }
  private constructor(canvas: HTMLCanvasElement, private as: Assets, home: Kit, away: Kit, private view: View, forms: [string, string]) {
    this.gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
    this.gl.setPixelRatio(1); this.gl.setSize(VW, VH, false);
    this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = T.PCFShadowMap;
    this.gl.toneMapping = T.ACESFilmicToneMapping; this.gl.toneMappingExposure = view.night ? 1.0 : 1.05;
    this.painter = new Painter(this.gl, VW, VH);
    const n = view.night;
    this.world.background = new T.Color(n ? 0x0a1024 : 0xc9d3dc);
    this.world.fog = new T.Fog(n ? 0x0f1630 : 0xc7c9b8, 60, 190);
    this.sun.color.set(n ? 0xdfe8ff : 0xffdba6); this.sun.intensity = n ? 2.5 : 3.3; this.sky.intensity = n ? 0.75 : 1.15;
    this.sky.color.set(n ? 0x8ea4e0 : 0xd6e2ff);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03;
    const sc = this.sun.shadow.camera; sc.left = sc.bottom = -24; sc.right = sc.top = 24; sc.near = 1; sc.far = 120;
    this.world.add(this.sun, this.sun.target, this.sky);
    const skins = (i: number, o: number) => [0, 1, 2, 4, 0, 3, 1, 2, 0, 3, 1][(i + o) % 11];
    const mk = (k: Kit, o: number) => Array.from({ length: 10 }, (_, i) => new Man(as, { a: k.a, b: k.b, num: i + 2, skin: skins(i, o) }));
    this.home = mk(home, 0); this.away = mk(away, 4);
    const far = (x: string, y: string) => { const a = new T.Color(x), b = new T.Color(y); return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b); };
    const glove = (a: Kit, b: Kit) => ["#e3c52f", "#3f9f5a", "#8a4fa0", "#8d939c"].sort((p, q) => Math.min(far(q, a.a), far(q, b.a)) - Math.min(far(p, a.a), far(p, b.a)))[0];
    this.gkHome = new Man(as, { a: glove(home, away), b: "#20242c", num: 1, skin: 1, keeper: true });
    this.gkAway = new Man(as, { a: glove(away, home), b: "#20242c", num: 1, skin: 0, keeper: true });
    for (const m of [...this.home, ...this.away, this.gkHome, this.gkAway]) { m.root.visible = false; this.world.add(m.root); }
    this.ball = new T.Mesh(new T.IcosahedronGeometry(0.135, 4), new T.MeshStandardMaterial({ map: ballTexture(), roughness: 0.5 })); this.ball.castShadow = true; this.world.add(this.ball);
    this.ground = buildGround(this.gl, as, home, away, view); this.world.add(this.ground.group);
    const lay = (f: string, side: 0 | 1, men: Man[]) => { let i = 0; f.split("-").map(Number).forEach((c, l, all) => { for (let q = 0; q < c; q++, i++) { const x = -34 + l * (46 / Math.max(1, all.length - 1)), z = ((q + 0.5) / c - 0.5) * 56; if (men[i]) this.mid.push({ m: men[i], x: side ? -x : x, z, bx: side ? -x : x, bz: z, side, ph: i * 0.37 + side, v: 0, hx: 0, hz: 1 }); } }); };
    lay(forms[0], 0, this.home); lay(forms[1], 1, this.away);
  }

  dispose() {
    for (const m of [...this.home, ...this.away, this.gkHome, this.gkAway]) m.dispose();
    this.ground.dispose(); this.painter.dispose(); this.gl.dispose(); this.gl.forceContextLoss();
  }

  private light(x: number, z: number) {
    const o = this.view.night ? V(8, 46, 14) : V(-30, 34, 30 * (this.plan?.k ?? 1));
    this.sun.target.position.set(x, 0, z); this.sun.position.set(x + o.x, o.y, z + o.z); this.sun.target.updateMatrixWorld();
  }
  private shoot(px: number, py: number, pz: number, lx: number, ly: number, lz: number, fov: number) {
    this.cam.position.set(px, py, pz); this.look.set(lx, ly, lz); this.cam.lookAt(this.look);
    if (this.cam.fov !== fov) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
  }
  private finish(t: number, cheer: number, dim = 0) { this.ground.update(t, cheer, this.cam); this.painter.render(this.world, this.cam, dim); }
  private hideAll() { for (const m of [...this.home, ...this.away, this.gkHome, this.gkAway]) m.root.visible = false; }

  /* ---------- Het spel op het middenveld ---------- */
  idle(dt: number, t: number, press: number, dim: number) {
    this.plan = undefined; this.hideAll(); const b = this.mb, s = Math.min(0.08, dt / 1000);
    b.wait -= s;
    if (b.wait <= 0 && b.t >= 1) {
      const side: 0 | 1 = Math.random() < 0.5 + press * 0.3 ? 0 : 1, goalX = side ? -1 : 1;
      const own = this.mid.map((m, i) => ({ m, i })).filter((x) => x.m.side === side && x.i !== b.who).sort((p, q) => Math.hypot(p.m.x - b.x, p.m.z - b.z) - goalX * (p.m.x - b.x) * 0.2 - Math.hypot(q.m.x - b.x, q.m.z - b.z) + goalX * (q.m.x - b.x) * 0.2);
      b.who = own[Math.floor(Math.random() * 3)]?.i ?? 0; b.fx = b.x; b.fz = b.z; b.t = 0; b.wait = 1.3 + Math.random() * 1.6;
    }
    const w = this.mid[b.who], tx = w.x + w.hx * 0.6, tz = w.z + w.hz * 0.6, d = Math.hypot(tx - b.fx, tz - b.fz);
    if (b.t < 1) { b.t = Math.min(1, b.t + (s * 15) / Math.max(4, d)); b.x = lerp(b.fx, tx, b.t); b.z = lerp(b.fz, tz, b.t); } else { b.x = tx; b.z = tz; }
    const by = 0.135 + (b.t < 1 && d > 18 ? Math.sin(b.t * Math.PI) * d * 0.12 : 0);
    this.ball.position.set(b.x, by, b.z); this.ball.rotation.z -= s * 9;
    for (const [i, m] of this.mid.entries()) {
      const push = b.x * 0.42; let gx = m.bx * 0.72 + push, gz = m.bz * 0.85 + b.z * 0.15 + Math.sin(t / 2600 + i) * 1.6;
      const near = Math.hypot(m.x - b.x, m.z - b.z);
      if (i === b.who) { gx = m.x + (m.side ? -6 : 6); gz = m.z * 0.97; if (b.t < 1) { gx = m.x; gz = m.z; } }
      else if (m.side !== w.side && near < 9) { gx = b.x + (m.side ? 1.3 : -1.3); gz = b.z + Math.sin(i) * 0.9; }
      const dx = gx - m.x, dz = gz - m.z, dist = Math.hypot(dx, dz), want = dist < 0.5 ? 0 : Math.min(i === b.who ? 3.6 : near < 12 ? 5 : 3.4, dist * 0.9);
      m.v += (want - m.v) * Math.min(1, s * 3); if (dist > 0.01) { m.x += (dx / dist) * m.v * s; m.z += (dz / dist) * m.v * s; }
      const lx = m.v > 0.7 ? dx : b.x - m.x, lz = m.v > 0.7 ? dz : b.z - m.z, ll = Math.hypot(lx, lz) || 1;
      m.hx += (lx / ll - m.hx) * Math.min(1, s * 6); m.hz += (lz / ll - m.hz) * Math.min(1, s * 6);
      const man = m.m; man.root.visible = true; man.at(m.x, m.z); man.face(m.hx, m.hz);
      const c: ClipName = m.v > 4.1 ? "run" : m.v > 1.9 ? "jog" : m.v > 0.35 ? "walk" : "stand";
      if (c === "stand") man.clip("stand", 0); else { m.ph += (s * m.v) / this.as.clips[c].speed; man.clip(c, m.ph); }
    }
    b.camx += (b.x - b.camx) * Math.min(1, s * 1.4); this.light(b.camx, 4);
    this.shoot(b.camx * 0.94, 6.2, 37.5, b.camx, 0.8, b.z * 0.4 + 3, 19);
    this.finish(t, 0.06, dim);
  }

  /* ---------- Een kans ---------- */
  private make(s: Scene): Plan {
    const d = { rng: s.seed }, r = Array.from({ length: 16 }, () => rnd(d)), k = s.side ? -1 : 1, q = r[0] < 0.5 ? 1 : -1;
    const K = { solo: V(39 + r[1] * 3, 0, q * (2 + r[2] * 6)), one: V(42.5, 0, q * (1 + r[2] * 4)), long: V(28.5 + r[1] * 3, 0, q * r[2] * 8), freekick: V(31 + r[1] * 2, 0, q * (2 + r[2] * 6)), penalty: V(41.5, 0, 0), cross: V(46 + r[1], 0, q * (0.5 + r[2] * 2)), corner: V(46.5 + r[1], 0, q * r[2] * 2.5) }[s.kind];
    const zs = r[3] < 0.5 ? 1 : -1, o = s.outcome;
    const tz = o === "wide" ? zs * (4.4 + r[4] * 1.4) : o === "post" ? zs * 3.62 : zs * (o === "save" ? 1.2 + r[4] * 1.5 : 1.5 + r[4] * 1.75);
    const ty = o === "over" ? 3.3 + r[5] * 1.4 : o === "post" ? 0.6 + r[5] * 1.5 : s.kind === "penalty" ? 0.25 + r[5] * 1.3 : 0.2 + r[5] * 1.8;
    return { s, k, r, K, target: V(GX, ty, tz), kick: (["kick0", "kick1", "kick2"] as ClipName[])[Math.floor(r[6] * 3)], head: s.kind === "cross" || s.kind === "corner" };
  }
  /** Laat een man lopen langs een rechte lijn en kiest zelf de gang die bij het tempo past. */
  private runner(m: Man, x0: number, z0: number, x1: number, z1: number, p: number, sec: number, dur: number, off = 0) {
    const d = Math.hypot(x1 - x0, z1 - z0), v = d / dur; m.root.visible = true;
    m.at(lerp(x0, x1, cl(p)), lerp(z0, z1, cl(p))); m.face(x1 - x0, z1 - z0);
    if (p >= 1 || p <= 0 || v < 0.4) { m.clip("stand", 0); return; }
    const c: ClipName = v > 4 ? "run" : v > 1.9 ? "jog" : "walk"; m.clip(c, off + (sec * v) / this.as.clips[c].speed);
  }
  /** Aanloop plus trap. De voet raakt de bal op plek K op tijdstip 0. Geeft false als de aanloop nog niet begonnen is. */
  private kicker(m: Man, clip: ClipName, K: T.Vector3, dir: [number, number], sec: number): boolean {
    const c = this.as.clips[clip], t0 = -c.hit / 30; m.root.visible = true; m.face(dir[0], dir[1]); m.at(K.x - dir[0] * 0.12, K.z - dir[1] * 0.12);
    if (sec < t0) { m.clip(clip, 0, false); return false; }
    m.clip(clip, sec - t0, false); return true;
  }

  scene(s: Scene, ms: number) {
    const P = this.plan?.s === s ? this.plan : (this.plan = this.make(s));
    const { build, flight } = timing(s), t = ms / 1000, B = build / 1000, F = flight / 1000, { K, r, k, target } = P, o = s.outcome;
    this.hideAll();
    const A = s.side ? this.away : this.home, D = s.side ? this.home : this.away, gk = s.side ? this.gkHome : this.gkAway;
    const sh = A[Math.floor(r[7] * 9)], rest = A.filter((m) => m !== sh), p = cl(t / B), sec = t - B, fly = cl(sec / F), after = Math.max(0, sec - F);
    const goal = o === "goal", party = goal && after > 1.0;
    const aim: [number, number] = (() => { const dx = target.x - K.x, dz = target.z - K.z, l = Math.hypot(dx, dz); return [dx / l, dz / l]; })();
    const ball = V(K.x, 0.135, K.z);

    // Wat de bal doet na de trap
    const from = V(K.x, P.head ? 2.12 : 0.135, K.z), end = target.clone();
    const block = V(K.x + aim[0] * 3.4, 0.5, K.z + aim[1] * 3.4);
    if (sec >= 0) {
      if (o === "offside") { ball.copy(from).add(V(aim[0] * Math.min(6, sec * 9), P.head ? -Math.min(2, sec * sec * 5) : 0, aim[1] * Math.min(6, sec * 9))); }
      else if (o === "block") { const bt = 0.16; if (sec < bt) ball.lerpVectors(from, block, sec / bt); else { const q = sec - bt; ball.set(block.x - q * 4, Math.max(0.135, 0.5 + q * 5 - 0.5 * G * q * q), block.z + q * 6 * (r[8] < 0.5 ? 1 : -1)); } }
      else if (sec <= F) { ball.lerpVectors(from, end, fly); ball.y += 0.5 * G * 0.55 * sec * (F - sec); if (s.kind === "freekick") ball.z += Math.sin(fly * Math.PI) * 1.1 * (target.z > 0 ? 1 : -1); }
      else {
        const q = after;
        if (goal) { const x = Math.min(1.75, q * 14); ball.set(GX + x, Math.max(0.135, target.y - 0.5 * G * Math.max(0, q - 0.12) ** 2), target.z * (1 - Math.min(0.12, q * 0.3))); }
        else if (o === "save") { if (r[9] < 0.4) ball.set(GX - 0.75, Math.max(0.3, target.y - Math.min(q, 0.5) * target.y * 1.5), target.z); else ball.set(GX - 0.6 - q * 3, Math.max(0.135, target.y + q * 3 - 0.5 * G * q * q), target.z + Math.sign(target.z) * q * 6); }
        else if (o === "post") ball.set(GX - q * 7, Math.max(0.135, target.y + q * 2 - 0.5 * G * q * q), target.z - Math.sign(target.z) * q * 3);
        else ball.set(GX + q * 17 > GX + 6.5 ? GX + 6.5 : GX + q * 17, Math.max(0.135, target.y + (o === "over" ? q * 3 : 0) - 0.5 * G * q * q), target.z * (1 + q * 0.12));
      }
    }

    // De schutter en de bal tot aan het schot
    const w = P.r[10] < 0.5 ? 1 : -1;
    if (party) {
      const q = after - 1.0, v = 5.2, dx = 0.35, dz = k, l = Math.hypot(dx, dz), x = K.x + 1 + (dx / l) * v * q, z = K.z + k * 6 + (dz / l) * v * q;
      sh.root.visible = true; sh.at(x, z); sh.face(dx, dz); sh.clip("run", q * 1.25); sh.armsUp(1, Math.sin(q * 9) * 0.12);
      rest.slice(0, 3).forEach((m, i) => { m.root.visible = true; m.at(x - (dx / l) * (2.4 + i * 1.2) + (i - 1) * 1.3, z - (dz / l) * (2.6 + i * 1.3)); m.face(dx, dz); m.clip("run", q * 1.3 + i * 0.21); if (i !== 1) m.armsUp(0.85, Math.sin(q * 8 + i) * 0.15); });
    } else if (P.head) {
      const c = this.as.clips.jump, peak = 0.86; // seconden tot het hoogste punt van de sprong
      const run0 = B - 1.5, x0 = K.x - 8, z0 = K.z - w * 4; sh.root.visible = true;
      if (t < B - peak + 0.25) { const q = cl((t - run0) / (1.5 - peak + 0.25)); this.runner(sh, x0, z0, K.x - 0.35, K.z, q, t, 1.5 - peak + 0.25); if (t < run0) sh.face(1, 0); }
      else { sh.face(aim[0], aim[1]); sh.at(K.x - 0.25, K.z); sh.clip("jump", Math.min(c.n / 30 - 0.05, sec + peak), false); const nod = Math.exp(-((sec / 0.12) ** 2)); sh.rot("neck", 0.55, 0, 0, nod); sh.rot("spine", 0.35, 0, 0, nod); }
    } else {
      const clip = P.kick, c = this.as.clips[clip], lead = s.kind === "penalty" || s.kind === "freekick" ? c.hit / 30 : 0.42;
      if (sec > -lead) this.kicker(sh, clip, K, aim, sec);
      else if (s.kind === "penalty" || s.kind === "freekick") { this.kicker(sh, clip, K, aim, -99); sh.clip(clip, 0, false); }
      else {
        // Dribbel naar de plek waar de opname begint
        const f = Math.max(0, Math.round(c.hit - lead * 30)), sx = c.r[f * 3] / 4000, sz = c.r[f * 3 + 2] / 4000, ya = Math.atan2(aim[0], aim[1]);
        const ex = K.x + Math.sin(ya) * sz + Math.cos(ya) * sx, ez = K.z + Math.cos(ya) * sz - Math.sin(ya) * sx;
        const len = s.kind === "long" ? 9 : s.kind === "one" ? 17 : 18, dur = B - lead, q = cl(t / dur), bend = s.kind === "solo" ? Math.sin(q * Math.PI * 1.5) * 2.2 * (1 - q) * w : 0;
        const z0 = ez - aim[1] * len - w * 2.5; this.runner(sh, ex - len, z0, ex, ez, q, t, dur); sh.root.position.z += bend;
        const touch = Math.abs(Math.sin(t * 4.4)) * 0.55, lz = (ez - z0) / len;
        ball.set(lerp(sh.root.position.x + 0.55 + touch, K.x, cl((q - 0.86) / 0.14)), 0.135, lerp(sh.root.position.z + lz * 0.7 + 0.1, K.z, cl((q - 0.86) / 0.14)));
      }
    }
    // Voorzet of hoekschop
    if (P.head && t < B) {
      const corner = s.kind === "corner", Wz = w * 27, kt = corner ? B - 1.25 : B - 1.1, KW = corner ? V(GX - 0.2, 0, w * 33.8) : V(45, 0, Wz), m = rest[0];
      const cd = [K.x - KW.x, K.z - KW.z], l = Math.hypot(cd[0], cd[1]), dir: [number, number] = [cd[0] / l, cd[1] / l];
      if (corner || t > kt - 0.4) this.kicker(m, "kick1", KW, dir, t - kt); else this.runner(m, KW.x - 13, Wz + w * 1.5, KW.x - 0.6, Wz, t / (kt - 0.4), t, kt - 0.4);
      if (t < kt) { if (corner) ball.copy(KW).setY(0.135); else ball.set(Math.min(KW.x, m.root.position.x + 0.7 + Math.abs(Math.sin(t * 4.4)) * 0.5), 0.135, lerp(m.root.position.z, Wz, 0.5)); if (t > kt - 0.35) ball.set(KW.x, 0.135, KW.z); }
      else { const T0 = B - kt, u = (t - kt) / T0, a = V(KW.x, 0.135, KW.z), e = from; ball.lerpVectors(a, e, u); ball.y += 0.5 * G * (t - kt) * (T0 - (t - kt)); }
    }

    // Keeper
    if (!party) {
      gk.root.visible = true; const out = s.kind === "one" ? ease(p) * 5.2 : s.kind === "penalty" ? 0.1 : 0.9 + Math.sin(t * 1.3) * 0.15, base = s.kind === "penalty" ? 0 : lerp(0, ball.z * 0.09, 0.9);
      const reads = goal ? (r[11] < 0.3 ? -1 : 0.72) : o === "wide" ? 0.75 : 1, toZ = Math.max(-3.1, Math.min(3.1, (target.z - base) * reads + base)), side = toZ > base ? 1 : -1, start = s.kind === "long" || s.kind === "freekick" ? F - 0.5 : 0.06;
      const u = cl((sec - start) / Math.max(0.3, F - start)), go = sec > start && o !== "block" && o !== "offside" && o !== "over";
      if (go) {
        const reach = Math.max(0.15, Math.abs(toZ - base)), hy = target.y * (reads < 0 ? 0.4 : 1), ang = lerp(0.2, reach > 1 ? 1.42 - Math.min(0.5, hy * 0.2) : 0.5, ease(u)), hand = 1.22;
        const hz = base + side * Math.max(0, reach - Math.sin(ang) * hand) * u, land = sec > F ? Math.min(1, after / 0.38) : 0;
        const y = lerp(lerp(0.8, Math.max(0.35, hy - Math.cos(ang) * hand * 0.75), u), 0.2, ease(land)), fa = lerp(ang, 1.52, land);
        // De keeper kijkt het veld in (naar -x): zijn linkerhand wijst dan naar -z... en zijn rechter naar +z.
        gk.face(-1, 0); gk.at(GX - out, hz + side * after * 0.5 * (after < 0.5 ? 1 : 0.5 / Math.max(after, 0.01))); gk.dive(side > 0 ? 1 : -1, fa, 1, y);
      } else { gk.at(GX - out, base); gk.face(-1, (ball.z - base) * 0.04); gk.ready(t); if (o === "over" && sec > F * 0.5) gk.armsUp(0.5); }
    }

    // Verdedigers en aanvallers eromheen
    if (!party) {
      const lose = (m: Man) => { if (goal && after > 0.35) m.despair(cl((after - 0.35) / 0.4)); };
      let di = 0; const def = () => D[(di++ + Math.floor(r[12] * 10)) % 10], at = () => rest[(di++ * 3 + 2) % rest.length];
      const follow = (m: Man, gap: number, dz: number, x1: number, z1: number, len: number, off: number) => { this.runner(m, x1 - len - gap, z1 + dz, x1 - gap, z1 + dz * 0.6, t / (B + 0.25), t, B + 0.25, off); lose(m); };
      const stand = (m: Man, x: number, z: number) => { m.root.visible = true; m.at(x, z); m.face(ball.x - x, ball.z - z); m.clip("stand", 0); m.rot("thighL", -0.18, 0, 0.1, 0.6); m.rot("thighR", -0.18, 0, -0.1, 0.6); lose(m); };
      if (s.kind === "solo") {
        const m = def(), T1 = 1.75, sx = K.x - 10.5, sz = K.z - aim[1] * 9 - w * 1.2; // glijdt langs de aanvaller heen
        if (t < T1) this.runner(m, sx + 6.5, sz + w * 5.5, sx + 0.9, sz + w * 1.2, t / T1, t, T1); else { const u = cl((t - T1) / 0.22), g = Math.min(2.6, (t - T1) * 4.5); m.root.visible = true; m.at(sx + 0.9 - g * 0.7, sz + w * 1.2 - w * g * 0.75); m.face(-0.7, -w * 0.75); m.clip("run", t); m.slide(u); }
        follow(def(), 2.3, w * 1.7, K.x, K.z, 17, 0.3); stand(def(), K.x + 4.5, K.z - w * 5); follow(at(), -1, -w * 9, K.x, K.z, 15, 0.1);
      }
      if (s.kind === "one") { follow(def(), 2.1, w * 1.2, K.x, K.z, 16.5, 0.2); follow(def(), 4.5, -w * 3, K.x, K.z, 15, 0.5); follow(at(), 4, w * 9, K.x, K.z, 14, 0.7); }
      if (s.kind === "long") { stand(def(), K.x + 6.5, K.z + w * 2.6); stand(def(), K.x + 10, K.z - w * 4); stand(def(), K.x + 13, K.z + w * 7); stand(at(), K.x + 12, K.z - w * 6); follow(def(), 2.6, w * 2, K.x, K.z, 9, 0.2); }
      if (s.kind === "freekick") {
        const gx = GX - K.x, gz = (target.z > 0 ? -1.2 : 1.2) - K.z, l = Math.hypot(gx, gz), nx = gx / l, nz = gz / l;
        for (let i = 0; i < 5; i++) { const m = def(), q = (i - 2) * 0.56; m.root.visible = true; const j = sec > 0.02 && sec < 0.55 ? Math.sin(((sec - 0.02) / 0.53) * Math.PI) * 0.42 : 0; m.at(K.x + nx * 9.15 - nz * q, K.z + nz * 9.15 + nx * q, j); m.face(-nx, -nz); m.wall(); lose(m); }
        stand(at(), K.x + 10, K.z + w * 6); stand(def(), K.x + 10.6, K.z + w * 7.2); stand(at(), K.x + 11, K.z - w * 7); stand(def(), K.x + 12, K.z - w * 6.2);
      }
      if (s.kind === "penalty") { [[33.5, 7.5, 0], [34.5, -8, 1], [35, 9.5, 1], [35.3, -10, 0], [33, 11.5, 0], [34.8, -12, 1]].forEach(([x, z, a]) => { const m = a ? at() : def(); if (sec > 0.1 && !goal) this.runner(m, x, z, x + 6, z * 0.75, (sec - 0.1) / 1.6, t, 1.6); else stand(m, x, z); }); }
      if (P.head) {
        const m = def(), q = cl((t - B + 1.4) / 0.8); if (t < B - 0.5) this.runner(m, K.x - 3, K.z + w * 4, K.x + 0.7, K.z + w * 0.75, q, t, 0.8); else { m.root.visible = true; m.at(K.x + 0.75, K.z + w * 0.8); m.face(-1, w); m.clip("jump", Math.min(1.7, sec + 0.72), false); lose(m); }
        stand(def(), K.x + 1.5, K.z - w * 4); stand(at(), K.x + 0.2, K.z - w * 5.2); stand(def(), K.x - 4, K.z + w * 5.5); stand(at(), K.x - 5, K.z + w * 2.5); if (s.kind === "corner") { stand(def(), GX - 0.6, w * 3.3); stand(at(), K.x - 2, K.z - w * 2.4); }
      }
      if (o === "block") { const m = def(), q = cl((sec + 0.55) / 0.6); m.root.visible = true; m.at(lerp(block.x + 3, block.x + 0.25, q), lerp(block.z + w * 2.2, block.z, q)); m.face(-1, -w * 0.5); m.clip("run", t); m.slide(cl((sec + 0.3) / 0.25)); }
    }
    if (ball.y > 0) this.ball.position.copy(ball); this.ball.rotation.set(t * 9, 0, -t * 14); this.ball.visible = !party;
    this.ground.net(goal && after > 0 ? V(GX + 1.75, target.y, target.z) : null, after);

    // Regie: volgen, en op het goede moment van camera wisselen
    if (party) {
      const x = sh.root.position.x, z = sh.root.position.z; this.light(x, z); this.shoot(x + 2.2, 1.5, z + k * 5.6, x, 1.25, z, 34);
    } else if (s.kind === "penalty" || s.kind === "freekick") {
      const pen = s.kind === "penalty", l = Math.hypot(GX - K.x, K.z), ux = (GX - K.x) / l, uz = -K.z / l, back = pen ? 6.4 : 7.5, side = k * (pen ? 1.5 : 1.9);
      this.light(K.x + 5, K.z * 0.5); this.shoot(K.x - ux * back - uz * side, pen ? 1.55 : 2.1, K.z - uz * back + ux * side, GX, pen ? 1.0 : 1.2, pen ? 0 : -K.z * 0.05, pen ? 27 : 28);
    } else if (P.head && t < B - 1.02) {
      const m = rest[0].root.position, c = s.kind === "corner"; this.light(m.x, m.z);
      if (c) this.shoot(GX + 3.5, 1.7, w * 39.2, GX - 5, 1.1, w * 25, 36); else this.shoot(m.x + 3.2, 1.25, m.z + w * 8, m.x + 1, 1.05, m.z, 34);
    } else if (P.head) { this.light(K.x, 0); this.shoot(37.5, 3.1, k * 12.5, lerp(48.5, 49.6, fly), 1.45, k * -0.6, 27); }
    else if (t < B - 0.62 && s.kind !== "long") {
      const b = sh.root.position; this.light(b.x, b.z); this.shoot(b.x + 2.6, 1.2, b.z + k * 8, b.x + 0.9, 0.95, b.z, 27);
    } else {
      // Over de schouder van de schutter naar het doel
      const ux = aim[0], uz = aim[1], far = s.kind === "long" ? 8.5 : 6.6; this.light(K.x + 5, K.z * 0.5);
      this.shoot(K.x - ux * far - uz * k * 2.4, 2.0, K.z - uz * far + ux * k * 2.4, GX, 1.25, lerp(K.z * 0.15, target.z * 0.35, ease(fly)), s.kind === "long" ? 25 : 30);
    }
    this.finish(ms, goal && fly >= 1 ? 1 : after > 0 && after < 1 ? 0.35 : p > 0.75 ? 0.22 : 0.08);
  }
}

function ballTexture() {
  const c = document.createElement("canvas"); c.width = 128; c.height = 64; const x = c.getContext("2d")!;
  x.fillStyle = "#f6f6f2"; x.fillRect(0, 0, 128, 64); x.fillStyle = "#17181c";
  for (const [u, v, r] of [[0, 32, 7], [26, 20, 7], [26, 46, 7], [52, 32, 7], [78, 20, 7], [78, 46, 7], [104, 32, 7], [128, 32, 7], [64, 2, 14], [0, 62, 12], [128, 62, 12]]) { x.beginPath(); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - 1.57; x.lineTo(u + Math.cos(a) * r, v + Math.sin(a) * r); } x.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
