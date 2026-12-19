// Speelt opgenomen geluid af als dat er is, en maakt het anders ter plekke met WebAudio.
import { anyClip, loadSamples, spokenLines, voiceClip, type Clip } from "./sound/samples";

let ctx: AudioContext | undefined;
let master: GainNode;
let fxBus: GainNode, crowdBus: GainNode, voiceBus: GainNode, duck: GainNode;
/** Waar het zelfgemaakte geluid nu heen gaat. Leeg betekent: effecten. */
let bus: GainNode | undefined;
let crowdGain: GainNode | undefined;
let crowdStop: (() => void)[] = [];
let noise: AudioBuffer;
let chantTimer: ReturnType<typeof setInterval> | undefined;

/* ---------- Instellingen ---------- */
export interface Sound { stem: number; publiek: number; effecten: number; mute: boolean }
const KEY = "aftrap94:geluid";
const unit = (x: unknown, d: number) => (typeof x === "number" && x >= 0 && x <= 1 ? x : d);
export function readSound(): Sound {
  let o: Record<string, unknown> = {};
  try { o = JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {}; } catch { /* standaardgeluid */ }
  // `v` is de ene schuif van vroeger.
  const v = unit(o.v, 0.7);
  return { stem: unit(o.stem, 0.9), publiek: unit(o.publiek, v), effecten: unit(o.effecten, v), mute: !!o.mute };
}
let set: Sound = { stem: 0.9, publiek: 0.7, effecten: 0.7, mute: false };
function apply() {
  if (!ctx) return;
  const t = ctx.currentTime;
  master.gain.setTargetAtTime(set.mute ? 0 : 1, t, 0.05); voiceBus.gain.setTargetAtTime(set.stem, t, 0.05);
  crowdBus.gain.setTargetAtTime(set.publiek, t, 0.05); fxBus.gain.setTargetAtTime(set.effecten, t, 0.05);
}
export function setSound(s: Partial<Sound>, keep = true): Sound {
  set = { ...set, ...s }; apply();
  if (keep) try { localStorage.setItem(KEY, JSON.stringify(set)); } catch { /* niet te bewaren */ }
  return set;
}

const wake = () => { if (ctx && ctx.state !== "running" && document.visibilityState === "visible") void ctx.resume().catch(() => {}); };
/** Browsers staan geluid pas toe na een klik. Roep dit dus aan vanuit een knop. */
export function unlock() {
  if (typeof window === "undefined") return;
  if (!ctx) {
    // Anders zet het stilteknopje van de iPhone ook het spel stil.
    try { const n = navigator as unknown as { audioSession?: { type: string } }; if (n.audioSession) n.audioSession.type = "playback"; } catch { /* oudere browser */ }
    try { ctx = new AudioContext(); } catch { return; }
    set = readSound();
    const gain = (v: number) => { const g = ctx!.createGain(); g.gain.value = v; return g; };
    master = gain(set.mute ? 0 : 1); fxBus = gain(set.effecten); crowdBus = gain(set.publiek); voiceBus = gain(set.stem); duck = gain(1);
    const comp = ctx.createDynamicsCompressor();
    fxBus.connect(master); crowdBus.connect(duck).connect(master); voiceBus.connect(master);
    master.connect(comp).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const d = noise.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = 0.94 * b + 0.06 * w; d[i] = w * 0.35 + b * 2.2; }
    // Na een telefoontje of een vergrendeld scherm zet iOS het geluid stil, tot de volgende aanraking.
    for (const e of ["pointerdown", "touchend", "keydown"]) window.addEventListener(e, wake, { passive: true });
    document.addEventListener("visibilitychange", wake);
  }
  wake();
}

/* ---------- Opgenomen geluid ---------- */
function start(c: Clip, to: AudioNode, gain: number, o: { skip?: number; loop?: boolean } = {}) {
  const s = ctx!.createBufferSource(), g = ctx!.createGain(), skip = Math.max(0, Math.min(o.skip ?? 0, c.sec - 0.05));
  s.buffer = c.buf; g.gain.value = c.gain * gain; s.connect(g).connect(to); s.onended = () => g.disconnect();
  if (o.loop) { s.loop = true; s.start(0, Math.random() * c.sec); } else s.start(0, c.from + skip, c.sec - skip);
  return { s, g, end(fade = 0.08) { const t = ctx!.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, fade / 3); try { s.stop(t + fade); } catch { /* al klaar */ } } };
}
/** Speelt een opname. Is die er niet, dan klinkt het zelfgemaakte geluid. */
function play(group: string, to: "publiek" | "effect", gain: number, synth: () => void) {
  if (!ctx) return;
  const out = to === "publiek" ? crowdBus : fxBus, c = anyClip(group);
  if (c) { start(c, out, gain); return; }
  bus = out; try { synth(); } finally { bus = undefined; }
}

/* ---------- De verslaggever ---------- */
let mouth: ReturnType<typeof start> | undefined, turn = 0, quiet: ReturnType<typeof setTimeout> | undefined;
const duckTo = (v: number, t: number) => duck.gain.setTargetAtTime(v, ctx!.currentTime, t);
export function hush() { turn++; clearTimeout(quiet); if (!ctx) return; mouth?.end(0.06); mouth = undefined; duckTo(1, 0.35); }
/** Er kan maar één zin tegelijk klinken: een nieuwe kapt de oude af. */
export function speak(id: string) {
  hush();
  if (!ctx || set.mute || set.stem === 0) return;
  const mine = turn, asked = ctx.currentTime;
  void voiceClip(ctx, id).then((c) => {
    // Te laat uitgepakt, of er is al iets anders aan de beurt.
    if (!c || mine !== turn || ctx!.currentTime - asked > 1.2) return;
    duckTo(0.5, 0.08); mouth = start(c, voiceBus, 1);
    quiet = setTimeout(() => { mouth = undefined; duckTo(1, 0.35); }, c.sec * 1000);
  });
}
export const booth = { lines: () => (set.mute || set.stem === 0 ? {} : spokenLines()), play: speak, stop: hush, now: () => performance.now(), random: Math.random };

function noiseVoice(freq: number, q: number, peak: number, attack: number, hold: number, release: number, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.setValueAtTime(peak, t + attack + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
  s.connect(f).connect(g).connect(bus ?? fxBus);
  s.start(t, Math.random() * 3); s.stop(t + attack + hold + release + 0.1);
}

/** Een koor van stemmen met een klinker (twee formanten). */
function voices(n: number, lo: number, hi: number, formants: [number, number], peak: number, glide: number, len: number, attack: number) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(peak, t + attack);
  out.gain.setValueAtTime(peak, t + len * 0.45);
  out.gain.exponentialRampToValueAtTime(0.0001, t + len);
  const bus = ctx.createGain(); bus.gain.value = 1 / n;
  for (const [i, f] of formants.entries()) {
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f; bp.Q.value = 3.5;
    const g = ctx.createGain(); g.gain.value = i ? 1.3 : 2.4;
    bus.connect(bp).connect(g).connect(out);
  }
  out.connect(bus ?? fxBus);
  for (let i = 0; i < n; i++) {
    const o = ctx.createOscillator(); o.type = "sawtooth";
    const f = lo + Math.random() * (hi - lo);
    const st = t + Math.random() * 0.18;
    o.frequency.setValueAtTime(f, st);
    o.frequency.exponentialRampToValueAtTime(f * glide, t + len);
    const v = ctx.createOscillator(), vg = ctx.createGain();
    v.frequency.value = 4 + Math.random() * 4; vg.gain.value = f * 0.025;
    v.connect(vg).connect(o.frequency);
    o.connect(bus); o.start(st); v.start(st); o.stop(t + len + 0.1); v.stop(t + len + 0.1);
  }
}

function blow(at: number, len: number) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.22, t + 0.015);
  g.gain.setValueAtTime(0.22, t + len - 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  // Het balletje in het fluitje: snelle trilling in volume en toonhoogte.
  const trem = ctx.createGain(); trem.gain.value = 0.65;
  const lfo = ctx.createOscillator(); lfo.type = "triangle"; lfo.frequency.value = 43;
  const lg = ctx.createGain(); lg.gain.value = 0.35; lfo.connect(lg).connect(trem.gain);
  const bend = ctx.createGain(); bend.gain.value = 55; lfo.connect(bend);
  for (const [f, a] of [[2420, 0.6], [2790, 0.5], [4850, 0.08]]) {
    const o = ctx.createOscillator(); o.frequency.value = f; bend.connect(o.frequency);
    const og = ctx.createGain(); og.gain.value = a; o.connect(og).connect(trem); o.start(t); o.stop(t + len + 0.05);
  }
  trem.connect(g).connect(bus ?? fxBus);
  lfo.start(t); lfo.stop(t + len + 0.05);
  noiseVoice(3000, 1.5, 0.03, 0.01, len - 0.05, 0.05, at);
}

const synth = {
  whistle: () => blow(0, 0.28),
  kickoff: () => blow(0, 0.75),
  halftime: () => { blow(0, 0.35); blow(0.5, 0.9); },
  fulltime: () => { blow(0, 0.3); blow(0.45, 0.3); blow(0.9, 1.3); },
  kick() {
    if (!ctx) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g).connect(bus ?? fxBus); o.start(t); o.stop(t + 0.2);
    noiseVoice(1800, 0.8, 0.12, 0.002, 0.01, 0.04);
  },
  post() {
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const [f, a] of [[640, 0.22], [1015, 0.16], [1730, 0.08]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f; g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.7);
      o.connect(g).connect(bus ?? fxBus); o.start(t); o.stop(t + 0.75);
    }
  },
  net: () => noiseVoice(5200, 0.6, 0.09, 0.02, 0.04, 0.22),
  /** Gejuich. `size` loopt van 0 (handvol uitfans) tot 1 (vol huis). */
  cheer(size: number) {
    const s = 0.25 + size * 0.75;
    noiseVoice(950, 0.55, 0.42 * s, 0.12, 1.5, 2.6);
    noiseVoice(2300, 0.7, 0.16 * s, 0.18, 1.0, 2.2);
    voices(Math.round(8 + size * 14), 190, 460, [780, 1250], 0.34 * s, 1.06, 3.4, 0.14);
  },
  groan(size: number) {
    const s = 0.25 + size * 0.75;
    voices(Math.round(8 + size * 10), 150, 330, [460, 820], 0.34 * s, 0.68, 1.7, 0.1);
    noiseVoice(520, 0.7, 0.2 * s, 0.1, 0.35, 1.0);
  },
  gasp(size: number) { noiseVoice(1300, 0.8, 0.12 * (0.3 + size), 0.5, 0.2, 0.5); },
  boo(size: number) { voices(14, 95, 165, [330, 640], 0.28 * (0.3 + size), 0.9, 2.2, 0.3); },
  /** Een vak dat meezingt: een deuntje van vier maten, met veel stemmen en weinig zuiverheid. */
  sing(size: number) {
    if (!ctx) return;
    const t0 = ctx.currentTime + 0.05, out = ctx.createGain(); out.gain.value = 0.1 + size * 0.16; out.connect(bus ?? fxBus);
    const a = ctx.createBiquadFilter(), b = ctx.createBiquadFilter(), mix = ctx.createGain(); a.type = b.type = "bandpass"; a.frequency.value = 620; b.frequency.value = 1050; a.Q.value = b.Q.value = 2.2; mix.gain.value = 0.16;
    mix.connect(a).connect(out); mix.connect(b).connect(out);
    const tune: [number, number][] = [[0, 0.3], [0, 0.3], [4, 0.45], [2, 0.3], [0, 0.3], [5, 0.3], [4, 0.6]];
    for (let v = 0; v < 9; v++) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "sawtooth"; g.gain.setValueAtTime(0.0001, t0);
      const base = (v % 3 === 2 ? 220 : 147) * 2 ** ((Math.random() - 0.5) / 22); let t = t0 + Math.random() * 0.07;
      for (const [n, l] of tune) { o.frequency.setTargetAtTime(base * 2 ** (n / 12), t, 0.025); g.gain.setTargetAtTime(1, t, 0.03); g.gain.setTargetAtTime(0.05, t + l * 0.8, 0.03); t += l; }
      g.gain.setTargetAtTime(0, t, 0.08); o.connect(g).connect(mix); o.start(t0); o.stop(t + 0.5);
    }
  },
  clap() {
    // klap, klap, klap-klap-klap
    for (const d of [0, 0.42, 0.84, 1.05, 1.26]) noiseVoice(1500, 0.9, 0.09, 0.006, 0.015, 0.1, d);
  },
  click() { noiseVoice(2600, 2, 0.06, 0.002, 0.004, 0.02); },
  cash() { if (!ctx) return; for (const [i, f] of [1320, 1760].entries()) { const t = ctx.currentTime + i * 0.09, o = ctx.createOscillator(), g = ctx.createGain(); o.type = "square"; o.frequency.value = f; g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.2); o.connect(g).connect(bus ?? fxBus); o.start(t); o.stop(t + 0.22); } },
};


const loud = (size: number) => 0.25 + size * 0.75;
export const sfx = {
  ...synth,
  whistle: () => play("fluit_kort", "effect", 0.5, synth.whistle),
  kickoff: () => play("fluit_aftrap", "effect", 0.5, synth.kickoff),
  halftime: () => play("fluit_rust", "effect", 0.5, synth.halftime),
  fulltime: () => play("fluit_einde", "effect", 0.5, synth.fulltime),
  kick: () => play("trap", "effect", 0.7, synth.kick),
  post: () => play("paal", "effect", 0.6, synth.post),
  net: () => play("net", "effect", 0.4, synth.net),
  /** Gejuich. `size` loopt van 0 tot 1 (vol huis). Het uitvak is klein en zit ver weg. */
  cheer: (size: number, away = false) => play(away ? "juich_uit" : "juich_thuis", "publiek", away ? 0.35 + size * 0.3 : 0.8 * loud(size), () => synth.cheer(away ? size * 0.22 : size)),
  groan: (size: number) => play("oooh", "publiek", 0.6 * loud(size), () => synth.groan(size)),
  boo: (size: number) => play("gefluit", "publiek", 0.5 * loud(size), () => synth.boo(size)),
  gasp: (size: number) => { if (!anyClip("publiek_aanzwellend")) play("-", "publiek", 1, () => synth.gasp(size)); },
  sing: (size: number) => { if (!chant("koor_lala", size)) play("-", "publiek", 1, () => synth.sing(size)); },
  clap: () => play("-", "publiek", 1, synth.clap),
};
/** Een spreekkoor. Nooit twee door elkaar, en niet te vaak. Zonder opname blijft het stil. */
let choir: ReturnType<typeof start> | undefined, choirAgain = 0;
export function chant(group: "koor_scheids" | "koor_lala" | "koor_hossen", size: number): boolean {
  const c = ctx && stands && performance.now() > choirAgain ? anyClip(group) : undefined;
  if (!c) return false;
  choir = start(c, crowdBus, 0.5 * loud(size)); choirAgain = performance.now() + c.sec * 1000 + 18000;
  return true;
}
let rising: ReturnType<typeof start> | undefined;
/** Het publiek zwelt aan, met de piek precies op het moment van het schot. */
export function swell(size: number, ms: number) {
  calm(); choir?.end(0.8); choir = undefined; const c = ctx && anyClip("publiek_aanzwellend");
  if (c) rising = start(c, crowdBus, 0.6 * loud(size), { skip: c.sec - ms / 1000 });
}
export function calm() { rising?.end(0.35); rising = undefined; }

/** Haalt de opnames op. Roep dit pas aan als er een wedstrijd begint. */
export const loadSound = () => loadSamples(() => ctx, (g) => { if (g === "publiek_geroezemoes" || g === "regen") bed(); });

let stands: { size: number; rain: boolean; real: Set<string> } | undefined;
const track = (n: GainNode, ...src: AudioScheduledSourceNode[]) => crowdStop.push(() => { n.gain.setTargetAtTime(0, ctx!.currentTime, 0.4); setTimeout(() => { for (const s of src) try { s.stop(); } catch { /* al klaar */ } n.disconnect(); }, 2500); });
function murmur(f: number, q: number, a: number, to: AudioNode, type: BiquadFilterType = "bandpass") {
  const s = ctx!.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = 0.8 + Math.random() * 0.3;
  const b = ctx!.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q;
  const g = ctx!.createGain(); g.gain.value = a;
  const l = ctx!.createOscillator(), lg = ctx!.createGain(); l.frequency.value = 0.07 + Math.random() * 0.1; lg.gain.value = a * 0.3; l.connect(lg).connect(g.gain); l.start();
  s.connect(b).connect(g).connect(to); s.start();
  return [s, l];
}
let fake: Record<string, GainNode | undefined> = {};
/** De ondergrond: geroezemoes en regen. Zodra een opname binnen is, neemt die het over. */
function bed() {
  if (!ctx || !stands || !crowdGain) return;
  for (const [g, on] of [["publiek_geroezemoes", true], ["regen", stands.rain]] as const) {
    if (!on || stands.real.has(g)) continue;
    const c = anyClip(g), n = ctx.createGain(); n.gain.value = 0;
    n.connect(g === "regen" ? crowdBus : crowdGain);
    if (c) {
      stands.real.add(g); const x = start(c, n, 1, { loop: true });
      n.gain.setTargetAtTime(g === "regen" ? 0.3 : 1, ctx.currentTime, 0.6); fake[g]?.gain.setTargetAtTime(0, ctx.currentTime, 0.6); track(n, x.s);
    } else if (!fake[g]) {
      const src = g === "regen" ? murmur(3200, 0.4, 0.1, n, "highpass") : [...murmur(420, 0.5, 1, n), ...murmur(900, 0.8, 0.5, n)];
      n.gain.setTargetAtTime(1, ctx.currentTime, 0.2); fake[g] = n; track(n, ...src);
    } else n.disconnect();
  }
}
/** Het geluid van het stadion, zolang de wedstrijd duurt. */
export function startCrowd(size: number, rain = false) {
  unlock();
  if (!ctx) return;
  stopCrowd();
  crowdGain = ctx.createGain(); crowdGain.gain.value = 0; crowdGain.connect(crowdBus);
  crowdGain.gain.setTargetAtTime(0.1 + size * 0.14, ctx.currentTime, 0.8);
  stands = { size, rain, real: new Set() }; fake = {};
  bed();
  chantTimer = setInterval(() => {
    if (size <= 0.25 || document.visibilityState !== "visible") return;
    const x = Math.random(), extra = x < 0.12 ? "toeter" : x < 0.22 ? "ratels" : "", c = extra && anyClip(extra);
    if (c) start(c, crowdBus, 0.18); else if (x < 0.4) sfx.clap();
  }, 9000);
}
export function crowdLevel(x: number) { if (ctx && crowdGain) crowdGain.gain.setTargetAtTime(x, ctx.currentTime, 0.25); }
export function stopCrowd() {
  if (chantTimer) clearInterval(chantTimer);
  chantTimer = undefined; stands = undefined; calm(); choir?.end(0.5); choir = undefined;
  crowdStop.forEach((f) => f()); crowdStop = [];
  if (ctx && crowdGain) { const g = crowdGain; g.gain.setTargetAtTime(0, ctx.currentTime, 0.4); setTimeout(() => g.disconnect(), 2500); }
  crowdGain = undefined;
}
