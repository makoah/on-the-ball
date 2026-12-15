import { CLUBS, FOREIGN, SPONSORS } from "./data";
import { clamp, int, pick, rnd, shuffle, type Dice } from "./rng";
import { autoLineup, clubStrength, makePlayer, SQUAD } from "./squad";
import { refreshMarket } from "./transfers";
import type { Club, Cup, Fixture, GameState, Manager, Ops, Slot, SponsorOffer, Tie } from "./types";

export const fanbase = (str: number) => Math.round((700 * Math.exp(0.5 * str)) / 100) * 100;

/** Speelkalender. Week 1 begint op zaterdag 16 juli. */
export function makeSlots(): Slot[] {
  const s: Slot[] = [
    { week: 3, day: "za", kind: "friendly", round: 0 },
    { week: 4, day: "za", kind: "friendly", round: 1 },
  ];
  for (let r = 0; r < 34; r++) s.push({ week: r < 17 ? 5 + r : 8 + r, day: "za", kind: "league", round: r });
  [7, 10, 16, 26, 32].forEach((week, round) => s.push({ week, day: "wo", kind: "cup", round }));
  s.push({ week: 42, day: "za", kind: "cup", round: 5 });
  [[8, 11], [13, 15], [27, 29], [33, 35]].forEach((w, round) => w.forEach((week, i) => s.push({ week, day: "wo", kind: "euro", round, leg: (i + 1) as 1 | 2 })));
  s.push({ week: 43, day: "wo", kind: "euro", round: 4 });
  s.push({ week: 44, day: "za", kind: "end", round: 0 });
  return s.sort((a, b) => a.week - b.week || (a.day === "wo" ? 0 : 1) - (b.day === "wo" ? 0 : 1));
}

export function slotDate(season: number, slot: { week: number; day: "wo" | "za" }): Date {
  // Zaterdag 16 juli 1994, en elk volgend seizoen precies 52 weken later.
  return new Date(Date.UTC(1994, 6, 16) + ((season - 1994) * 52 + slot.week - 1) * 7 * 864e5 - (slot.day === "wo" ? 3 * 864e5 : 0));
}

export function makeFixtures(d: Dice, ids: number[]): Fixture[][] {
  const t = shuffle(d, ids), n = t.length, first: Fixture[][] = [];
  for (let r = 0; r < n - 1; r++) {
    const round: Fixture[] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = i === 0 ? t[n - 1] : t[(r + i) % (n - 1)];
      const b = i === 0 ? t[r % (n - 1)] : t[(r + n - 1 - i) % (n - 1)];
      const flip = i === 0 ? r % 2 === 0 : i % 2 === 0;
      round.push(flip ? { h: a, a: b } : { h: b, a });
    }
    first.push(round);
  }
  return [...first, ...first.map((r) => r.map((f) => ({ h: f.a, a: f.h })))];
}

const pair = (ids: number[]): Tie[] => ids.reduce<Tie[]>((t, id, i) => (i % 2 ? t : [...t, { a: id, b: ids[i + 1] }]), []);
export const CUP_ROUNDS = ["Voorronde", "Eerste ronde", "Achtste finales", "Kwartfinales", "Halve finales", "Finale"];
export const EURO_ROUNDS = ["Eerste ronde", "Achtste finales", "Kwartfinales", "Halve finales", "Finale"];

export function newCup(g: GameState): Cup {
  const low = g.clubs.filter((c) => c.div === 1).sort((a, b) => clubStrength(a) - clubStrength(b)).slice(0, 8).map((c) => c.id);
  return { key: "cup", name: "Bekertoernooi", round: 0, ties: pair(shuffle(g, low)), byes: g.clubs.filter((c) => !low.includes(c.id)).map((c) => c.id), log: [] };
}
export function newEuro(g: GameState, dutch: number[]): Cup {
  const all = shuffle(g, g.foreign.map((f) => f.id));
  // Nederlandse clubs loten niet tegen elkaar in de eerste ronde.
  const ties: Tie[] = dutch.map((id, i) => (rnd(g) < 0.5 ? { a: id, b: all[i] } : { a: all[i], b: id }));
  return { key: "euro", name: "Europa Bokaal", round: 0, ties: shuffle(g, [...ties, ...pair(all.slice(dutch.length))]), byes: [], log: [] };
}
export function drawNext(g: GameState, c: Cup) {
  const names = c.key === "cup" ? CUP_ROUNDS : EURO_ROUNDS;
  const through = [...c.ties.map((t) => t.winner!), ...c.byes];
  c.log.push({ name: names[c.round], ties: c.ties });
  c.byes = []; c.round++;
  if (through.length === 1) { c.winner = through[0]; c.ties = []; }
  else c.ties = pair(shuffle(g, through));
}

export function makeFriendlies(g: GameState) {
  g.friendly = {};
  for (const m of g.managers) {
    const c = g.clubs[m.club];
    g.friendly[c.id] = shuffle(g, g.clubs.filter((x) => x.id !== c.id && x.div !== c.div)).slice(0, 2).map((x) => x.id);
  }
}

export function sponsorOffers(g: GameState, c: Club, rep: number): SponsorOffer[] {
  const level = (c.base * (0.6 + c.fans / 125)) * (c.div === 0 ? 1.8 : 1.5) * (0.85 + rep / 330);
  return shuffle(g, SPONSORS).slice(0, 3).map((name, i) => {
    const f = 0.85 + rnd(g) * 0.3;
    const weekly = Math.round((level * f * [1, 0.75, 0.55][i]) / 100) * 100;
    return {
      name, weekly, perWin: Math.round((level * f * [0.3, 1.1, 1.6][i]) / 100) * 100, title: Math.round((level * [8, 12, 30][i]) / 5000) * 5000,
      years: int(g, 1, 3), patience: int(g, 2, 4), max: 1.08 + rnd(g) * 0.25, mood: 70,
    };
  });
}

export function makeOps(g: GameState, c: Club, rep: number): Ops {
  const seat = Math.round((c.cap * 0.45) / 100) * 100, stand = c.cap - seat;
  const part = (n: number, f: number) => Math.round((n * f) / 100) * 100;
  const rows: [string, number][] = [["Hoofdtribune", 0.3], ["Noordzijde", 0.2], ["Oosttribune", 0.3], ["Zuidzijde", 0.2]];
  const stands = rows.map(([name, f], i) => ({ name, seat: part(seat, i % 2 ? 0.08 : 0.42), stand: part(stand, i % 2 ? 0.36 : 0.14), f }));
  const lvl = c.str > 7 ? 3 : c.str > 5.4 ? 2 : c.str > 4.3 ? 1 : 0;
  return {
    training: ["conditie", "techniek", "corners", "techniek", "vrijetrap", "gymnastiek", "conditie", "strafschop", "herstel", "vrij"],
    set: { corner: 25, freekick: 25, penalty: 25, offside: 25, gym: 25 },
    priceStand: c.div ? 12 : 15, priceSeat: c.div ? 20 : 27.5,
    stands: stands.map(({ name, seat: s, stand: t }) => ({ name, seat: s, stand: t })),
    fac: { training: lvl, jeugd: lvl, medisch: Math.max(0, lvl - 1), fanshop: lvl, horeca: lvl },
    builds: [], sponsorOffers: sponsorOffers(g, c, rep), boards: 0, loan: 0, ledger: {}, cashHistory: [c.cash], goal: 0, campDone: false, prDone: -1,
  };
}

export function rankGoal(g: GameState, c: Club): number {
  const rank = g.clubs.filter((x) => x.div === c.div).sort((a, b) => clubStrength(b) - clubStrength(a)).findIndex((x) => x.id === c.id) + 1;
  return clamp(rank + 2, rank <= 2 ? 1 : 3, 16);
}
export const goalText = (goal: number, div: 0 | 1) =>
  goal <= 1 ? (div ? "Kampioen worden en promoveren" : "Kampioen worden") : goal <= 3 && div ? "Meedoen om promotie (bij de eerste 3)"
    : goal <= 4 ? "Europees voetbal halen (bij de eerste 4)" : goal <= 9 ? `Het linkerrijtje (plaats ${goal} of hoger)` : `Rustig in de middenmoot (plaats ${goal} of hoger)`;

export interface NewGame { seed: number; manager: string; club: number; winPoints: 2 | 3; names?: Record<number, string> }

/** Maakt een club klaar voor een menselijke manager. */
export function takeOver(g: GameState, m: Manager, clubId: number) {
  const c = g.clubs[clubId];
  m.club = clubId; m.board = 55; m.jobless = undefined;
  c.ops = makeOps(g, c, m.rep);
  c.ops.goal = rankGoal(g, c);
  autoLineup(c);
  const p = pick(g, c.players);
  m.inbox.unshift({
    id: g.nextId++, from: "Voorzitter", title: `Welkom bij ${c.name}`,
    text: `Fijn dat je er bent. De koffie is slecht, maar de ambities zijn groot. Doel voor dit seizoen: ${goalText(c.ops.goal, c.div).toLowerCase()}. Regel eerst een shirtsponsor, kies je training en kijk naar de opstelling. O ja, en let een beetje op ${p.name}.`,
  });
}

export function createGame(o: NewGame): GameState {
  const g = {
    v: 1, rng: o.seed | 0, nextId: 1, season: 1994, slotIx: 0, slots: makeSlots(), winPoints: o.winPoints, clubs: [], foreign: [],
    fixtures: [[], []], friendly: {}, managers: [], market: [], news: [], teamOfWeek: [],
  } as unknown as GameState;
  g.clubs = CLUBS.map(([name, short, ground, str, c1, c2], id) => {
    const base = fanbase(str);
    const c: Club = {
      id, name: o.names?.[id]?.trim() || name, short, ground, div: id < 18 ? 0 : 1, str, colors: [c1, c2], base, cap: Math.round((base * 1.05) / 100) * 100,
      fans: 55, cash: Math.round((base * 62) / 10000) * 10000, players: [], xi: [], bench: [],
      tactics: { formation: pick(g, ["4-4-2", "4-3-3", "4-3-3", "3-5-2", "5-3-2"]), style: int(g, -1, 1), aggr: int(g, 1, 3), trap: rnd(g) < 0.2, counter: rnd(g) < 0.3 },
    };
    c.players = SQUAD.map((pos, i) => makePlayer(g, pos, str + (i % 7 === 0 ? 0.4 : 0)));
    autoLineup(c);
    return c;
  });
  g.foreign = FOREIGN.map(([name, short, land, str, c1, c2], i) => ({ id: 1000 + i, name, short, land, str, colors: [c1, c2] }));
  g.fixtures = [makeFixtures(g, g.clubs.filter((c) => !c.div).map((c) => c.id)), makeFixtures(g, g.clubs.filter((c) => c.div).map((c) => c.id))];
  g.cup = newCup(g);
  g.euro = newEuro(g, [0, 1, 2, 3]);
  const m: Manager = { id: "m1", name: o.manager.trim() || "De Trainer", club: o.club, rep: 30 + Math.round(CLUBS[o.club][3] * 4), board: 55, inbox: [], history: [], trophies: [], won: 0, drawn: 0, lost: 0 };
  g.managers = [m];
  g.clubs[o.club].tactics = { formation: "4-4-2", style: 0, aggr: 2, trap: false, counter: false };
  takeOver(g, m, o.club);
  makeFriendlies(g);
  refreshMarket(g);
  return g;
}
