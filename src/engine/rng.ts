/** Alles met een `rng`-getal kan dobbelen. Zo is elk spel exact na te spelen. */
export interface Dice { rng: number }

export function rnd(d: Dice): number {
  d.rng = (d.rng + 0x6d2b79f5) | 0;
  let t = d.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const int = (d: Dice, a: number, b: number) => a + Math.floor(rnd(d) * (b - a + 1));
export const chance = (d: Dice, p: number) => rnd(d) < p;
export const pick = <T>(d: Dice, xs: readonly T[]): T => xs[Math.floor(rnd(d) * xs.length)];
/** Ongeveer normaal verdeeld, gemiddelde 0 en spreiding 1. */
export const gauss = (d: Dice) => (rnd(d) + rnd(d) + rnd(d) + rnd(d) - 2) * 1.73;
export function shuffle<T>(d: Dice, xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd(d) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function weighted<T>(d: Dice, xs: readonly T[], w: (x: T) => number): T {
  let total = 0;
  for (const x of xs) total += w(x);
  let r = rnd(d) * total;
  for (const x of xs) { r -= w(x); if (r <= 0) return x; }
  return xs[xs.length - 1];
}
export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
