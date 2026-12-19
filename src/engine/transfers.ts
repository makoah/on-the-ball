import { slotDate } from "./create";
import { book } from "./finance";
import { chance, clamp, gauss, pick, rnd, shuffle } from "./rng";
import { autoLineup, clubStrength, makePlayer, wageOf, worth } from "./squad";
import type { Club, GameState, Manager, MarketEntry, Player } from "./types";

export const DEADLINE = 34;
export const MAX_SQUAD = 28;
export const MIN_SQUAD = 14;
export const marketOpen = (g: GameState) => g.slots[g.slotIx].week <= DEADLINE;

/** De laatste speeldag waarop je nog zaken kunt doen. */
export const deadlineDate = (g: GameState) => slotDate(g.season, g.slots.filter((s) => s.week <= DEADLINE).at(-1)!);

export function findPlayer(g: GameState, pid: number): { p: Player; c: Club } | undefined {
  for (const c of g.clubs) { const p = c.players.find((x) => x.id === pid); if (p) return { p, c }; }
}

export function refreshMarket(g: GameState) {
  if (!marketOpen(g)) { g.market = []; return; }
  const human = new Set(g.managers.map((m) => m.club));
  g.market = g.market.filter((e) => { const f = findPlayer(g, e.pid); return f && f.c.id === e.club && !human.has(e.club) && chance(g, 0.8); });
  let guard = 0;
  while (g.market.length < 28 && guard++ < 400) {
    const c = pick(g, g.clubs);
    if (human.has(c.id) || c.players.length < 17) continue;
    const p = pick(g, c.players);
    if (p.pos === "K" && c.players.filter((x) => x.pos === "K").length < 2) continue;
    if (g.market.some((e) => e.pid === p.id)) continue;
    g.market.push({ pid: p.id, club: c.id, ask: Math.round((worth(p) * (0.95 + rnd(g) * 0.5)) / 5000) * 5000 });
  }
}

/* ---------- Kopen ---------- */
export interface Deal {
  pid: number; club: number; stage: "club" | "player" | "done" | "off";
  ask: number; floor: number; fee: number; wageAsk: number; wageFloor: number; years: number; mood: number; text: string;
}

/** Bellen over een speler die niet te koop staat. Dezelfde week opnieuw bellen geeft hetzelfde antwoord. */
export function approach(g: GameState, m: Manager, pid: number): Deal {
  const { p, c } = findPlayer(g, pid)!, me = g.clubs[m.club], week = g.slots[g.slotIx].week;
  const d = { rng: pid * 7919 + g.season * 64 + week };
  const off = (text: string): Deal => ({ pid, club: c.id, stage: "off", ask: 0, floor: 0, fee: 0, wageAsk: 0, wageFloor: 0, years: 3, mood: 20, text });
  if (!marketOpen(g)) return off("\"De markt is dicht. Belt u in de zomer nog eens.\"");
  if ((m.cold?.[pid] ?? 0) > week) return off(`"U weer? Over ${p.name} hebben wij het voorlopig niet meer."`);
  if (p.skill - clubStrength(me) > 2.5) return off(`"Wij hebben het ${p.name} gevraagd. Hij moest eerst opzoeken waar ${me.name} ligt. Nee, dus."`);
  const rank = [...c.players].sort((a, b) => b.skill - a.skill).indexOf(p);
  if (rank < 3 && rnd(d) < 0.35) return off(`"${p.name}? Die gaat nergens heen. Onze supporters steken het stadion in brand."`);
  const ask = Math.round((worth(p) * (1.3 + rnd(d) * 0.4 + (rank < 3 ? 0.5 : rank < 8 ? 0.2 : 0))) / 5000) * 5000;
  const x = openDeal({ ...g, rng: d.rng }, m, { pid, club: c.id, ask });
  return { ...x, floor: Math.round(ask * (0.84 + rnd(d) * 0.1)), mood: 60, text: `"${p.name} staat niet te koop. Maar goed, voor f ${ask.toLocaleString("nl-NL")} luisteren wij."` };
}
/** Een mislukt gesprek: deze speler is voorlopig van tafel. */
export function hangUp(g: GameState, m: Manager, d: Deal) {
  const week = g.slots[g.slotIx].week;
  g.market = g.market.filter((e) => e.pid !== d.pid);
  if (d.ask && !((m.cold?.[d.pid] ?? 0) > week)) m.cold = { ...m.cold, [d.pid]: week + 5 };
}

const face = (m: number) => (m > 66 ? "vriendelijk" : m > 36 ? "afwachtend" : "geïrriteerd");
export const moodWord = face;

export function openDeal(g: GameState, m: Manager, e: MarketEntry): Deal {
  const p = findPlayer(g, e.pid)!.p;
  const me = g.clubs[m.club];
  // Een speler die een stap terug moet doen, wil daar geld voor zien.
  const step = clamp((p.skill - clubStrength(me)) * 0.16, -0.1, 0.8);
  const wageAsk = Math.round((Math.max(p.wage, wageOf(p.skill)) * (1.12 + step + rnd(g) * 0.15)) / 50) * 50;
  return {
    pid: e.pid, club: e.club, stage: "club", ask: e.ask, floor: Math.round(e.ask * (0.78 + rnd(g) * 0.14)), fee: 0,
    wageAsk, wageFloor: Math.round(wageAsk * (0.84 + rnd(g) * 0.1)), years: 3, mood: 75, text: `"Goedemiddag. Voor ${p.name} willen wij f ${e.ask.toLocaleString("nl-NL")} zien."`,
  };
}

export function bid(g: GameState, m: Manager, d: Deal, amount: number): Deal {
  const me = g.clubs[m.club];
  if (d.stage !== "club") return d;
  if (amount > me.cash) return { ...d, text: "De penningmeester trekt aan je mouw: zoveel geld is er niet." };
  if (amount >= d.floor) {
    const p = findPlayer(g, d.pid)!.p;
    return { ...d, stage: "player", fee: amount, mood: 70, text: `De clubs zijn eruit. Nu ${p.name} nog: "Ik wil f ${d.wageAsk.toLocaleString("nl-NL")} per week."` };
  }
  const low = amount / d.floor;
  const mood = d.mood - (low < 0.6 ? 45 : low < 0.85 ? 22 : 12);
  if (mood <= 0) return { ...d, mood: 0, stage: "off", text: "\"U verspilt onze tijd.\" Tuut... tuut... tuut..." };
  const ask = Math.max(d.floor, Math.round((d.ask * (0.96 + rnd(g) * 0.03)) / 5000) * 5000);
  return { ...d, mood, ask, text: low < 0.6 ? "\"Is dat een bod of een telefoonnummer?\"" : `"Nee. Voor f ${ask.toLocaleString("nl-NL")} kunnen we praten."` };
}

export function offerWage(g: GameState, m: Manager, d: Deal, wage: number, years: number): Deal {
  if (d.stage !== "player") return d;
  const me = g.clubs[m.club];
  const { p, c } = findPlayer(g, d.pid)!;
  const need = d.wageFloor * (years === 1 ? 1.07 : years >= 4 ? 0.97 : 1);
  if (wage < need) {
    const mood = d.mood - (wage < need * 0.75 ? 50 : 20);
    if (mood <= 0) return { ...d, mood: 0, stage: "off", text: `${p.name} pakt zijn jas. "Doe de groeten aan de kantinejuffrouw."` };
    return { ...d, mood, text: pick(g, ["\"Mijn zaakwaarnemer moet hier heel hard om lachen.\"", "\"Daar koop ik in deze stad nog geen garagebox voor.\"", "\"Mijn vrouw vindt het te weinig. En ik ook.\""]) };
  }
  if (me.players.length >= MAX_SQUAD) return { ...d, text: "Je selectie zit vol. Verkoop eerst iemand." };
  if (me.cash < d.fee) return { ...d, text: "Er is niet meer genoeg geld voor de transfersom." };
  book(me, "Transfers uit", -d.fee); c.cash += d.fee;
  c.players = c.players.filter((x) => x !== p); c.bench = c.bench.filter((x) => x !== p.id);
  me.players.push(p);
  Object.assign(p, { wage: Math.round(wage), contract: years, mor: clamp(p.mor + 12, 0, 100), listed: false });
  g.market = g.market.filter((e) => e.pid !== p.id);
  refill(g, c); autoLineup(c);
  me.fans = clamp(me.fans + (p.skill > clubStrength(me) + 0.6 ? 4 : 1), 0, 100);
  g.news.unshift({ week: g.slots[g.slotIx].week, title: `${p.name} naar ${me.name}`, text: `${me.name} betaalt f ${d.fee.toLocaleString("nl-NL")} aan ${c.name}.` });
  return { ...d, stage: "done", text: `Handen schudden, sjaaltje omhoog, foto. ${p.name} is van jou!` };
}

/* ---------- Contracten ---------- */
export interface Talks { pid: number; ask: number; floor: number; mood: number; text: string; done?: boolean; off?: boolean }
export function openContract(g: GameState, m: Manager, pid: number): Talks {
  const { p } = findPlayer(g, pid)!;
  const unhappy = p.mor < 40 ? 0.15 : 0;
  const ask = Math.round((Math.max(p.wage * 1.02, wageOf(p.skill) * (1.04 + unhappy + (p.char === "diva" ? 0.12 : 0) + rnd(g) * 0.12))) / 50) * 50;
  return { pid, ask, floor: Math.round(ask * (0.86 + rnd(g) * 0.1)), mood: clamp(p.mor + 10, 30, 90), text: `"Trainer, ik wil best blijven. Voor f ${ask.toLocaleString("nl-NL")} per week."` };
}
export function offerContract(g: GameState, t: Talks, wage: number, years: number): Talks {
  const { p } = findPlayer(g, t.pid)!;
  if (p.age >= 32 && years > 2) return { ...t, text: "De voorzitter fluistert: \"Niet langer dan twee jaar, hij kraakt nu al.\"" };
  if (wage >= t.floor) {
    p.wage = Math.round(wage); p.contract = years; p.mor = clamp(p.mor + 10, 0, 100);
    return { ...t, done: true, text: `${p.name} tekent met een pen van de sponsor.` };
  }
  const mood = t.mood - (wage < t.floor * 0.8 ? 40 : 18);
  if (mood <= 0) { p.mor = clamp(p.mor - 15, 0, 100); return { ...t, mood: 0, off: true, text: `${p.name} loopt boos weg. De deur doet het gelukkig nog.` }; }
  return { ...t, mood, text: "\"Dat moet u thuis maar eens aan mijn vrouw uitleggen.\"" };
}

/* ---------- Verkopen ---------- */
export function sellTo(g: GameState, m: Manager, pid: number, club: number, fee: number): string {
  const me = g.clubs[m.club];
  const p = me.players.find((x) => x.id === pid);
  if (!p) return "Die speler is al weg.";
  if (me.players.length <= MIN_SQUAD) return `Met minder dan ${MIN_SQUAD} spelers mag je niet verder.`;
  me.players = me.players.filter((x) => x !== p);
  me.xi = me.xi.map((x) => (x === pid ? 0 : x)); me.bench = me.bench.filter((x) => x !== pid);
  const to = g.clubs[club];
  to.players.push(p); to.cash -= fee; p.listed = false; p.contract = 3;
  if (to.players.length > 24) { const w = [...to.players].filter((x) => x.pos === p.pos && x !== p).sort((a, b) => a.skill - b.skill)[0]; if (w) to.players = to.players.filter((x) => x !== w); }
  autoLineup(to);
  book(me, "Transfers in", fee);
  const star = p.skill > clubStrength(me) + 0.5;
  if (star) me.fans = clamp(me.fans - 6, 0, 100);
  if (me.xi.includes(0)) autoLineup(me);
  g.news.unshift({ week: g.slots[g.slotIx].week, title: `${p.name} verlaat ${me.name}`, text: `${to.name} betaalt f ${fee.toLocaleString("nl-NL")}.${star ? " De supporters zijn er niet blij mee." : ""}` });
  return `${p.name} is verkocht aan ${to.name}.`;
}

export function aiBids(g: GameState, m: Manager) {
  if (!marketOpen(g)) return;
  const me = g.clubs[m.club];
  for (const p of me.players) {
    if (m.inbox.some((x) => x.event === "bid" && !x.answer && x.data?.pid === p.id)) continue;
    const good = p.skill > clubStrength(me) + 0.7;
    if (!chance(g, p.listed ? 0.38 : good ? 0.012 : 0.002)) continue;
    const cand = shuffle(g, g.clubs).filter((c) => c.id !== me.id && Math.abs(clubStrength(c) - p.skill) < 1.6)[0];
    if (!cand) continue;
    const fee = Math.max(5000, Math.round((worth(p) * (p.listed ? 0.75 + rnd(g) * 0.4 : 1.1 + rnd(g) * 0.5)) / 5000) * 5000);
    m.inbox.unshift({
      id: g.nextId++, from: cand.name, title: `Bod op ${p.name}`, event: "bid", data: { pid: p.id, club: cand.id, fee, max: Math.round(fee * (1.02 + rnd(g) * 0.25)) },
      text: `${cand.name} biedt f ${fee.toLocaleString("nl-NL")} voor ${p.name} (vaardigheid ${Math.round(p.skill)}, ${p.age} jaar).`,
      choices: [{ label: "Verkopen" }, { label: "15% meer vragen" }, { label: "Niet te koop" }],
    });
  }
}

export function refill(g: GameState, c: Club) {
  const need = { K: 2, V: 6, M: 6, A: 4 } as const;
  for (const pos of ["K", "V", "M", "A"] as const) {
    while (c.players.filter((p) => p.pos === pos).length < need[pos]) c.players.push(makePlayer(g, pos, c.str + gauss(g) * 0.3));
  }
}
