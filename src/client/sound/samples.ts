import { peak, rms, trim, weave } from "./mix";

interface Item { bestand: string; groep: string; soort: "stem" | "effect"; lus?: boolean; seconden: number; hash: string }
export interface Clip { buf: AudioBuffer; from: number; sec: number; gain: number }

const BASE = process.env.NEXT_PUBLIC_AUDIO ?? "/audio/";
let items: Record<string, Item> = {};
let begun: Promise<void> | undefined;
const raw = new Map<string, ArrayBuffer>(), fx = new Map<string, Clip>(), voice = new Map<string, Clip>();
const groups: Record<string, string[]> = {};
let spoken: Record<string, { id: string; sec: number }[]> = {};

async function decode(ctx: AudioContext, id: string): Promise<Clip | undefined> {
  const data = raw.get(id), it = items[id];
  if (!data) return undefined;
  // decodeAudioData maakt de bron leeg, dus geef een kopie.
  let buf = await ctx.decodeAudioData(data.slice(0));
  const ch = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i)), r = trim(ch);
  if (it.lus) {
    const w = weave(ch.map((c) => c.subarray(r.from, r.to)), buf.sampleRate * 1.5), rate = buf.sampleRate;
    buf = ctx.createBuffer(w.length, w[0].length, rate); w.forEach((c, i) => buf.copyToChannel(c, i));
    return { buf, from: 0, sec: buf.duration, gain: Math.min(4, 0.2 / Math.max(0.01, rms(w))) };
  }
  return { buf, from: r.from / buf.sampleRate, sec: (r.to - r.from) / buf.sampleRate, gain: Math.min(3, 0.9 / Math.max(0.05, peak(ch))) };
}

/** Haalt het geluid op, pas bij de eerste wedstrijd. Wat ontbreekt, slaat hij over. */
export function loadSamples(ctx: () => AudioContext | undefined, onFx: (group: string) => void): Promise<void> {
  return (begun ??= (async () => {
    const r = await fetch(`${BASE}manifest.json`);
    if (!r.ok) return;
    items = (await r.json()).bestanden ?? {};
    const get = async (id: string) => {
      const it = items[id];
      try {
        const f = await fetch(`${BASE}${it.bestand}?v=${it.hash.slice(0, 8)}`);
        if (!f.ok) return;
        raw.set(id, await f.arrayBuffer());
        if (it.soort === "stem") { (spoken[it.groep] ??= []).push({ id, sec: it.seconden }); return; }
        const c = ctx(), clip = c && (await decode(c, id));
        if (clip) { fx.set(id, clip); raw.delete(id); (groups[it.groep] ??= []).push(id); onFx(it.groep); }
      } catch { /* dit geluid ontbreekt: het spel gebruikt zijn eigen geluid */ }
    };
    const ids = Object.keys(items).sort((a, b) => Number(items[a].soort === "stem") - Number(items[b].soort === "stem"));
    await Promise.all(Array.from({ length: 5 }, async () => { for (let id = ids.shift(); id; id = ids.shift()) await get(id); }));
  })().catch(() => { begun = undefined; }));
}
export const spokenLines = () => spoken;
export function anyClip(group: string): Clip | undefined { const g = groups[group]; return g?.length ? fx.get(g[Math.floor(Math.random() * g.length)]) : undefined; }
/** Uitgepakte zinnen kosten veel geheugen, zeker op een telefoon. Bewaar er hooguit twaalf. */
export async function voiceClip(ctx: AudioContext, id: string): Promise<Clip | undefined> {
  let c = voice.get(id);
  if (!c) { c = await decode(ctx, id).catch(() => undefined); if (!c) return undefined; }
  voice.delete(id); voice.set(id, c);
  if (voice.size > 12) voice.delete(voice.keys().next().value!);
  return c;
}
