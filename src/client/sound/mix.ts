/** Rekenwerk aan geluid, los van de browser zodat het te testen is. */
export interface Range { from: number; to: number }

/** Stilte aan begin en eind: mp3's hebben die altijd, en een trap tegen de bal moet precies op tijd zijn. */
export function trim(ch: Float32Array[], level = 0.008): Range {
  const n = ch[0]?.length ?? 0; let from = 0, to = n;
  const loud = (i: number) => ch.some((c) => Math.abs(c[i]) > level);
  while (from < n && !loud(from)) from++;
  while (to > from && !loud(to - 1)) to--;
  return from < to ? { from, to } : { from: 0, to: n };
}
export const peak = (ch: Float32Array[]) => ch.reduce((m, c) => c.reduce((a, x) => Math.max(a, Math.abs(x)), m), 0);
export function rms(ch: Float32Array[]) { let s = 0, n = 0; for (const c of ch) for (const x of c) { s += x * x; n++; } return Math.sqrt(s / Math.max(1, n)); }

/** Laat het eind overvloeien in het begin. De uitkomst is `fade` samples korter en loopt zonder naad rond. */
export function weave(ch: Float32Array[], fade: number): Float32Array<ArrayBuffer>[] {
  const n = ch[0].length, f = Math.min(Math.floor(fade), Math.floor(n / 3)), len = n - f;
  return ch.map((c) => {
    const out = new Float32Array(len); out.set(c.subarray(0, len));
    for (let i = 0; i < f; i++) { const x = ((i + 0.5) / f) * (Math.PI / 2); out[i] = c[i] * Math.sin(x) + c[len + i] * Math.cos(x); }
    return out;
  });
}
