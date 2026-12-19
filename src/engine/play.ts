import { CUP_ROUNDS, drawNext, EURO_ROUNDS } from "./create";
import { FIRST, LAST, REFS } from "./data";
import { push } from "./events";
import { book, crowd } from "./finance";
import { playOut } from "./match";
import { clamp, gauss, int, pick, rnd } from "./rng";
import { aiTactics, autoLineup, clubStrength, lineupProblem, slotsOf } from "./squad";
import { position, teamName } from "./table";
import type { Club, Cup, GameState, LivePlayer, Manager, Match, Player, Pos, SetPieces, Side, Slot, Weather } from "./types";
import { processWeek } from "./week";
import { endSeason } from "./season";

const live = (p: Player, slot: Pos): LivePlayer => ({
  id: p.id, name: p.name, pos: p.pos, slot, skill: p.skill, form: p.form, con: p.con, mor: p.mor, char: p.char,
  rating: 6, yel: 0, goals: 0, assists: 0, played: true, age: p.age, sg: p.goals, sa: p.apps,
});
const aiSet = (str: number): SetPieces => { const v = 12 + str * 4.5; return { corner: v, freekick: v, penalty: v, offside: v, gym: v }; };

function clubSide(c: Club): Side {
  const slots = slotsOf(c.tactics.formation);
  const get = (id: number) => c.players.find((p) => p.id === id);
  const xi = c.xi.map((id, i) => ({ p: get(id), s: slots[i] })).filter((x) => x.p).map((x) => live(x.p!, x.s));
  const t = c.tactics;
  return {
    club: c.id, name: c.name, short: c.short, colors: c.colors, xi, off: [],
    bench: c.bench.map(get).filter((p): p is Player => !!p && !p.inj && !p.sus && !c.xi.includes(p.id)).slice(0, 5).map((p) => ({ ...live(p, p.pos), played: false })),
    subs: 3, formation: t.formation, style: t.style, aggr: t.aggr, trap: t.trap, counter: t.counter, penalty: t.penalty, freekick: t.freekick, captain: t.captain,
    set: c.ops ? { ...c.ops.set } : aiSet(c.str), boost: 1, human: !!c.ops, shots: 0, onTarget: 0, corners: 0, fouls: 0, poss: 0,
  };
}
function foreignSide(g: GameState, id: number): Side {
  const f = g.foreign[id - 1000];
  const d = { rng: id * 7919 + g.season };
  const mk = (pos: Pos, i: number): LivePlayer => ({
    id: -(id * 100 + i), name: `${pick(d, FIRST)} ${pick(d, LAST).replace(/^(van der|van den|van de|van|de|ten) /, "")}`, pos, slot: pos, skill: clamp(f.str + gauss(d) * 0.6, 2, 10),
    form: 10 + gauss(g) * 2, con: 88, mor: 60, char: "koel", rating: 6, yel: 0, goals: 0, assists: 0, played: true,
  });
  return {
    club: id, name: f.name, short: f.short, colors: f.colors, xi: slotsOf("4-4-2").map(mk), bench: (["K", "V", "M", "M", "A"] as Pos[]).map((p, i) => ({ ...mk(p, 20 + i), played: false })), off: [],
    subs: 3, formation: "4-4-2", style: int(g, -1, 1), aggr: 2, trap: false, counter: false, set: aiSet(f.str), boost: 1, human: false, shots: 0, onTarget: 0, corners: 0, fouls: 0, poss: 0,
  };
}
const strOf = (g: GameState, id: number) => (id >= 1000 ? g.foreign[id - 1000].str : clubStrength(g.clubs[id]));
export const currentSlot = (g: GameState): Slot => g.slots[g.slotIx];

/** Wie speelt er in dit deel van de kalender? */
export function pairings(g: GameState, slot: Slot): { h: number; a: number; first?: [number, number]; ko: boolean }[] {
  if (slot.kind === "league") return [...g.fixtures[0][slot.round], ...g.fixtures[1][slot.round]].map((f) => ({ h: f.h, a: f.a, ko: false }));
  if (slot.kind === "friendly") return Object.entries(g.friendly).map(([id, opp]) => ({ h: Number(id), a: opp[slot.round], ko: false }));
  if (slot.kind === "cup") return g.cup.ties.map((t) => ({ h: t.a, a: t.b, ko: true }));
  if (slot.kind === "euro") return g.euro.ties.map((t) => (slot.leg === 2 ? { h: t.b, a: t.a, ko: true, first: [t.leg1![1], t.leg1![0]] as [number, number] } : { h: t.a, a: t.b, ko: !slot.leg }));
  return [];
}
export function nextFor(g: GameState, club: number): { slot: Slot; ix: number; h: number; a: number; now: boolean } | undefined {
  for (let i = g.slotIx; i < g.slots.length; i++) {
    const s = g.slots[i];
    if ((s.kind === "cup" && s.round !== g.cup.round) || (s.kind === "euro" && s.round !== g.euro.round)) continue;
    if (s.kind === "euro" && s.leg === 2 && !g.euro.ties[0]?.leg1) { if (!g.euro.ties.some((t) => t.a === club || t.b === club)) continue; }
    const p = s.kind === "euro" && s.leg === 2 && !g.euro.ties[0]?.leg1 ? undefined : pairings(g, s).find((x) => x.h === club || x.a === club);
    if (p) return { slot: s, ix: i, h: p.h, a: p.a, now: i === g.slotIx };
  }
}
export function slotLabel(s: Slot): string {
  if (s.kind === "league") return `Competitie, speelronde ${s.round + 1}`;
  if (s.kind === "cup") return `Beker, ${CUP_ROUNDS[s.round].toLowerCase()}`;
  if (s.kind === "euro") return `Europa Bokaal, ${EURO_ROUNDS[s.round].toLowerCase()}${s.leg ? (s.leg === 1 ? " (heen)" : " (terug)") : ""}`;
  return s.kind === "friendly" ? "Oefenwedstrijd" : "Einde van het seizoen";
}

/** Zet alle wedstrijden van deze speeldag klaar. Die van de computer zijn meteen uitgespeeld. */
export function startSlot(g: GameState): { matches: Match[]; mine: Record<string, number>; problem?: string } {
  const slot = currentSlot(g);
  const human = new Map(g.managers.map((m) => [m.club, m.id]));
  const ps = pairings(g, slot);
  const busy = new Set(ps.flatMap((p) => [p.h, p.a]));
  for (const m of g.managers) {
    if (!busy.has(m.club)) continue;
    const bad = lineupProblem(g.clubs[m.club]);
    if (bad) return { matches: [], mine: {}, problem: bad };
  }
  for (const id of busy) if (id < 1000 && !human.has(id)) { aiTactics(g, g.clubs[id]); autoLineup(g.clubs[id]); }
  const mine: Record<string, number> = {};
  // Het weer hoort bij de dag, dus het is overal hetzelfde.
  const winter = slot.week >= 17 && slot.week <= 33, w = rnd(g), weather: Weather = winter && w < 0.4 ? "kou" : w > 0.78 ? "wind" : w > 0.55 ? "regen" : "mooi";
  const matches = ps.map((p, ix) => {
    const home = p.h >= 1000 ? foreignSide(g, p.h) : clubSide(g.clubs[p.h]);
    const away = p.a >= 1000 ? foreignSide(g, p.a) : clubSide(g.clubs[p.a]);
    const att = p.h >= 1000 ? Math.round(g.foreign[p.h - 1000].str * 5200 * (0.7 + rnd(g) * 0.3)) : 0;
    const m: Match = {
      rng: int(g, 1, 2 ** 30), kind: slot.kind, home, away, minute: 0, endAt: 45, phase: "pre", score: [0, 0], knockout: p.ko, first: p.first, att, events: [], ref: pick(g, REFS), ix, weather,
    };
    if (p.h < 1000) { const c = crowd(g, g.clubs[p.h], strOf(g, p.a), slot.kind); m.att = c.att; gate.set(m, c.money); }
    const who = human.get(p.h) ?? human.get(p.a);
    if (who) { mine[who] = ix; if (human.has(p.h) && human.has(p.a)) mine[human.get(p.a)!] = ix; }
    else playOut(m);
    return m;
  });
  return { matches, mine };
}
// De recette hoort bij het wedstrijdobject, niet bij de wedstrijd zelf.
const gate = new WeakMap<Match, number>();

function applyPlayers(g: GameState, m: Match) {
  for (const [i, s] of [m.home, m.away].entries()) {
    if (s.club >= 1000) continue;
    const c = g.clubs[s.club];
    const won = m.winner !== undefined ? m.winner === i : m.score[i] > m.score[i ? 0 : 1];
    const lost = m.winner !== undefined ? m.winner !== i : m.score[i] < m.score[i ? 0 : 1];
    const map = new Map(c.players.map((p) => [p.id, p]));
    // Geschorsten en geblesseerden tellen alleen af in de competitie en bekers.
    if (m.kind !== "friendly") for (const p of c.players) if (p.sus > 0) p.sus--;
    for (const l of [...s.xi, ...s.off]) {
      const p = map.get(l.id);
      if (!p) continue;
      p.con = clamp(l.con, 5, 100);
      p.mor = clamp(l.mor * 0.6 + p.mor * 0.4 + (won ? 5 : lost ? -5 : 0), 0, 100);
      p.form = clamp(p.form + (l.rating - 6) * 0.7, 1, 20);
      if (l.inj) { p.inj = l.inj; p.injName = l.injName; }
      if (m.kind === "friendly") continue;
      p.apps++; p.goals += l.goals; p.assists += l.assists; p.ratingSum += l.rating;
      if (l.red) p.sus = l.yel >= 2 ? 1 : int(g, 1, 3);
      else if (l.yel) { p.yel++; if (p.yel % 4 === 0) p.sus = 1; }
    }
    const played = new Set([...s.xi, ...s.off].map((l) => l.id));
    for (const p of c.players) if (!played.has(p.id)) {
      p.con = clamp(p.con + 3, 0, 100);
      if (!p.inj && p.skill > clubStrength(c)) p.mor = clamp(p.mor - (p.char === "diva" ? 4 : 1.5), 0, 100);
    }
    const tough = strOf(g, (i ? m.home : m.away).club) - clubStrength(c);
    if (m.kind !== "friendly") c.fans = clamp(c.fans + (won ? 2.2 + tough * 0.7 : lost ? -1.8 + tough * 0.7 : 0.1) + (50 - c.fans) * 0.015, 5, 100);
  }
}

function judge(g: GameState, mgr: Manager, m: Match) {
  const i = m.home.club === mgr.club ? 0 : 1;
  const c = g.clubs[mgr.club], o = c.ops!;
  const us = m.score[i], them = m.score[i ? 0 : 1];
  const won = m.winner !== undefined ? m.winner === i : us > them, lost = m.winner !== undefined ? m.winner !== i : us < them;
  if (won) mgr.won++; else if (lost) mgr.lost++; else mgr.drawn++;
  if (m.kind === "friendly") return;
  const diff = strOf(g, (i ? m.home : m.away).club) - clubStrength(c) + (i ? 0.3 : -0.3);
  mgr.board = clamp(mgr.board + (won ? 2.4 + diff : lost ? -2.6 + diff : diff * 0.8), 0, 100);
  mgr.rep = clamp(mgr.rep + (won ? 0.35 + diff * 0.15 : lost ? -0.35 + diff * 0.15 : 0), 5, 100);
  const s = i ? m.away : m.home;
  if (won && o.sponsor) book(c, "Shirtsponsor", o.sponsor.perWin);
  if (won && s.bonus) book(c, "Premies", -s.bonus);
}

const PRIZE = { cup: [10000, 25000, 60000, 120000, 250000, 600000], euro: [150000, 300000, 600000, 1000000, 2000000] };

function settleCup(g: GameState, cup: Cup, slot: Slot, ms: Match[]) {
  ms.forEach((m) => {
    const t = cup.ties[m.ix];
    if (slot.leg === 1) { t.leg1 = m.score; return; }
    if (slot.leg === 2) { t.leg2 = [m.score[1], m.score[0]]; t.winner = m.winner === 0 ? t.b : t.a; if (m.pens) t.pens = [m.pens[1], m.pens[0]]; }
    else { t.leg1 = m.score; t.winner = m.winner === 0 ? t.a : t.b; t.pens = m.pens; }
  });
  if (slot.leg === 1) return;
  for (const t of cup.ties) if (t.winner! < 1000) book(g.clubs[t.winner!], "Premies", PRIZE[cup.key][cup.round]);
  const before = cup.ties;
  drawNext(g, cup);
  for (const m of g.managers) {
    const t = before.find((x) => x.a === m.club || x.b === m.club);
    if (!t) continue;
    if (t.winner !== m.club) push(g, m, { from: cup.name, title: "Uitgeschakeld", text: `Het avontuur in de ${cup.name} is voorbij. Nu hebben we tenminste de woensdag vrij.` });
    else if (cup.winner === m.club) {
      m.trophies.push(`${cup.name} ${g.season}/${String(g.season + 1).slice(2)}`); m.rep = clamp(m.rep + 12, 0, 100); m.board = clamp(m.board + 25, 0, 100);
      push(g, m, { from: "Voorzitter", title: `${cup.name} GEWONNEN!`, text: "De voorzitter is in de fontein gesprongen. Met zijn nette schoenen aan." });
    } else {
      const n = cup.ties.find((x) => x.a === m.club || x.b === m.club)!;
      const opp = n.a === m.club ? n.b : n.a;
      push(g, m, { from: cup.name, title: "Loting", text: `In de volgende ronde wacht ${teamName(g, opp)}${opp >= 1000 ? ` (${g.foreign[opp - 1000].land})` : ""}. We spelen ${n.a === m.club ? "eerst thuis" : "eerst uit"}.` });
    }
  }
}

function weekTeam(g: GameState, ms: Match[]) {
  const all = ms.filter((m) => m.home.club < 1000 && g.clubs[m.home.club].div === 0).flatMap((m) => [m.home, m.away].flatMap((s) => [...s.xi, ...s.off].map((p) => ({ p, s })))).sort((a, b) => b.p.rating - a.p.rating);
  const need: Record<Pos, number> = { K: 1, V: 4, M: 3, A: 3 };
  g.teamOfWeek = all.filter(({ p }) => need[p.slot]-- > 0).map(({ p, s }) => ({ pid: p.id, name: p.name, club: s.name, pos: p.slot, rating: p.rating })).sort((a, b) => "KVMA".indexOf(a.pos) - "KVMA".indexOf(b.pos));
  for (const t of g.teamOfWeek) for (const c of g.clubs) { const p = c.players.find((x) => x.id === t.pid); if (p) p.mor = clamp(p.mor + 4, 0, 100); }
}

function headlines(g: GameState, slot: Slot, ms: Match[]) {
  const big = [...ms].sort((a, b) => Math.abs(b.score[0] - b.score[1]) - Math.abs(a.score[0] - a.score[1]))[0];
  const add = (title: string, text: string) => g.news.unshift({ week: slot.week, title, text });
  if (slot.kind === "league" && big && Math.abs(big.score[0] - big.score[1]) >= 4) {
    const w = big.score[0] > big.score[1] ? big.home : big.away, l = w === big.home ? big.away : big.home;
    add(`${w.name} maakt gehakt van ${l.name}`, `Het werd ${big.score.join("-")}. De trainer van ${l.name} had na afloop "even geen zin in vragen".`);
  }
  for (const m of g.managers) {
    const x = ms.find((y) => y.home.club === m.club || y.away.club === m.club);
    if (!x || slot.kind === "friendly") continue;
    const i = x.home.club === m.club ? 0 : 1, d = x.score[i] - x.score[i ? 0 : 1];
    const c = g.clubs[m.club].name, o = (i ? x.home : x.away).name;
    const best = [...(i ? x.away : x.home).xi].sort((a, b) => b.rating - a.rating)[0]?.name;
    const pos = slot.kind === "league" ? ` ${c} staat nu ${position(g, m.club)}e.` : "";
    add(d >= 3 ? `${c} walst over ${o} heen` : d > 0 ? `${c} klopt ${o}` : d === 0 ? `${c} en ${o} in evenwicht` : d <= -3 ? `Zwarte dag voor ${c}` : `${c} struikelt over ${o}`,
      d > 0 ? `${best} was de uitblinker.${pos}` : d === 0 ? `Niemand was blij, niemand was boos.${pos}` : `Trainer ${m.name} zocht na afloop naar woorden, en vond ze niet.${pos}`);
  }
  g.news.length = Math.min(g.news.length, 40);
}

/** Boekt alle uitslagen en schuift de kalender door. */
export function finishSlot(g: GameState, ms: Match[]) {
  const slot = currentSlot(g);
  for (const m of ms) if (m.phase !== "done") playOut(m);
  for (const m of ms) {
    applyPlayers(g, m);
    if (m.home.club < 1000) {
      const c = g.clubs[m.home.club], money = gate.get(m) ?? m.att * 19;
      if (c.ops) { book(c, "Recettes", money); if (c.ops.fac.horeca) book(c, "Horeca", Math.round(m.att * 0.9 * c.ops.fac.horeca)); } else c.cash += money * 0.2;
    }
    for (const mgr of g.managers) if (m.home.club === mgr.club || m.away.club === mgr.club) judge(g, mgr, m);
  }
  if (slot.kind === "league") {
    const all = [...g.fixtures[0][slot.round], ...g.fixtures[1][slot.round]];
    ms.forEach((m) => { all[m.ix].s = [m.score[0], m.score[1]]; });
    weekTeam(g, ms);
  }
  if (slot.kind === "cup") settleCup(g, g.cup, slot, ms);
  if (slot.kind === "euro") settleCup(g, g.euro, slot, ms);
  headlines(g, slot, ms);
  advance(g);
}

export function advance(g: GameState) {
  const was = currentSlot(g);
  g.slotIx++;
  const now = currentSlot(g);
  for (let w = was.week; w < now.week; w++) processWeek(g, w);
  if (now.kind === "end") endSeason(g);
}
