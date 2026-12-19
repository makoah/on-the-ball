import { INJURIES } from "./data";
import { push, randomEvent } from "./events";
import { progressBuilds, weeklyMoney } from "./finance";
import { chance, clamp, gauss, int, weighted } from "./rng";
import { clubStrength } from "./squad";
import { aiBids, DEADLINE, deadlineDate, refreshMarket } from "./transfers";
import type { Club, GameState, Manager, TrainKind } from "./types";

const HEAVY: Partial<Record<TrainKind, number>> = { conditie: 1.3, techniek: 1, corners: 0.6, vrijetrap: 0.6, strafschop: 0.4, buitenspel: 0.7, gymnastiek: 0.3, teamgeest: 0, herstel: -0.8, vrij: -0.6 };
export const load = (t: TrainKind[]) => t.reduce((s, k) => s + (HEAVY[k] ?? 0), 0);
export const loadWord = (l: number) => (l > 7.5 ? "Slopend" : l > 5.5 ? "Zwaar" : l > 2.5 ? "Goed in balans" : "Vakantiekamp");

const ageGrow = (age: number) => (age <= 20 ? 2.2 : age <= 23 ? 1.5 : age <= 27 ? 0.9 : age <= 30 ? 0.35 : 0.05);

function trainHuman(g: GameState, m: Manager, c: Club) {
  const o = c.ops!, t = o.training;
  const n = (k: TrainKind) => t.filter((x) => x === k).length;
  for (const k of ["corner", "freekick", "penalty", "offside", "gym"] as const) o.set[k] *= 0.95;
  const up = (k: keyof typeof o.set, x: number) => { o.set[k] = clamp(o.set[k] + x * (1 - o.set[k] / 110), 0, 100); };
  up("corner", n("corners") * 9); up("freekick", n("vrijetrap") * 9); up("penalty", n("strafschop") * 9); up("offside", n("buitenspel") * 10); up("gym", n("gymnastiek") * 11);
  const l = load(t);
  for (const p of c.players) {
    if (p.inj) { p.con = clamp(p.con - 2, 30, 100); continue; }
    p.con = clamp(p.con + 13 + n("conditie") * 3.2 + n("herstel") * 4.5 + n("vrij") * 2.2 - Math.max(0, l - 5) * 3.2, 5, 100);
    p.skill = clamp(p.skill + n("techniek") * 0.0062 * ageGrow(p.age) * (1 + o.fac.training * 0.17) * (p.char === "werker" ? 1.25 : 1) * (p.skill > 8.5 ? 0.5 : 1), 1, 10);
    p.form = clamp(p.form + n("techniek") * 0.1, 1, 20);
    p.mor = clamp(p.mor + n("teamgeest") * 2.6 + n("vrij") * 0.5 - Math.max(0, l - 6.5) * 1.8, 0, 100);
    if (chance(g, 0.002 * Math.max(0.5, l) * (1.5 - o.set.gym / 100))) {
      const [name, a, b] = weighted(g, INJURIES, (x) => 20 / x[1]);
      p.inj = int(g, a, b); p.injName = name;
      push(g, m, { from: "Verzorger", title: `${p.name} geblesseerd`, text: `Op de training: ${name}. Dat kost ons ${p.inj} ${p.inj === 1 ? "week" : "weken"}.` });
    }
  }
}

export function processWeek(g: GameState, week: number) {
  for (const c of g.clubs) {
    const human = !!c.ops;
    const avg = clubStrength(c);
    for (const p of c.players) {
      if (p.inj > 0 && --p.inj === 0) { p.con = Math.min(p.con, 60); p.injName = undefined; }
      if (human && p.inj > 1 && chance(g, c.ops!.fac.medisch * 0.07)) p.inj--;
      p.form = clamp(p.form + (10.5 - p.form) * 0.07 + gauss(g) * 0.9, 1, 20);
      p.mor = clamp(p.mor + (58 - p.mor) * 0.1, 0, 100);
      if (!human) {
        p.con = clamp(p.con + (p.inj ? -1 : 28), 30, 94);
        p.skill = clamp(p.skill + 0.012 * ageGrow(p.age) * (p.skill < avg + 1 ? 1 : 0.3), 1, 10);
      }
    }
  }
  for (const m of g.managers) {
    const c = g.clubs[m.club];
    trainHuman(g, m, c);
    weeklyMoney(c);
    for (const d of progressBuilds(c)) push(g, m, { from: "Aannemer", title: "Werk klaar", text: `${d} is af. De koffiekopjes staan er nog.` });
    aiBids(g, m);
    if (week > 1) randomEvent(g, m);
    if (week === 1 || (week === 4 && !c.ops!.sponsor)) if (!c.ops!.sponsor) push(g, m, { from: "Penningmeester", title: "Geen shirtsponsor!", text: "We spelen in een leeg shirt. Dat staat netjes, maar het levert niets op. Bel de sponsors!" });
    if (c.cash < 0) {
      m.board = clamp(m.board - 1.2, 0, 100);
      if (week % 4 === 0) push(g, m, { from: "Penningmeester", title: "Rood staan", text: "De bank belt elke ochtend. Verkoop iemand, neem een lening of wees een poosje heel zuinig." });
    }
    for (const p of c.players) if (p.contract === 1 && week === 25) push(g, m, { from: "Secretariaat", title: `Contract ${p.name}`, text: `Het contract van ${p.name} loopt dit seizoen af. Zonder nieuw contract vertrekt hij gratis.` });
    if (week === DEADLINE - 6 || week === DEADLINE - 1) push(g, m, { from: "Secretariaat", title: week === DEADLINE - 1 ? "Laatste week van de transfermarkt!" : "De transfermarkt gaat bijna dicht", text: `Na ${deadlineDate(g).toLocaleDateString("nl-NL", { day: "numeric", month: "long", timeZone: "UTC" })} kunnen we tot de zomer niemand meer kopen of verkopen. Is de selectie breed genoeg voor het einde van het seizoen?` });
    if (m.board < 25 && week % 3 === 0) push(g, m, { from: "Voorzitter", title: "We moeten praten", text: "Het bestuur heeft het volste vertrouwen in je. Je weet wat dat in het voetbal betekent." });
    if (m.board <= 4) sack(g, m);
  }
  refreshMarket(g);
}

export function sack(g: GameState, m: Manager) {
  const c = g.clubs[m.club];
  const opts = g.clubs.filter((x) => x.id !== c.id && !x.ops && clubStrength(x) < clubStrength(c) + 0.3).sort((a, b) => clubStrength(b) - clubStrength(a));
  const pool = opts.length >= 3 ? opts : g.clubs.filter((x) => x.id !== c.id && !x.ops).sort((a, b) => clubStrength(a) - clubStrength(b));
  const ix = Math.min(pool.length - 1, int(g, 2, 6));
  m.jobless = [...new Set([pool[ix], pool[Math.min(pool.length - 1, ix + 3)], pool[Math.min(pool.length - 1, ix + 6)]].map((x) => x.id))];
  m.rep = clamp(m.rep - 10, 5, 100);
  g.news.unshift({ week: g.slots[g.slotIx].week, title: `${c.name} ontslaat ${m.name}`, text: "De voorzitter sprak van \"een moeilijk besluit\" en was daarna opvallend vrolijk." });
}
