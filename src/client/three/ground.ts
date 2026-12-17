import * as T from "three";
import { rnd } from "../../engine";
import type { Kit, View } from "../scenes";
import { Man, type Assets } from "./man";

export interface Ground { group: T.Group; update(t: number, cheer: number, cam: T.Camera): void; net(hit: T.Vector3 | null, sec: number): void; dispose(): void }

const canvas = (w: number, h: number, f: (x: CanvasRenderingContext2D) => void, srgb = true) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d")!);
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
};
const ADS: [string, string, string][] = [["KWARK KING", "#f3efe2", "#b3241d"], ["Pils van Opa", "#143f8c", "#ffffff"], ["AUTOHANDEL ROEST", "#f2c61f", "#15171c"], ["Krakeling Chips", "#b3241d", "#ffe9a0"], ["TURBO 486", "#10151f", "#58d0ff"], ["Lek & Zn.", "#f3efe2", "#0f5a3a"], ["SNURK MATRASSEN", "#0f5a3a", "#f3efe2"], ["Bakkerij De Krentenbol", "#f3efe2", "#6b3a12"]];

export function buildGround(gl: T.WebGLRenderer, as: Assets, home: Kit, away: Kit, view: View): Ground {
  const group = new T.Group(), junk: { dispose(): void }[] = [], d = { rng: 4711 };
  const keep = <X extends { dispose(): void }>(x: X) => { junk.push(x); return x; };
  const add = (g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0, shadow = false) => { const o = new T.Mesh(keep(g), m); o.position.set(x, y, z); o.receiveShadow = true; o.castShadow = shadow; group.add(o); return o; };
  const std = (c: number | string, r = 0.9, o: T.MeshStandardMaterialParameters = {}) => keep(new T.MeshStandardMaterial({ color: new T.Color(c), roughness: r, ...o }));

  // Gras: sprietjes, kale plekken en maaibanen
  const grass = keep(canvas(1024, 1024, (x) => {
    x.fillStyle = "#5d7a37"; x.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 260; i++) { const r = 30 + rnd(d) * 120, px = rnd(d) * 1024, py = rnd(d) * 1024, g = x.createRadialGradient(px, py, 0, px, py, r); const c = rnd(d) < 0.5 ? "120,140,52" : "44,92,34"; g.addColorStop(0, `rgba(${c},.20)`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
    for (let i = 0; i < 52000; i++) { const v = rnd(d); x.fillStyle = v < 0.4 ? "rgba(44,64,24,.30)" : v < 0.8 ? "rgba(128,152,76,.28)" : "rgba(176,178,96,.28)"; x.fillRect(rnd(d) * 1024, rnd(d) * 1024, 1.5, 3 + rnd(d) * 7); }
  }));
  grass.wrapS = grass.wrapT = T.RepeatWrapping; grass.repeat.set(15, 11);
  const gm = keep(new T.MeshStandardMaterial({ map: grass, roughness: 1 }));
  gm.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;").replace("#include <map_fragment>", `#include <map_fragment>
      float b=smoothstep(-.06,.06,sin(vW.x*3.14159/5.25)); diffuseColor.rgb*=mix(.86,1.09,b);
      float worn=exp(-pow((abs(vW.x)-50.5)/4.,2.)-pow(vW.z/4.5,2.))*.55+exp(-vW.x*vW.x/30.-vW.z*vW.z/30.)*.25; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.24,.10),worn);
      diffuseColor.rgb*=smoothstep(1.,.0,max(0.,(abs(vW.z)-37.)/2.))*.5+.5;`);
  };
  add(new T.PlaneGeometry(160, 120), gm).rotation.x = -Math.PI / 2;

  // Lijnen
  const chalk = keep(new T.MeshStandardMaterial({ color: 0xf2f4ea, roughness: 1, transparent: true, opacity: 0.86, polygonOffset: true, polygonOffsetFactor: -2 })), W = 0.13;
  const ln = (x0: number, z0: number, x1: number, z1: number) => { const o = add(new T.PlaneGeometry(Math.abs(x1 - x0) + W, Math.abs(z1 - z0) + W), chalk, (x0 + x1) / 2, 0.012, (z0 + z1) / 2); o.rotation.x = -Math.PI / 2; };
  for (const z of [-34, 34]) ln(-52.5, z, 52.5, z); for (const x of [-52.5, 0, 52.5]) ln(x, -34, x, 34);
  for (const s of [-1, 1]) { const g = s * 52.5; ln(g, 20.15, g - s * 16.5, 20.15); ln(g, -20.15, g - s * 16.5, -20.15); ln(g - s * 16.5, -20.15, g - s * 16.5, 20.15); ln(g, 9.15, g - s * 5.5, 9.15); ln(g, -9.15, g - s * 5.5, -9.15); ln(g - s * 5.5, -9.15, g - s * 5.5, 9.15); }
  const ring = (x: number, z: number, r: number, a0: number, len: number) => { const o = add(new T.RingGeometry(r - W / 2, r + W / 2, 72, 1, a0, len), chalk, x, 0.013, z); o.rotation.x = -Math.PI / 2; };
  ring(0, 0, 9.15, 0, Math.PI * 2); ring(41.5, 0, 9.15, Math.PI - 0.927, 1.854); ring(-41.5, 0, 9.15, -0.927, 1.854);
  for (const x of [41.5, -41.5, 0]) ring(x, 0, 0.1, 0, 6.3);

  // Doelen met net
  const white = std(0xf6f6f2, 0.4), hit = { value: new T.Vector3(0, -50, 0) }, str = { value: 0 };
  const netM = keep(new T.LineBasicMaterial({ color: 0xe9edf0, transparent: true, opacity: 0.5 }));
  netM.onBeforeCompile = (s) => { s.uniforms.hit = hit; s.uniforms.str = str; s.vertexShader = `uniform vec3 hit; uniform float str;\n${s.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat dd=distance(transformed.yz,hit.yz); if(transformed.x>0.) transformed.x+=str*exp(-dd*dd*.9);"); };
  for (const s of [-1, 1]) {
    const x = s * 52.5; for (const z of [-3.72, 3.72]) add(new T.CylinderGeometry(0.06, 0.06, 2.5, 10), white, x, 1.25, z, true);
    const bar = add(new T.CylinderGeometry(0.06, 0.06, 7.56, 10), white, x, 2.5, 0, true); bar.rotation.x = Math.PI / 2;
    const p: number[] = [], D = 2.0, top = 0.95, c = 0.2, B = (y: number) => x + s * (y > 2.49 ? top : top + (D - top) * (1 - y / 2.5));
    for (let z = -3.7; z <= 3.71; z += c) { for (let y = 0; y < 2.5; y += c) p.push(B(y), y, z, B(Math.min(2.5, y + c)), Math.min(2.5, y + c), z); p.push(x, 2.5, z, x + s * top, 2.5, z); }
    for (let y = 0; y <= 2.5; y += c) for (let z = -3.7; z < 3.69; z += c) p.push(B(y), y, z, B(y), y, z + c);
    for (const z of [-3.7, 3.7]) { for (let y = 0; y < 2.5; y += c) p.push(x, y, z, B(y), y, z); for (let u = 0; u <= 1; u += 0.12) p.push(x + s * u * D, 0, z, x + s * u * top, 2.5, z); }
    for (let u = 0.2; u < 1; u += 0.2) p.push(x + s * u * top, 2.5, -3.7, x + s * u * top, 2.5, 3.7);
    const g = keep(new T.BufferGeometry()); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); const l = new T.LineSegments(g, netM); l.frustumCulled = false; group.add(l);
    for (const z of [-34, 34]) { add(new T.CylinderGeometry(0.02, 0.02, 1.5, 6), white, x, 0.75, z, true); const f = add(new T.PlaneGeometry(0.45, 0.32), std("#d8251c", 0.9, { side: T.DoubleSide }), x + 0.22, 1.32, z); f.rotation.y = 0.5; }
  }

  // Reclameborden
  const adT = ADS.map(([t, bg, fg]) => keep(canvas(512, 72, (x) => { x.fillStyle = bg; x.fillRect(0, 0, 512, 72); x.fillStyle = fg; x.font = `${/[a-z]/.test(t) ? "italic 700" : "900"} 50px Arial, Helvetica, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; const w = x.measureText(t).width; x.save(); x.translate(256, 39); x.scale(Math.min(1.15, 470 / w), 1); x.fillText(t, 0, 0); x.restore(); })));
  const adM = adT.map((m) => keep(new T.MeshStandardMaterial({ map: m, roughness: 0.7 }))), back = std(0x2a2d33);
  const board = (x: number, z: number, ry: number, i: number) => { const g = new T.BoxGeometry(7.4, 1.0, 0.12); const o = add(g, back, x, 0.5, z, true); o.rotation.y = ry; (o as T.Mesh).material = [back, back, back, back, adM[i % adM.length], back]; };
  for (let i = 0; i < 15; i++) { board(-52.5 + i * 7.5, -38.6, 0, i); board(52.5 - i * 7.5, 38.6, Math.PI, i + 3); }
  for (let i = 0; i < 10; i++) { board(59.2, -33.75 + i * 7.5, -Math.PI / 2, i + 1); board(-59.2, 33.75 - i * 7.5, Math.PI / 2, i + 5); }

  // Tribunes
  const concrete = std(view.night ? 0x4a4d55 : 0x77756c), rows = 22, rise = 0.44, deep = 0.82;
  const prof = new T.Shape(); prof.moveTo(0, 0); prof.lineTo(0, 1.1); for (let r = 0; r < rows; r++) { prof.lineTo(r * deep, 1.1 + (r + 1) * rise); prof.lineTo((r + 1) * deep, 1.1 + (r + 1) * rise); } prof.lineTo(rows * deep, 0);
  const sides: { x: number; z: number; ry: number; len: number }[] = [{ x: 0, z: -41.5, ry: 0, len: 118 }, { x: 0, z: 41.5, ry: Math.PI, len: 118 }, { x: 62.5, z: 0, ry: -Math.PI / 2, len: 82 }, { x: -62.5, z: 0, ry: Math.PI / 2, len: 82 }];
  const roofM = std(view.night ? 0x20242e : 0x3b3f47, 0.8, { side: T.DoubleSide }), steel = std(0x9aa0a8, 0.6), wall = std(view.night ? 0x1a1d27 : 0x4c4a46, 1, { side: T.DoubleSide });
  for (const s of sides) {
    const g = new T.Group(); g.position.set(s.x, 0, s.z); g.rotation.y = s.ry; group.add(g);
    const e = keep(new T.ExtrudeGeometry(prof, { depth: s.len, bevelEnabled: false })), m = new T.Mesh(e, concrete); m.rotation.y = Math.PI / 2; m.position.set(-s.len / 2, 0, 0); m.receiveShadow = true; g.add(m);
    const D = rows * deep, H = 1.1 + rows * rise;
    const roof = new T.Mesh(keep(new T.BoxGeometry(s.len, 0.5, 13)), roofM); roof.position.set(0, H + 6.2, -D + 5); roof.rotation.x = 0.07; g.add(roof);
    const w = new T.Mesh(keep(new T.PlaneGeometry(s.len, 8)), wall); w.position.set(0, H + 3, -D - 0.2); g.add(w);
    for (let x = -s.len / 2 + 6; x < s.len / 2; x += 15) { const p = new T.Mesh(keep(new T.CylinderGeometry(0.16, 0.16, 8.5, 8)), steel); p.position.set(x, H + 1.5, -D + 5); g.add(p); }
    const rail = new T.Mesh(keep(new T.BoxGeometry(s.len, 0.07, 0.07)), steel); rail.position.set(0, 2.1, 0.25); g.add(rail);
  }

  // Publiek: acht getekende toeschouwers, rustig en juichend, als plaatje op duizenden plekken
  const cols: [string, string][] = [[home.a, home.b], [home.a, home.b], ["#5a6472", "#3a4350"], [home.b, home.a], ["#8b6f4e", "#5a4632"], ["#2e4a7a", "#23395e"], ["#c9c4b4", "#8e8a7e"], ["#7a2d2a", "#4c1c1a"]];
  const S = 96, atlas = keep(new T.WebGLRenderTarget(S * 8, S * 2, { samples: 4 })), as1 = new T.Scene(), ac = new T.OrthographicCamera(-0.72, 0.72, 2.12, 0.68, 0.1, 10); ac.position.set(0, 0, 4);
  as1.add(new T.HemisphereLight(0xffffff, 0x666666, 2.2)); const al = new T.DirectionalLight(0xffffff, 1.8); al.position.set(-1, 2, 2); as1.add(al);
  const tm = gl.toneMapping; gl.toneMapping = T.NoToneMapping; gl.setRenderTarget(atlas); gl.setClearColor(0x000000, 0); gl.clear(); const ac0 = gl.autoClear; gl.autoClear = false;
  for (let i = 0; i < 8; i++) {
    const m = new Man(as, { a: cols[i][0], b: cols[i][1], num: i + 1, skin: [0, 1, 4, 2, 0, 3, 1, 0][i], ref: i > 1 }); as1.add(m.root);
    for (const c of [0, 1]) { m.clip("stand", 0); m.bones[0].position.y = 0.95; m.face((i % 3) * 0.3 - 0.3, 1); if (c) m.armsUp(1, (i % 3) * 0.2 - 0.2); else if (i % 3 === 0) { m.rot("foreL", -1.3, 0, -0.6); m.rot("foreR", -1.3, 0, 0.6); } atlas.viewport.set(i * S, c * S, S, S); atlas.scissor.set(i * S, c * S, S, S); gl.setRenderTarget(atlas); gl.render(as1, ac); }
    as1.remove(m.root); m.dispose();
  }
  atlas.viewport.set(0, 0, S * 8, S * 2); gl.setRenderTarget(null); gl.autoClear = ac0; gl.toneMapping = tm;
  const spots: number[] = [], info: number[] = [], rot: number[] = [];
  for (const [si, s] of sides.entries()) {
    const c = Math.cos(s.ry), n = Math.sin(s.ry);
    for (let r = 0; r < rows; r++) for (let x = -s.len / 2 + 0.6; x < s.len / 2 - 0.5; x += 0.62) {
      if (Math.abs(((x + 100) % 14) - 7) < 0.5) continue; // trappen
      if (rnd(d) > view.fill * (r > 17 ? 0.86 : 1.02)) continue;
      const lx = x + (rnd(d) - 0.5) * 0.2, lz = -(r + 0.45) * deep, y = 1.1 + (r + 1) * rise;
      spots.push(s.x + lx * c + lz * n, y, s.z - lx * n + lz * c); rot.push(s.ry);
      const awayEnd = si === 3 && x > 20; info.push(awayEnd ? (rnd(d) < 0.6 ? 2 : 6) : Math.floor(rnd(d) ** 1.25 * 8), rnd(d), 0.92 + rnd(d) * 0.16);
    }
  }
  void away;
  const cg = keep(new T.InstancedBufferGeometry()); const pl = new T.PlaneGeometry(1.44, 1.44); cg.index = pl.index; cg.setAttribute("position", pl.getAttribute("position")); cg.setAttribute("uv", pl.getAttribute("uv"));
  cg.setAttribute("aP", new T.InstancedBufferAttribute(new Float32Array(spots), 3)); cg.setAttribute("aI", new T.InstancedBufferAttribute(new Float32Array(info), 3)); cg.setAttribute("aR", new T.InstancedBufferAttribute(new Float32Array(rot), 1)); cg.instanceCount = rot.length;
  const u = { map: { value: atlas.texture }, t: { value: 0 }, cheer: { value: 0 }, lum: { value: view.night ? 0.42 : 0.62 }, fogC: { value: new T.Color(view.night ? 0x0f1630 : 0xc7c9b8) } };
  const cm = keep(new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, vertexShader: `attribute vec3 aP; attribute vec3 aI; attribute float aR; uniform float t,cheer; varying vec2 vU; varying float vS,vF;
    void main(){ float up=step(aI.y,cheer*.95); float f=t*.001*(5.+aI.y*4.)+aI.y*40.; float j=up*abs(sin(f))*.22*cheer + sin(t*.0011+aI.y*30.)*.015;
      vec3 p=position*aI.z; p.y+=.72+j; float c=cos(aR),s=sin(aR); vec3 w=vec3(p.x*c,p.y,-p.x*s)+aP; vec4 mv=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*mv;
      vU=vec2((uv.x+floor(aI.x))/8.,(uv.y+up)/2.); vS=.72+.45*fract(aI.y*7.); vS*=mix(.62,1.,smoothstep(0.,1.,uv.y)); vF=smoothstep(60.,190.,-mv.z)*.8; }`,
    fragmentShader: `uniform sampler2D map; uniform float lum; uniform vec3 fogC; varying vec2 vU; varying float vS,vF; void main(){ vec4 c=texture2D(map,vU); if(c.a<.5) discard; gl_FragColor=vec4(mix(c.rgb*vS*lum,fogC,vF),1.); }` }));
  const people = new T.Mesh(cg, cm); people.frustumCulled = false; group.add(people);

  // Lucht: een late namiddag, of een avond onder de lampen
  const skyT = keep(canvas(1024, 256, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 256); for (const [o, c] of (view.night ? [[0, "#05070f"], [0.6, "#0d1430"], [1, "#232a4a"]] : [[0, "#5f86b8"], [0.5, "#a9bccb"], [0.85, "#e6d3ae"], [1, "#e9c893"]]) as [number, string][]) g.addColorStop(o, c);
    x.fillStyle = g; x.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 150; i++) { const px = rnd(d) * 1024, py = 70 + rnd(d) * 150, r = 14 + rnd(d) * 46, q = x.createRadialGradient(px, py, 0, px, py, r); q.addColorStop(0, view.night ? "rgba(60,66,96,.20)" : "rgba(255,240,214,.26)"); q.addColorStop(1, "rgba(255,240,214,0)"); x.fillStyle = q; x.save(); x.translate(0, py * 0.62); x.scale(1, 0.38); x.fillRect(px - r, py - r, r * 2, r * 2); x.restore(); }
  }));
  const dome = new T.Mesh(keep(new T.CylinderGeometry(180, 180, 110, 48, 1, true)), keep(new T.MeshBasicMaterial({ map: skyT, side: T.BackSide, fog: false }))); dome.position.y = 44; group.add(dome);

  // Lichtmasten
  const lamp = keep(new T.MeshBasicMaterial({ color: view.night ? 0xffffff : 0xb9bfc4 })); if (view.night) lamp.color.multiplyScalar(6);
  for (const x of [-66, 66]) for (const z of [-50, 50]) { add(new T.CylinderGeometry(0.35, 0.6, 34, 8), steel, x, 17, z); const p = add(new T.BoxGeometry(7, 4, 0.4), lamp, x, 35, z); p.lookAt(0, 0, 0); }

  return {
    group,
    update(t, cheer) { u.t.value = t; u.cheer.value += (cheer - u.cheer.value) * 0.2; },
    net(h, sec) { if (!h) { str.value = 0; return; } hit.value.copy(h); str.value = 0.5 * Math.exp(-sec * 2.2) * (0.7 + 0.3 * Math.cos(sec * 16)); },
    dispose() { for (const j of junk) j.dispose(); pl.dispose(); },
  };
}
