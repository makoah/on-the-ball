import { clamp, pick, rnd } from "./rng";
import type { Character, Match, Side } from "./types";

export type Talk = "kalm" | "donder" | "vertrouwen" | "humor" | "premie" | "zwijg" | "tactiek";

export const TALKS: { id: Talk; label: string; quote: string }[] = [
  { id: "vertrouwen", label: "Vertrouwen geven", quote: "\"Mannen, jullie zijn goed genoeg. Nu nog even zelf geloven.\"" },
  { id: "kalm", label: "Rustig blijven", quote: "\"Niks aan de hand. Gewoon de bal rond en geen gekke dingen.\"" },
  { id: "donder", label: "Donderpreek", quote: "\"MIJN OMA LOOPT HARDER! EN DIE HEEFT EEN NIEUWE HEUP!\"" },
  { id: "humor", label: "Grapje maken", quote: "\"De tegenstander is doodsbang. Dat hoorde ik van de masseur.\"" },
  { id: "tactiek", label: "Bord erbij", quote: "\"Kijk, jij bent dit kruisje. Nee, het andere kruisje.\"" },
  { id: "premie", label: "Winstpremie beloven", quote: "\"Bij winst krijgt iedereen iets extra's. Niet tegen de penningmeester zeggen.\"" },
  { id: "zwijg", label: "Veelbetekenend zwijgen", quote: "\"...\"" },
];

// Basisreactie per karakter. De situatie schuift daar nog overheen.
const REACT: Record<Talk, Record<Character, number>> = {
  kalm: { leider: 2, heethoofd: 1, gevoelig: 4, werker: 2, diva: 0, grapjas: 1, koel: 4 },
  donder: { leider: 2, heethoofd: 6, gevoelig: -8, werker: 3, diva: -6, grapjas: -1, koel: 0 },
  vertrouwen: { leider: 3, heethoofd: 2, gevoelig: 7, werker: 2, diva: 6, grapjas: 3, koel: 2 },
  humor: { leider: 0, heethoofd: 1, gevoelig: 4, werker: 0, diva: 1, grapjas: 8, koel: 1 },
  premie: { leider: 2, heethoofd: 4, gevoelig: 2, werker: 2, diva: 10, grapjas: 4, koel: 3 },
  zwijg: { leider: 2, heethoofd: -2, gevoelig: -4, werker: 1, diva: -2, grapjas: -1, koel: 3 },
  tactiek: { leider: 4, heethoofd: -1, gevoelig: 1, werker: 5, diva: -3, grapjas: -2, koel: 4 },
};
const GOOD = ["{p} knikt fanatiek.", "{p} slaat met zijn vuist in zijn hand.", "{p} staat al bij de deur te trappelen.", "{p} geeft je een knipoog.", "{p} roept: \"KOM OP MANNEN!\""];
const BAD = ["{p} staart naar zijn schoenen.", "{p} mompelt iets over een andere club.", "{p} rolt met zijn ogen.", "{p} heeft opeens heel veel aandacht voor zijn scheenbeschermers."];
const MEH = ["{p} eet onverstoorbaar zijn sinaasappel op.", "{p} heeft niet geluisterd.", "{p} vraagt hoe laat de bus vertrekt."];

export const PREMIE = 40000;

/** Houdt een toespraak. Geeft de reacties in de kleedkamer terug. */
export function talk(m: Match, i: 0 | 1, kind: Talk): { lines: string[]; mood: number } {
  const s: Side = i ? m.away : m.home;
  const diff = m.score[i] - m.score[i ? 0 : 1];
  const half = m.phase === "ht";
  let ctx = 0;
  if (kind === "donder") ctx = half ? (diff < 0 ? 4 : diff > 0 ? -5 : 1) : -3;
  if (kind === "kalm") ctx = half && diff >= 0 ? 2 : half ? -2 : 1;
  if (kind === "vertrouwen") ctx = half && diff < -1 ? 1 : 0;
  if (kind === "humor") ctx = half && diff < 0 ? -5 : 1;
  if (kind === "zwijg") ctx = half && diff < -1 ? 5 : -1;
  if (kind === "tactiek") ctx = half ? 1 : 2;
  let sum = 0;
  const res = s.xi.map((p) => {
    const e = REACT[kind][p.char] + ctx + (rnd(m) - 0.5) * 5;
    p.mor = clamp(p.mor + e * 1.6, 0, 100);
    sum += e;
    return { p, e };
  });
  const mood = sum / Math.max(1, s.xi.length);
  s.boost = clamp(1 + mood * 0.009, 0.93, 1.07);
  if (kind === "premie") s.bonus = PREMIE;
  res.sort((a, b) => b.e - a.e);
  const say = (pool: string[], n: string) => pick(m, pool).replace("{p}", n);
  const tone = (e: number) => (e > 2 ? GOOD : e < -1 ? BAD : MEH);
  const out = [res[0], res[Math.floor(res.length / 2)], res[res.length - 1]].filter(Boolean).map((r) => say(tone(r.e), r.p.name));
  return { lines: out, mood };
}
