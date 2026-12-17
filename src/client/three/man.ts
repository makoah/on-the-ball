import * as T from "three";

// Het lichaam is het CC0-model van MakeHuman, de bewegingen komen uit de CMU Motion Capture Database.
interface Part { name: string; n: number; t: number; pos: number; nor: number; col: number; ji: number; jw: number; ix: number }
interface Body { bones: { n: string; p: number; j: [number, number, number] }[]; parts: Part[] }
interface Clip { n: number; q: number; r: number; speed: number; hit: number }
export type ClipName = "run" | "jog" | "walk" | "kick0" | "kick1" | "kick2" | "jump" | "stand";

export interface Assets { body: Body; geo: Record<string, T.BufferGeometry>; clips: Record<ClipName, { n: number; speed: number; hit: number; q: Int16Array; r: Int16Array }>; bi: Record<string, number> }

let pending: Promise<Assets> | undefined;
export function loadAssets(base: string): Promise<Assets> {
  const get = async (f: string) => { const r = await fetch(`${base}${f}`); if (!r.ok) throw new Error(f); return r; };
  pending ??= (async () => {
    const [body, bb, cj, cb] = await Promise.all([get("body.json").then((r) => r.json() as Promise<Body>), get("body.bin").then((r) => r.arrayBuffer()), get("clips.json").then((r) => r.json() as Promise<Record<ClipName, Clip>>), get("clips.bin").then((r) => r.arrayBuffer())]);
    const geo: Assets["geo"] = {};
    for (const p of body.parts) {
      const g = new T.BufferGeometry(), raw = new Int16Array(bb, p.pos, p.n * 3), pos = new Float32Array(p.n * 3);
      for (let i = 0; i < raw.length; i++) pos[i] = raw[i] / 10000;
      const nor = new Int8Array(bb, p.nor, p.n * 3);
      g.setAttribute("position", new T.BufferAttribute(pos, 3));
      g.setAttribute("normal", new T.BufferAttribute(nor, 3, true));
      g.setAttribute("color", new T.BufferAttribute(new Uint8Array(bb, p.col, p.n * 3), 3, true));
      g.setAttribute("skinIndex", new T.BufferAttribute(new Uint8Array(bb, p.ji, p.n * 4), 4));
      g.setAttribute("skinWeight", new T.BufferAttribute(new Uint8Array(bb, p.jw, p.n * 4), 4, true));
      g.setIndex(new T.BufferAttribute(new Uint16Array(bb, p.ix, p.t * 3), 1));
      if (p.name === "shirt") {
        // Platte projectie: links op het plaatje de voorkant, rechts de rug.
        const uv = new Float32Array(p.n * 2);
        for (let i = 0; i < p.n; i++) { const x = Math.max(-0.49, Math.min(0.49, pos[i * 3] / 0.72)), back = nor[i * 3 + 2] < 0; uv[i * 2] = back ? 0.75 - x / 2 : 0.25 + x / 2; uv[i * 2 + 1] = (pos[i * 3 + 1] - 0.9) / 0.68; }
        g.setAttribute("uv", new T.BufferAttribute(uv, 2));
      }
      geo[p.name] = g;
    }
    const clips = {} as Assets["clips"], nb = body.bones.length;
    for (const [k, c] of Object.entries(cj) as [ClipName, Clip][]) clips[k] = { n: c.n, speed: c.speed, hit: c.hit, q: new Int16Array(cb, c.q, c.n * nb * 4), r: new Int16Array(cb, c.r, c.n * 3) };
    return { body, geo, clips, bi: Object.fromEntries(body.bones.map((b, i) => [b.n, i])) };
  })().catch((e) => { pending = undefined; throw e; });
  return pending;
}

const SKIN = [0xe0ac86, 0xd39b73, 0xc98f68, 0x8d5a3a, 0x5d3a26];
const HAIR = [0x2a1a10, 0x5b3a1e, 0xc19a55, 0x0f0c0a, 0x7a4320];
const mats = new Map<string, T.Material>();
const mat = (k: string, f: () => T.Material) => { let m = mats.get(k); if (!m) mats.set(k, (m = f())); return m; };
const lin = (c: string | number) => new T.Color(c);

export function shirtTexture(a: string, b: string, num: number, keeper: boolean): T.Texture {
  const c = document.createElement("canvas"); c.width = 256; c.height = 128;
  const x = c.getContext("2d")!;
  x.fillStyle = a; x.fillRect(0, 0, 256, 128);
  // Baan over de borst en mouwboorden in de tweede kleur
  if (!keeper) { x.fillStyle = b; for (const o of [0, 128]) { x.fillRect(o + 55, 0, 18, 128); } x.globalAlpha = 0.9; for (const o of [0, 128]) { x.fillRect(o, 0, 14, 128); x.fillRect(o + 114, 0, 14, 128); } x.globalAlpha = 1; }
  else { x.fillStyle = b; x.globalAlpha = 0.55; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(i * 32 - 10, 0); x.lineTo(i * 32 + 6, 0); x.lineTo(i * 32 - 12, 128); x.lineTo(i * 32 - 28, 128); x.fill(); } x.globalAlpha = 1; }
  const l = new T.Color(keeper ? a : b).getHSL({ h: 0, s: 0, l: 0 }).l;
  x.fillStyle = l > 0.5 ? "#15171c" : "#ffffff"; x.strokeStyle = l > 0.5 ? "#ffffff" : "#15171c"; x.lineWidth = 3;
  x.font = "bold 46px Arial, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
  x.save(); x.translate(192, 62); x.scale(0.82, 1); x.strokeText(String(num), 0, 0); x.fillText(String(num), 0, 0); x.restore();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export interface Look { a: string; b: string; num: number; skin: number; keeper?: boolean; ref?: boolean }
const Q = new T.Quaternion(), Q2 = new T.Quaternion(), E = new T.Euler();

export class Man {
  readonly root = new T.Group();
  readonly bones: T.Bone[];
  private tilt = new T.Group();
  private shirt?: T.Texture;
  constructor(readonly as: Assets, look: Look) {
    this.bones = as.body.bones.map((b) => { const o = new T.Bone(); o.name = b.n; return o; });
    as.body.bones.forEach((b, i) => {
      const j = b.j, p = b.p < 0 ? [0, 0, 0] : as.body.bones[b.p].j;
      this.bones[i].position.set(j[0] - p[0], j[1] - p[1], j[2] - p[2]);
      if (b.p >= 0) this.bones[b.p].add(this.bones[i]);
    });
    this.tilt.add(this.bones[0]); this.root.add(this.tilt);
    const inv = as.body.bones.map((b) => new T.Matrix4().makeTranslation(-b.j[0], -b.j[1], -b.j[2]));
    const skel = new T.Skeleton(this.bones, inv);
    const s = look.skin % 5, h = [0, 2, 0, 1, 1][(look.num + s) % 5], dark = s > 2;
    const std = (col: string | number, rough = 0.85, extra: T.MeshStandardMaterialParameters = {}) => new T.MeshStandardMaterial({ color: lin(col), roughness: rough, side: T.DoubleSide, ...extra });
    this.shirt = shirtTexture(look.a, look.b, look.num, !!look.keeper || !!look.ref);
    const shorts = look.keeper ? "#1b1d22" : look.ref ? "#141414" : look.b === look.a ? "#ffffff" : look.b;
    const list: [string, T.Material][] = [
      ["skin", mat(`s${s}`, () => std(SKIN[s], 0.6, { vertexColors: true }))],
      ["eyes", mat("e", () => std(0xffffff, 0.3, { vertexColors: true }))],
      ["shirt", new T.MeshStandardMaterial({ map: this.shirt, roughness: 0.8, side: T.DoubleSide })],
      ["shorts", mat(`b${shorts}`, () => std(shorts))],
      ["socks", mat(`k${look.a}`, () => std(look.a))],
      ["boots", mat("bo", () => std(0x121212, 0.45))],
      [`hair${dark ? (h === 2 ? 1 : h) : h}`, mat(`h${dark ? 3 : look.num % 5}`, () => std(HAIR[dark ? 3 : look.num % 5], 0.9))],
    ];
    for (const [g, m] of list) {
      const mesh = new T.SkinnedMesh(as.geo[g], m);
      mesh.bind(skel, new T.Matrix4()); mesh.frustumCulled = false; mesh.castShadow = g !== "eyes"; mesh.receiveShadow = true;
      this.root.add(mesh);
    }
    const size = 0.97 + ((look.num * 7) % 10) / 130; this.root.scale.setScalar(size);
  }
  /** Draait naar een richting in het vlak. */
  face(dx: number, dz: number) { this.root.rotation.y = Math.atan2(dx, dz); }
  at(x: number, z: number, y = 0) { this.root.position.set(x, y, z); }

  /** Zet een opname op een tijdstip. Geeft de plek van de heup binnen de opname terug. */
  clip(name: ClipName, sec: number, loop = true): [number, number, number] {
    const c = this.as.clips[name], nb = this.bones.length, f0 = sec * 30;
    const f = loop ? ((f0 % c.n) + c.n) % c.n : Math.max(0, Math.min(c.n - 1, f0)), i = Math.floor(f), j = loop ? (i + 1) % c.n : Math.min(c.n - 1, i + 1), w = f - i;
    for (let b = 0; b < nb; b++) { const a = (i * nb + b) * 4, d = (j * nb + b) * 4; Q.fromArray(c.q as unknown as number[], a).normalize(); Q2.fromArray(c.q as unknown as number[], d).normalize(); this.bones[b].quaternion.copy(Q.slerp(Q2, w)); }
    const r = [0, 1, 2].map((k) => lerp(c.r[i * 3 + k], c.r[j * 3 + k], w) / 4000) as [number, number, number];
    this.tilt.rotation.set(0, 0, 0); this.tilt.position.set(0, 0, 0);
    if (loop) this.bones[0].position.set(0, r[1], r[2]); else this.bones[0].position.set(r[0], r[1], r[2]);
    return r;
  }
  rot(bone: string, x: number, y: number, z: number, w = 1) { const b = this.bones[this.as.bi[bone]]; E.set(x, y, z); Q.setFromEuler(E); b.quaternion.slerp(Q, w); }
  private hips(y: number, z = 0) { this.bones[0].position.set(0, y, z); }

  armsUp(w = 1, wave = 0) { this.rot("armL", 0, 0, 1.95 + wave, w); this.rot("armR", 0, 0, -1.95 + wave, w); this.rot("foreL", 0.1, 0, 0.25, w); this.rot("foreR", 0.1, 0, -0.25, w); }
  despair(w = 1) { this.rot("armL", -0.4, 0.2, 1.7, w); this.rot("armR", -0.4, -0.2, -1.7, w); this.rot("foreL", -0.5, 0.4, 1.9, w); this.rot("foreR", -0.5, -0.4, -1.9, w); this.rot("head", 0.35, 0, 0, w); this.rot("spine", 0.12, 0, 0, w); }
  ready(t: number) {
    this.clip("stand", 0); const s = Math.sin(t * 5) * 0.03;
    this.hips(0.78 + s); this.rot("hips", 0.42, 0, 0); this.rot("spine", 0.12, 0, 0); this.rot("neck", -0.25, 0, 0); this.rot("head", -0.2, 0, 0);
    for (const [S, k] of [["L", 1], ["R", -1]] as const) { this.rot(`thigh${S}`, -1.15, 0, 0.16 * k); this.rot(`shin${S}`, 1.2, 0, 0); this.rot(`foot${S}`, -0.45, 0, 0); this.rot(`arm${S}`, -0.35, 0, 0.15 * k); this.rot(`fore${S}`, -0.55, 0, 0.1 * k); }
  }
  /** Zweeft zijwaarts. dir 1 is naar de eigen linkerhand; hoek 0 is rechtop, 1.5 is languit. */
  dive(dir: 1 | -1, angle: number, stretch: number, y: number) {
    this.clip("stand", 0); this.hips(0); this.tilt.position.set(0, y, 0); this.tilt.rotation.set(0, 0, -dir * angle);
    const near = dir > 0 ? "L" : "R", far = dir > 0 ? "R" : "L", k = dir;
    this.rot("spine", 0, 0, -0.12 * k); this.rot("head", -0.15, 0.2 * k, 0);
    this.rot(`arm${near}`, -0.25, 0, (0.5 + 1.75 * stretch) * k); this.rot(`fore${near}`, -0.15 - 0.5 * (1 - stretch), 0, 0.2 * k);
    this.rot(`arm${far}`, -0.35, 0, -(0.5 + 1.85 * stretch) * k); this.rot(`fore${far}`, -0.2 - 0.5 * (1 - stretch), 0, -0.25 * k);
    this.rot(`thigh${near}`, -0.9 * stretch, 0, 0.1 * k); this.rot(`shin${near}`, 1.25 * stretch, 0, 0);
    this.rot(`thigh${far}`, 0.12, 0, -0.22 * k * stretch); this.rot(`shin${far}`, 0.35, 0, 0); this.rot(`foot${far}`, 0.6, 0, 0);
  }
  slide(w: number) {
    // w: 0 rent nog, 1 ligt in de sliding
    this.hips(lerp(0.92, 0.2, w)); this.rot("hips", -1.0, 0, 0.1, w); this.rot("spine", 0.35, 0, 0, w); this.rot("neck", 0.35, 0, 0, w);
    this.rot("thighR", -0.55, 0, 0, w); this.rot("shinR", 0.08, 0, 0, w); this.rot("footR", -0.1, 0, 0, w);
    this.rot("thighL", -0.95, 0.5, 0.5, w); this.rot("shinL", 1.9, 0, 0, w);
    this.rot("armL", 1.0, 0, 0.6, w); this.rot("armR", 0.6, 0, -1.2, w); this.rot("foreL", -0.3, 0, 0, w);
  }
  wall() { this.clip("stand", 0); this.rot("armL", -0.35, 0, -0.72); this.rot("armR", -0.35, 0, 0.72); this.rot("foreL", -0.35, 0, -0.5); this.rot("foreR", -0.35, 0, 0.5); }
  dispose() { this.shirt?.dispose(); this.root.traverse((o) => { if (o instanceof T.SkinnedMesh) { const m = o.material as T.MeshStandardMaterial; if (m.map) m.dispose(); o.skeleton.dispose(); } }); }
}
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
