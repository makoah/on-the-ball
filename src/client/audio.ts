// Alle geluiden worden ter plekke gemaakt met WebAudio. Er zijn dus geen geluidsbestanden.

let ctx: AudioContext | undefined;
let master: GainNode;
let crowdGain: GainNode | undefined;
let noise: AudioBuffer;
let muted = false;
let volume = 0.7;
let chantTimer: ReturnType<typeof setInterval> | undefined;

/** Browsers staan geluid pas toe na een klik. Roep dit dus aan vanuit een knop. */
export function unlock() {
  if (typeof window === "undefined") return;
  if (!ctx) {
    try { ctx = new AudioContext(); } catch { return; }
    master = ctx.createGain();
    master.gain.value = muted ? 0 : volume;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const d = noise.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = 0.94 * b + 0.06 * w; d[i] = w * 0.35 + b * 2.2; }
  }
  if (ctx.state === "suspended") void ctx.resume();
}
export function setVolume(v: number, mute: boolean) {
  volume = v; muted = mute;
  if (ctx) master.gain.setTargetAtTime(mute ? 0 : v, ctx.currentTime, 0.05);
}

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
  s.connect(f).connect(g).connect(master);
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
  out.connect(master);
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
  trem.connect(g).connect(master);
  lfo.start(t); lfo.stop(t + len + 0.05);
  noiseVoice(3000, 1.5, 0.03, 0.01, len - 0.05, 0.05, at);
}

export const sfx = {
  whistle: () => blow(0, 0.28),
  kickoff: () => blow(0, 0.75),
  halftime: () => { blow(0, 0.35); blow(0.5, 0.9); },
  fulltime: () => { blow(0, 0.3); blow(0.45, 0.3); blow(0.9, 1.3); },
  kick() {
    if (!ctx) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g).connect(master); o.start(t); o.stop(t + 0.2);
    noiseVoice(1800, 0.8, 0.12, 0.002, 0.01, 0.04);
  },
  post() {
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const [f, a] of [[640, 0.22], [1015, 0.16], [1730, 0.08]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f; g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.7);
      o.connect(g).connect(master); o.start(t); o.stop(t + 0.75);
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
    const t0 = ctx.currentTime + 0.05, out = ctx.createGain(); out.gain.value = 0.1 + size * 0.16; out.connect(master);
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
  cash() { if (!ctx) return; for (const [i, f] of [1320, 1760].entries()) { const t = ctx.currentTime + i * 0.09, o = ctx.createOscillator(), g = ctx.createGain(); o.type = "square"; o.frequency.value = f; g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.2); o.connect(g).connect(master); o.start(t); o.stop(t + 0.22); } },
};

/** Het geroezemoes van het stadion, zolang de wedstrijd duurt. */
export function startCrowd(size: number) {
  unlock();
  if (!ctx) return;
  stopCrowd();
  crowdGain = ctx.createGain(); crowdGain.gain.value = 0;
  crowdGain.gain.setTargetAtTime(0.1 + size * 0.14, ctx.currentTime, 0.8);
  for (const [f, q, a] of [[420, 0.5, 1], [900, 0.8, 0.5]]) {
    const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = 0.8 + Math.random() * 0.3;
    const b = ctx.createBiquadFilter(); b.type = "bandpass"; b.frequency.value = f; b.Q.value = q;
    const g = ctx.createGain(); g.gain.value = a;
    const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 0.07 + Math.random() * 0.1; lg.gain.value = a * 0.3; l.connect(lg).connect(g.gain); l.start();
    s.connect(b).connect(g).connect(crowdGain); s.start();
  }
  crowdGain.connect(master);
  chantTimer = setInterval(() => { if (size > 0.25 && Math.random() < 0.35 && document.visibilityState === "visible") sfx.clap(); }, 9000);
}
export function crowdLevel(x: number) { if (ctx && crowdGain) crowdGain.gain.setTargetAtTime(x, ctx.currentTime, 0.25); }
export function stopCrowd() {
  if (chantTimer) clearInterval(chantTimer);
  chantTimer = undefined;
  if (ctx && crowdGain) { const g = crowdGain; g.gain.setTargetAtTime(0, ctx.currentTime, 0.4); setTimeout(() => g.disconnect(), 2500); }
  crowdGain = undefined;
}
