import { chance, clamp, rnd } from "./rng";
import { clubStrength } from "./squad";
import type { Club, Facility, GameState, Manager, Ops, Slot, SponsorDeal } from "./types";

export function book(c: Club, cat: string, amount: number) {
  c.cash += amount;
  if (c.ops) c.ops.ledger[cat] = (c.ops.ledger[cat] ?? 0) + amount;
}
export const capacity = (o: Ops) => o.stands.reduce((s, t) => s + t.seat + t.stand, 0);

const REF = { seat: 25, stand: 14 };
export interface Crowd { att: number; money: number }
/** Hoeveel mensen komen kijken, en wat levert dat op? */
export function crowd(g: GameState, home: Club, oppStr: number, kind: Slot["kind"]): Crowd {
  const pull = clamp(0.72 + (oppStr - (home.div ? 3.9 : 5.8)) * 0.14, 0.6, 1.4);
  const k = { friendly: 0.35, league: 1, cup: 0.8, euro: 1.25, end: 0 }[kind];
  const want = home.base * (0.5 + home.fans / 105) * pull * k * (0.93 + rnd(g) * 0.14);
  const o = home.ops;
  if (!o) { const att = Math.round(Math.min(home.cap, want)); return { att, money: att * 16 }; }
  const seats = o.stands.reduce((s, t) => s + t.seat, 0), st = o.stands.reduce((s, t) => s + t.stand, 0);
  const comfort = 1 + o.fac.horeca * 0.015;
  const a = Math.min(st, want * 0.55 * comfort * Math.min(1.5, (REF.stand * (home.div ? 0.85 : 1) / Math.max(2, o.priceStand)) ** 1.25));
  const b = Math.min(seats, want * 0.48 * comfort * Math.min(1.5, (REF.seat * (home.div ? 0.85 : 1) / Math.max(4, o.priceSeat)) ** 1.25));
  return { att: Math.round(a + b), money: Math.round(a * o.priceStand + b * o.priceSeat) };
}

export const tvWeekly = (c: Club) => (c.div ? 11000 : 42000);
export const boardsWeekly = (c: Club) => Math.round((c.base * (c.div ? 0.5 : 0.65)) / 100) * 100;
export const upkeep = (o: Ops) => Math.round((capacity(o) * 1.1 + Object.values(o.fac).reduce((s, l) => s + l * 1800, 0)) / 100) * 100;
export const loanMax = (c: Club) => Math.round((c.base * 130) / 50000) * 50000;

export function weeklyMoney(c: Club) {
  const o = c.ops!;
  book(c, "Salarissen", -c.players.reduce((s, p) => s + p.wage, 0));
  book(c, "Televisiegeld", tvWeekly(c));
  if (o.sponsor) book(c, "Shirtsponsor", o.sponsor.weekly);
  if (o.boards) book(c, "Reclameborden", Math.round(boardsWeekly(c) * (o.boards / 100)));
  if (o.fac.fanshop) book(c, "Fanshop", Math.round(c.base * 0.09 * o.fac.fanshop * (c.fans / 60)));
  book(c, "Onderhoud", -upkeep(o));
  if (o.loan) book(c, "Rente", -Math.round(o.loan * 0.0021));
  if (c.cash < 0) book(c, "Rente", Math.round(c.cash * 0.003));
  o.cashHistory.push(Math.round(c.cash));
  if (o.cashHistory.length > 60) o.cashHistory.shift();
}

export const FAC: Record<Facility, { label: string; info: string }> = {
  training: { label: "Trainingscomplex", info: "Spelers worden sneller beter." },
  jeugd: { label: "Jeugdopleiding", info: "Meer en betere talenten aan het einde van het seizoen." },
  medisch: { label: "Medische staf", info: "Blessures genezen sneller." },
  fanshop: { label: "Fanshop", info: "Elke week inkomsten uit sjaaltjes en vlaggen." },
  horeca: { label: "Horeca", info: "Kroketten verkopen. Trekt ook publiek." },
};
export const facCost = (lvl: number) => 150000 * 2 ** lvl;
export const standCost = (seats: number, stand: number) => seats * 520 + stand * 210;

export function buildStand(c: Club, i: number, seat: number, stand: number): string | undefined {
  const o = c.ops!, cost = standCost(seat, stand);
  if (o.builds.some((b) => b.stand === i)) return "Op deze tribune staan de steigers al.";
  if (c.cash < cost) return "Daar heeft de club nu geen geld voor.";
  book(c, "Bouw", -cost);
  o.builds.push({ label: `${o.stands[i].name}: ${seat ? `${seat} zitplaatsen` : `${stand} staanplaatsen`}`, weeks: seat ? 6 : 4, stand: i, addSeat: seat, addStand: stand });
}
export function buildFac(c: Club, f: Facility): string | undefined {
  const o = c.ops!, cost = facCost(o.fac[f]);
  if (o.fac[f] >= 5) return "Beter dan dit bestaat niet.";
  if (o.builds.some((b) => b.fac === f)) return "Daar wordt al aan gebouwd.";
  if (c.cash < cost) return "Daar heeft de club nu geen geld voor.";
  book(c, "Bouw", -cost);
  o.builds.push({ label: `${FAC[f].label} naar niveau ${o.fac[f] + 1}`, weeks: 6, fac: f });
}
export function progressBuilds(c: Club): string[] {
  const o = c.ops!, done: string[] = [];
  for (const b of o.builds) {
    if (--b.weeks > 0) continue;
    if (b.stand !== undefined) { o.stands[b.stand].seat += b.addSeat ?? 0; o.stands[b.stand].stand += b.addStand ?? 0; }
    if (b.fac) o.fac[b.fac]++;
    done.push(b.label);
  }
  o.builds = o.builds.filter((b) => b.weeks > 0);
  c.cap = capacity(o);
  return done;
}

export function setLoan(c: Club, amount: number) {
  const o = c.ops!;
  const next = clamp(amount, 0, loanMax(c));
  const diff = next - o.loan;
  if (diff < 0 && c.cash < -diff) return "Je kunt niet meer aflossen dan er in kas zit.";
  o.loan = next; c.cash += diff;
}

/* ---------- Sponsoronderhandeling ---------- */
export function askSponsor(g: GameState, c: Club, ix: number): string {
  const s = c.ops!.sponsorOffers[ix];
  if (!s || s.gone) return "Die heeft al opgehangen.";
  if (s.max > 1.04 && chance(g, 0.8)) {
    const f = 1.04 + rnd(g) * 0.05;
    s.weekly = Math.round((s.weekly * f) / 100) * 100; s.perWin = Math.round((s.perWin * f) / 100) * 100;
    s.max /= f; s.mood -= 14;
    return s.mood > 45 ? "\"Vooruit, er kan nog iets bij.\"" : "\"U bent een lastige klant. Maar goed.\"";
  }
  s.patience--; s.mood -= 26;
  if (s.patience <= 0 || s.mood <= 0) { s.gone = true; return "\"Weet u wat? Wij gaan schaatsen sponsoren.\" De hoorn gaat op de haak."; }
  return s.mood > 40 ? "\"Nee. Dit is een heel nette aanbieding.\"" : "\"Ik zou nu tekenen als ik u was.\" Hij tikt met zijn pen.";
}
export function signSponsor(c: Club, ix: number) {
  const s = c.ops!.sponsorOffers[ix];
  if (!s || s.gone) return;
  const { name, weekly, perWin, title, years } = s;
  c.ops!.sponsor = { name, weekly, perWin, title, years } satisfies SponsorDeal;
  c.ops!.sponsorOffers = [];
}

export const PR_ACTIONS = [
  { label: "Handtekeningen in het winkelcentrum", cost: 2500, fans: 2, mor: -1, text: "Er stond een rij tot aan de slager. De spelers hebben kramp in hun schrijfhand." },
  { label: "Open dag met springkussen", cost: 15000, fans: 5, mor: 1, text: "De keeper ging als eerste het springkussen op en kwam er als laatste af." },
  { label: "Clublied opnemen met de selectie", cost: 30000, fans: 7, mor: 4, text: "Niemand kan zingen, maar de single staat op 38 in de Tipparade." },
];
export function doPR(g: GameState, m: Manager, ix: number): string {
  const c = g.clubs[m.club], a = PR_ACTIONS[ix], week = g.slots[g.slotIx].week;
  if (c.ops!.prDone === week) return "Eén actie per week is genoeg. De spelers willen ook nog trainen.";
  if (c.cash < a.cost) return "Zelfs voor limonade is er nu geen geld.";
  book(c, "Overig", -a.cost); c.ops!.prDone = week;
  c.fans = clamp(c.fans + a.fans, 0, 100);
  for (const p of c.players) p.mor = clamp(p.mor + a.mor, 0, 100);
  return a.text;
}
export const squadLevel = clubStrength;
