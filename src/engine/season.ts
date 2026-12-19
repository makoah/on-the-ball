import { CUP_ROUNDS, EURO_ROUNDS, makeFixtures, makeFriendlies, makeSlots, newCup, newEuro, rankGoal, sponsorOffers, takeOver } from "./create";
import { push } from "./events";
import { book } from "./finance";
import { chance, clamp, gauss, int, pick, shuffle } from "./rng";
import { autoLineup, clubStrength, makePlayer, SQUAD, wageOf } from "./squad";
import { scorers, table, teamName } from "./table";
import { refill, refreshMarket } from "./transfers";
import type { Cup, GameState, Player, Pos } from "./types";

const PRIZE0 = [2500000, 1800000, 1400000, 1100000, 900000, 800000, 700000, 600000, 500000, 450000, 400000, 350000, 300000, 280000, 260000, 240000, 200000, 200000];

function reached(c: Cup, id: number): string {
  if (c.winner === id) return "Gewonnen";
  const names = c.key === "cup" ? CUP_ROUNDS : EURO_ROUNDS;
  let r = "-";
  c.log.forEach((l, i) => { if (l.ties.some((t) => t.a === id || t.b === id)) r = names[i]; });
  return r;
}

/** Sluit het seizoen af. Daarna wacht het spel op `newSeason`. */
export function endSeason(g: GameState) {
  const t0 = table(g, 0), t1 = table(g, 1);
  const top = scorers(g, 0, 1)[0];
  const m = g.managers[0];
  const label = `${g.season}/${String(g.season + 1).slice(2)}`;
  let prizeMine = 0;
  for (const [div, t] of [[0, t0], [1, t1]] as const) t.forEach((r, i) => {
    const prize = div ? Math.round(PRIZE0[i] * 0.22) : PRIZE0[i];
    const c = g.clubs[r.id];
    book(c, "Premies", prize);
    if (r.id === m.club) prizeMine = prize;
  });
  for (const mg of g.managers) {
    const c = g.clubs[mg.club], t = c.div ? t1 : t0, pos = t.findIndex((r) => r.id === c.id) + 1;
    mg.history.push({ season: g.season, club: c.name, div: c.div, pos, cup: reached(g.cup, c.id), euro: reached(g.euro, c.id) });
    const goal = c.ops!.goal;
    mg.board = clamp(mg.board + (goal - pos) * 2.5, 12, 100);
    mg.rep = clamp(mg.rep + (goal - pos) * 1.1 + (pos === 1 ? (c.div ? 6 : 14) : 0), 5, 100);
    if (pos === 1) {
      mg.trophies.push(`${c.div ? "Kampioen Eerste Divisie" : "Landskampioen"} ${label}`);
      if (c.ops!.sponsor) book(c, "Shirtsponsor", c.ops!.sponsor.title);
    }
  }
  const mine = g.clubs[m.club];
  const better = g.clubs.filter((c) => c.id !== m.club && !c.ops && clubStrength(c) > clubStrength(mine) + 0.25 && clubStrength(c) < 2.4 + m.rep * 0.07);
  const champ = t0[0].id === m.club;
  g.summary = {
    season: g.season, champion: g.clubs[t0[0].id].name, champion1: g.clubs[t1[0].id].name,
    cup: g.cup.winner === undefined ? "-" : teamName(g, g.cup.winner), euro: g.euro.winner === undefined ? "-" : teamName(g, g.euro.winner),
    relegated: t0.slice(-2).map((r) => g.clubs[r.id].name), promoted: t1.slice(0, 2).map((r) => g.clubs[r.id].name),
    topscorer: top ? `${top.p.name} (${top.club.name}), ${top.p.goals} doelpunten` : "-", left: [], youth: [],
    jobOffers: shuffle(g, better).slice(0, m.rep > 45 ? 2 : 1).map((c) => c.id), national: !m.nationalCoach && champ && m.rep >= 82, prize: prizeMine,
  };
}

function birthday(g: GameState, p: Player) {
  p.age++;
  if (p.age >= 30) p.skill = clamp(p.skill - (p.age - 28) * 0.07 - Math.max(0, gauss(g) * 0.15), 1, 10);
  else if (p.age <= 22 && chance(g, 0.3)) p.skill = clamp(p.skill + 0.35, 1, 10);
  Object.assign(p, { apps: 0, goals: 0, assists: 0, ratingSum: 0, yel: 0, sus: 0, con: int(g, 66, 80), form: clamp(p.form * 0.5 + 5.5 + gauss(g), 2, 18) });
  p.inj = Math.max(0, p.inj - 8); if (!p.inj) p.injName = undefined;
}

/** Start het volgende seizoen, eventueel bij een andere club. */
export function newSeason(g: GameState, choice: { club?: number; national?: boolean } = {}) {
  const t0 = table(g, 0), t1 = table(g, 1);
  const euro = t0.slice(0, 3).map((r) => r.id);
  const cupW = g.cup.winner;
  euro.push(cupW !== undefined && !euro.includes(cupW) ? cupW : t0[3].id);
  t0.slice(-2).forEach((r) => { g.clubs[r.id].div = 1; });
  t1.slice(0, 2).forEach((r) => { g.clubs[r.id].div = 0; });
  g.season++; g.slotIx = 0; g.slots = makeSlots();
  for (const x of g.managers) x.cold = undefined;

  const left: string[] = [], youth: string[] = [];
  for (const c of g.clubs) {
    const human = !!c.ops;
    for (const p of c.players) birthday(g, p);
    c.players = c.players.filter((p) => {
      p.contract--;
      const stop = p.age >= 33 && chance(g, (p.age - 32) * 0.22);
      if (stop) { if (human) left.push(`${p.name} stopt met voetballen (${p.age})`); return false; }
      if (p.contract > 0) return true;
      if (human) { left.push(`${p.name} vertrekt, contract afgelopen`); return false; }
      p.contract = int(g, 1, 4); p.wage = wageOf(p.skill);
      return true;
    });
    const lvl = human ? c.ops!.fac.jeugd : Math.round(c.str / 3);
    const count = human ? 1 + Math.ceil(lvl / 2) : Math.max(0, 20 - c.players.length);
    for (let i = 0; i < count; i++) {
      const p = makePlayer(g, human ? pick(g, ["V", "M", "A", "M", "V", "K"] as Pos[]) : pick(g, SQUAD), human ? c.str * 0.72 + lvl * 0.22 : c.str - 0.1, human ? int(g, 17, 19) : int(g, 18, 25));
      if (human) { if (c.players.length >= 28) break; p.contract = 3; p.wage = Math.max(300, Math.round((p.wage * 0.5) / 50) * 50); youth.push(`${p.name} (${p.age}, ${p.pos})`); }
      c.players.push(p);
    }
    refill(g, c);
    if (!human) {
      // Houdt de krachtsverhoudingen over de jaren min of meer in stand.
      const drift = (c.str - c.players.reduce((s, p) => s + p.skill, 0) / c.players.length) * 0.5;
      for (const p of c.players) p.skill = clamp(p.skill + drift, 1, 10);
      c.str = clamp(c.str + gauss(g) * 0.12 + (c.div === 0 && c.str < 4.8 ? 0.2 : 0), 2.8, 8.2);
      c.fans = clamp(c.fans * 0.6 + 22, 10, 100);
    }
    autoLineup(c);
  }

  const m = g.managers[0];
  for (const mg of g.managers) {
    const c = g.clubs[mg.club], o = c.ops!;
    o.ledger = {}; o.campDone = false; o.prDone = -1; mg.board = clamp(mg.board * 0.7 + 18, 30, 90);
    c.str = clubStrength(c) - 0.35;
    c.base = Math.round(c.base * clamp(1 + (c.fans - 55) / 400, 0.92, 1.12));
    if (o.sponsor && --o.sponsor.years <= 0) o.sponsor = undefined;
    o.boards = 0;
    if (!o.sponsor) o.sponsorOffers = sponsorOffers(g, c, mg.rep);
    o.goal = rankGoal(g, c);
  }
  if (choice.national) { m.nationalCoach = true; m.trophies.push(`Bondscoach van Oranje ${g.season}`); m.rep = 100; }
  if (choice.club !== undefined) changeClub(g, choice.club);
  g.fixtures = [0, 1].map((d) => makeFixtures(g, g.clubs.filter((c) => c.div === d).map((c) => c.id))) as GameState["fixtures"];
  g.cup = newCup(g); g.euro = newEuro(g, euro); g.teamOfWeek = [];
  makeFriendlies(g);
  g.market = []; refreshMarket(g);
  if (choice.club === undefined) {
    push(g, m, { from: "Voorzitter", title: `Seizoen ${g.season}/${String(g.season + 1).slice(2)}`, text: `Nieuwe ronde, nieuwe kansen.${left.length ? ` Weg: ${left.join("; ")}.` : ""}${youth.length ? ` Uit de jeugd: ${youth.join(", ")}.` : ""}` });
  }
  g.summary = undefined;
}

export function changeClub(g: GameState, club: number) {
  const m = g.managers[0], old = g.clubs[m.club];
  old.ops = undefined;
  old.str = clamp(clubStrength(old) - 0.35, 2.8, 8.2);
  takeOver(g, m, club);
  const slot = g.slots[g.slotIx];
  if (slot.week <= 4) makeFriendlies(g);
}
