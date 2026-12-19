import { FIRST, FORMATIONS, LAST } from "./data";
import { value } from "./match";
import { chance, clamp, gauss, int, pick, weighted, type Dice } from "./rng";
import type { Character, Club, Player, Pos, Tactics } from "./types";

export const wageOf = (skill: number) => Math.round((55 * skill ** 2.75) / 50) * 50;
export function worth(p: Player): number {
  const age = p.age <= 23 ? 1.25 : p.age <= 28 ? 1 : p.age <= 30 ? 0.75 : p.age <= 32 ? 0.45 : 0.2;
  const raw = 900 * p.skill ** 4.22 * age * (0.75 + p.form / 40) * (0.55 + 0.15 * Math.min(3, p.contract));
  return Math.max(5000, Math.round(raw / 5000) * 5000);
}
export const avgRating = (p: Player) => (p.apps ? p.ratingSum / p.apps : 0);
export const fit = (p: Player) => p.inj <= 0 && p.sus <= 0;

export function makePlayer(d: Dice & { nextId: number }, pos: Pos, mean: number, age = int(d, 18, 33)): Player {
  const skill = clamp(mean + gauss(d) * 0.75 - (age < 21 ? 0.8 : 0), 1, 10);
  return {
    id: d.nextId++, name: `${pick(d, FIRST)} ${pick(d, LAST)}`, age, pos, skill,
    form: clamp(10 + gauss(d) * 2.5, 3, 18), con: int(d, 68, 85), mor: int(d, 50, 75),
    char: weighted(d, ["leider", "heethoofd", "gevoelig", "werker", "diva", "grapjas", "koel"] as Character[], (c) => ({ leider: 2, heethoofd: 3, gevoelig: 3, werker: 4, diva: 2, grapjas: 2, koel: 2 })[c]),
    wage: Math.round((wageOf(skill) * (0.9 + int(d, 0, 20) / 100)) / 50) * 50,
    contract: int(d, 1, 4), inj: 0, sus: 0, yel: 0, apps: 0, goals: 0, assists: 0, ratingSum: 0,
  };
}

export const SQUAD: Pos[] = ["K", "K", "V", "V", "V", "V", "V", "V", "M", "M", "M", "M", "M", "M", "M", "A", "A", "A", "A", "A"];

export function slotsOf(formation: string): Pos[] {
  const [v, m, a] = formation.split("-").map(Number);
  return ["K", ...Array<Pos>(v).fill("V"), ...Array<Pos>(m).fill("M"), ...Array<Pos>(a).fill("A")];
}

/** Kiest de sterkste elf en de bank. Geblesseerd en geschorst telt niet mee. */
export function autoLineup(c: Club, pool: Player[] = c.players) {
  const free = pool.filter(fit);
  const slots = slotsOf(c.tactics.formation);
  const xi: number[] = slots.map(() => 0);
  const take = (slot: Pos, strict: boolean) => {
    const best = free.filter((p) => (strict ? p.pos === slot : slot === "K" || p.pos !== "K")).sort((a, b) => value(b, slot) - value(a, slot))[0] ?? (strict ? undefined : free[0]);
    if (best) free.splice(free.indexOf(best), 1);
    return best?.id ?? 0;
  };
  slots.forEach((s, i) => { xi[i] = take(s, true); });
  slots.forEach((s, i) => { if (!xi[i]) xi[i] = take(s, false); });
  c.xi = xi;
  c.bench = pickBench(free);
  fixTakers(c);
}

/** Voor elke linie de beste vervanger, en daarna de beste die overblijft. */
export function pickBench(free: Player[], max = 5): number[] {
  const left = [...free].sort((a, b) => value(b) - value(a)), out: Player[] = [];
  for (const pos of ["K", "V", "M", "A"] as Pos[]) { const p = left.find((x) => x.pos === pos); if (p) out.push(p); }
  for (const p of left) if (out.length < max && p.pos !== "K" && !out.includes(p)) out.push(p);
  return out.slice(0, max).map((p) => p.id);
}

/** De assistent: kijkt eerst wie er goed is, en kiest daar de opstelling bij. */
export function bestLineup(c: Club) {
  const was = c.tactics.formation;
  const score = (f: string) => {
    const t: Club = { ...c, tactics: { ...c.tactics, formation: f } };
    autoLineup(t);
    const slots = slotsOf(f);
    // Bij bijna gelijke stand blijft de oude opstelling staan.
    return t.xi.reduce((s, id, i) => { const p = c.players.find((x) => x.id === id); return s + (p ? value(p, slots[i]) : 0); }, 0) * (f === was ? 1.005 : 1);
  };
  c.tactics.formation = FORMATIONS.map((f) => ({ f, s: score(f) })).sort((a, b) => b.s - a.s)[0].f;
  autoLineup(c);
}

/** Na een andere opstelling: wie op zijn eigen plek past blijft staan, en voor een open plek komt een speler die daar hoort. */
export function reflow(c: Club) {
  const slots = slotsOf(c.tactics.formation), xi = slots.map(() => 0);
  const ok = c.players.filter(fit), chosen = ok.filter((p) => c.xi.includes(p.id)), bench = ok.filter((p) => c.bench.includes(p.id) && !chosen.includes(p)), rest = ok.filter((p) => !chosen.includes(p) && !bench.includes(p));
  const used = new Set<number>();
  const put = (pool: Player[], own: boolean) => slots.forEach((s, i) => {
    if (xi[i]) return;
    const p = pool.filter((x) => !used.has(x.id) && (own ? x.pos === s : s === "K" || x.pos !== "K")).sort((a, b) => value(b, s) - value(a, s))[0];
    if (p) { xi[i] = p.id; used.add(p.id); }
  });
  put(chosen, true); put(bench, true); put(rest, true); put(chosen, false); put(bench, false); put(rest, false); put(ok, false);
  c.xi = xi;
  const free = [...chosen, ...bench].filter((p) => !used.has(p.id));
  c.bench = free.length > 5 ? pickBench(free) : free.map((p) => p.id);
  fixTakers(c);
}

/** Past de elf bij een andere bekende opstelling, dan volgt de opstelling de spelers. Geeft de nieuwe opstelling terug. */
export function followPlayers(c: Club): string | undefined {
  const xi = c.xi.map((id) => c.players.find((p) => p.id === id));
  if (!xi.every((p) => p && fit(p))) return undefined;
  const n = (q: Pos) => xi.filter((p) => p!.pos === q).length, f = `${n("V")}-${n("M")}-${n("A")}`;
  if (n("K") !== 1 || !FORMATIONS.includes(f) || f === c.tactics.formation) return undefined;
  c.tactics.formation = f; reflow(c);
  return f;
}

export function fixTakers(c: Club) {
  const t: Tactics = c.tactics;
  const on = c.players.filter((p) => c.xi.includes(p.id));
  const by = (f: (p: Player) => number) => [...on].filter((p) => p.pos !== "K").sort((a, b) => f(b) - f(a))[0]?.id;
  if (!on.some((p) => p.id === t.penalty)) t.penalty = by((p) => p.skill + (p.char === "koel" ? 1.5 : 0));
  if (!on.some((p) => p.id === t.freekick)) t.freekick = by((p) => p.skill + (p.pos === "M" ? 0.5 : 0));
  if (!on.some((p) => p.id === t.captain)) t.captain = by((p) => p.age / 10 + p.skill + (p.char === "leider" ? 3 : 0));
}

/** Waarom deze elf niet mag spelen, of undefined als alles klopt. */
export function lineupProblem(c: Club): string | undefined {
  const map = new Map(c.players.map((p) => [p.id, p]));
  if (new Set(c.xi).size < 11 || c.xi.some((id) => !map.has(id))) return "Je hebt geen elf spelers opgesteld.";
  const bad = c.xi.map((id) => map.get(id)!).find((p) => !fit(p));
  if (bad) return `${bad.name} is ${bad.inj ? "geblesseerd" : "geschorst"} en kan niet spelen.`;
  return undefined;
}

export const clubStrength = (c: Club) => {
  const best = [...c.players].sort((a, b) => b.skill - a.skill).slice(0, 14);
  return best.reduce((s, p) => s + p.skill, 0) / Math.max(1, best.length);
};

export function aiTactics(d: Dice, c: Club) {
  if (chance(d, 0.1)) c.tactics.formation = pick(d, ["4-4-2", "4-3-3", "4-3-3", "3-5-2", "5-3-2", "4-5-1"]);
  if (chance(d, 0.15)) c.tactics.style = clamp(c.tactics.style + int(d, -1, 1), -1, 1);
}
