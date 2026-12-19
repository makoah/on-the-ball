import { chanceLines, goalLine, infoLine, say, song, surname, type Tone } from "./commentary";
import { INJURIES } from "./data";
import { chance, clamp, gauss, int, pick, rnd, weighted } from "./rng";
import type { LivePlayer, Match, MatchEvent, Outcome, Pos, SceneKind, Side } from "./types";

const FIT: Record<Pos, Record<Pos, number>> = {
  K: { K: 1, V: 0.3, M: 0.3, A: 0.3 },
  V: { K: 0.3, V: 1, M: 0.86, A: 0.7 },
  M: { K: 0.3, V: 0.86, M: 1, A: 0.86 },
  A: { K: 0.3, V: 0.7, M: 0.86, A: 1 },
};

/** De wedstrijdwaarde: vaardigheid en vorm samen, geremd door conditie, moraal en positie. */
export function value(p: { skill: number; form: number; con: number; mor: number; pos: Pos }, slot: Pos = p.pos): number {
  return (p.skill * 8 + p.form * 1.2) * (0.68 + 0.32 * (p.con / 100)) * (0.9 + 0.2 * (p.mor / 100)) * FIT[p.pos][slot];
}
const lv = (p: LivePlayer, s: Side) => value(p, p.slot) * s.boost;

export function lines(s: Side) {
  let gk = 12, d = 0, m = 0, a = 0;
  const hard = 1 + (s.aggr - 2) * 0.025;
  for (const p of s.xi) {
    const v = lv(p, s);
    if (p.slot === "K") gk = v;
    if (p.slot === "V") { d += v * hard; m += v * 0.22; }
    if (p.slot === "M") { m += v * hard; d += v * 0.35; a += v * 0.4; }
    if (p.slot === "A") { a += v; m += v * 0.22; }
  }
  const lead = s.xi.some((p) => p.id === s.captain && p.char === "leider") ? 1.02 : 1;
  return { gk, d: (d / 5.4) * lead, m: (m / 5.32) * lead, a: (a / 3.6) * lead };
}

const clock = (m: Match) => {
  const lim = m.phase === "h1" ? 45 : m.phase === "h2" ? 90 : m.phase === "et" ? 120 : 999;
  return m.minute > lim ? `${lim}+${m.minute - lim}` : `${m.minute}`;
};
function ev(m: Match, t: MatchEvent["t"], lines: string[], extra: Partial<MatchEvent> = {}): MatchEvent {
  const e: MatchEvent = { min: m.minute, clock: clock(m), t, lines, score: [...m.score], ...extra };
  m.events.push(e);
  return e;
}
const shooterW: Record<Pos, number> = { K: 0.01, V: 0.5, M: 1.4, A: 2.6 };
const outfield = (s: Side) => s.xi.filter((p) => p.slot !== "K");
const someone = (m: Match, s: Side): LivePlayer => pick(m, outfield(s).length ? outfield(s) : s.xi);
const keeper = (s: Side) => s.xi.find((p) => p.slot === "K") ?? s.xi[0];

function makeChance(m: Match, i: 0 | 1, forced?: SceneKind): MatchEvent {
  const s = i ? m.away : m.home;
  const o = i ? m.home : m.away;
  const k = keeper(o);
  const ol = lines(o);
  let kind: SceneKind = forced ?? weighted(m, ["solo", "cross", "long", "one", "freekick", "corner", "penalty"] as const, (x) =>
    ({ solo: 24, cross: 20, long: 17, one: 8, freekick: 8 + s.set.freekick / 25, corner: 13 + s.set.corner / 20, penalty: 2.2 + o.aggr * 0.5 })[x]);

  let shooter = weighted(m, outfield(s), (p) => shooterW[p.slot] * (p.skill + 6) * (kind === "corner" && p.slot === "V" ? 3 : 1));
  if (kind === "penalty") shooter = s.xi.find((p) => p.id === s.penalty) ?? [...outfield(s)].sort((a, b) => b.skill - a.skill)[0];
  if (kind === "freekick") shooter = s.xi.find((p) => p.id === s.freekick) ?? shooter;
  const mates = outfield(s).filter((p) => p !== shooter);
  const helper = mates.length ? weighted(m, mates, (p) => ({ K: 0, V: 0.8, M: 2.4, A: 1.6 })[p.slot] * p.skill) : shooter;
  const marker = weighted(m, outfield(o), (p) => ({ K: 0, V: 4, M: 1.2, A: 0.2 })[p.slot]);

  let out: Outcome | undefined;
  if (o.trap && (kind === "solo" || kind === "one" || kind === "cross")) {
    if (chance(m, 0.14 + 0.4 * (o.set.offside / 100))) out = "offside";
    else if (chance(m, 0.3 - 0.2 * (o.set.offside / 100))) kind = "one";
  } else if ((kind === "one" || kind === "solo") && chance(m, 0.05)) out = "offside";

  if (!out) {
    const base = { solo: 0.2, cross: 0.19, long: 0.1, one: 0.38, freekick: 0.13, corner: 0.15, penalty: 0.73 }[kind];
    const train = kind === "freekick" ? s.set.freekick / 900 : kind === "corner" ? s.set.corner / 900 : kind === "penalty" ? s.set.penalty / 700 : 0;
    const duel = (lv(shooter, s) / Math.max(12, ol.gk)) ** (kind === "penalty" ? 0.25 : 0.6);
    const cool = kind === "penalty" && shooter.char === "koel" ? 0.08 : 0;
    const p = clamp(base * duel + train + cool, 0.03, 0.93);
    if (chance(m, p)) out = "goal";
    else {
      const w: [Outcome, number][] = kind === "penalty" ? [["save", 6], ["over", 2], ["post", 2]]
        : [["save", 38], ["wide", 22], ["over", kind === "long" || kind === "freekick" ? 20 : 12], ["post", 7], ["block", kind === "one" ? 0 : 17]];
      out = weighted(m, w, (x) => x[1])[0];
    }
  }

  const v = { s: shooter.name, a: helper.name, v: marker.name, k: k.name, t: s.name, o: o.name };
  const text = chanceLines(m, kind, out, v);
  let tail = 1;
  if (kind === "corner") s.corners++;
  if (out !== "offside") s.shots++;
  if (out === "goal" || out === "save") s.onTarget++;
  if (out === "goal") {
    m.score[i]++;
    const more = goalLine(m, { own: m.score[i], other: m.score[i ? 0 : 1], minute: m.minute, mine: shooter.goals + 1, season: (shooter.sg ?? 0) + shooter.goals + 1, apps: shooter.sa ?? 0, age: shooter.age ?? 0, slot: shooter.pos }, { ...v, e: m.score.join("-") });
    if (more) { text.push(more); tail = 2; }
    shooter.goals++; shooter.rating += 1.0;
    if (kind !== "penalty" && kind !== "freekick") { helper.assists++; helper.rating += 0.5; }
    k.rating -= 0.35; marker.rating -= 0.3;
    for (const p of s.xi) p.mor = clamp(p.mor + 2, 0, 100);
    for (const p of o.xi) p.mor = clamp(p.mor - (p.char === "gevoelig" ? 4 : p.char === "werker" ? 0 : 1.5), 0, 100);
  } else if (out === "save") { k.rating += kind === "penalty" ? 1.2 : 0.35; shooter.rating += 0.1; }
  else if (out === "block") marker.rating += 0.3;
  else if (out === "offside") shooter.rating -= 0.05;
  else shooter.rating -= kind === "one" || kind === "penalty" ? 0.5 : 0.08;
  const e = ev(m, out === "goal" ? "goal" : "chance", text, {
    side: i, tail,
    scene: { kind, outcome: out, side: i, seed: int(m, 1, 1e9), shooter: shooter.name, keeper: k.name },
  });
  if (out === "goal" && chance(m, i ? 0.35 : 0.6)) ev(m, "info", song(m, shooter, s.name, o.name, "scorer"), { side: i, song: true });
  return e;
}

function sendOff(s: Side, p: LivePlayer) {
  p.red = true;
  s.xi = s.xi.filter((q) => q !== p);
  s.off.push(p);
}

/** Wisselt een speler. Geeft false als het niet mag. */
export function substitute(m: Match, i: 0 | 1, outId: number, inId: number): MatchEvent | false {
  const s = i ? m.away : m.home;
  const o = s.xi.findIndex((p) => p.id === outId);
  const n = s.bench.findIndex((p) => p.id === inId);
  if (o < 0 || n < 0 || s.subs <= 0) return false;
  const off = s.xi[o], on = s.bench[n];
  on.slot = off.slot; on.played = true;
  s.xi[o] = on; s.bench.splice(n, 1); s.off.push(off); s.subs--;
  return ev(m, "sub", [say(m, "sub", { t: s.name, s: on.name, a: off.name })], { side: i });
}

/** Zet de spelers opnieuw op hun plek na een andere opstelling. */
export function reshape(s: Side, formation: string) {
  s.formation = formation;
  const [v, mi] = formation.split("-").map(Number);
  const free = s.xi.filter((p) => p.slot !== "K").sort((a, b) => "VMA".indexOf(a.pos) - "VMA".indexOf(b.pos) || b.skill - a.skill);
  free.forEach((p, ix) => { p.slot = ix < v ? "V" : ix < v + mi ? "M" : "A"; });
}

function injure(m: Match, i: 0 | 1, p: LivePlayer) {
  const s = i ? m.away : m.home;
  const [name, a, b] = weighted(m, INJURIES, (x) => 20 / x[1]);
  p.inj = int(m, a, b); p.injName = name;
  ev(m, "injury", [say(m, "injury", { s: p.name }), `${p.name}: ${name}.`], { side: i });
  const sub = pickSub(s, p.slot);
  if (s.subs > 0 && sub) substitute(m, i, p.id, sub.id);
  else { s.xi = s.xi.filter((q) => q !== p); s.off.push(p); ev(m, "info", [`${s.name} moet verder met ${s.xi.length} man.`], { side: i }); }
  if (p.slot === "K" && !s.xi.some((q) => q.slot === "K") && s.xi.length) {
    const g = s.xi[s.xi.length - 1]; g.slot = "K";
    ev(m, "info", [`${g.name} trekt de handschoenen aan!`], { side: i });
  }
}
const pickSub = (s: Side, slot: Pos) => [...s.bench].sort((a, b) => value(b, slot) - value(a, slot))[0];

function aiCoach(m: Match, i: 0 | 1) {
  const s = i ? m.away : m.home;
  if (s.human) return;
  const diff = m.score[i] - m.score[i ? 0 : 1];
  if (m.minute === 72) { s.style = clamp(s.style + (diff < 0 ? 1 : diff > 0 ? -1 : 0), -2, 2); }
  if (m.minute >= 58 && m.minute <= 82 && s.subs > 0 && chance(m, 0.09)) {
    const tired = s.xi.filter((p) => p.slot !== "K").sort((a, b) => a.con + a.rating * 4 - (b.con + b.rating * 4))[0];
    const sub = tired && pickSub(s, tired.slot);
    if (sub && sub.pos !== "K") substitute(m, i, tired.id, sub.id);
  }
}

function open(m: Match) {
  const h = lines(m.home), a = lines(m.away);
  const hm = h.m ** 1.15 * 1.12, am = a.m ** 1.15;
  const ph = hm / (hm + am);
  const i: 0 | 1 = rnd(m) < ph ? 0 : 1;
  const s = i ? m.away : m.home, o = i ? m.home : m.away;
  const sl = i ? a : h, ol = i ? h : a;
  m.home.poss += ph; m.away.poss += 1 - ph;

  for (const t of [m.home, m.away]) for (const p of t.xi) p.con = Math.max(5, p.con - (p.slot === "K" ? 0.08 : 0.3) * (1 + (t.aggr - 2) * 0.08) * (p.char === "werker" ? 0.85 : 1));
  aiCoach(m, 0); aiCoach(m, 1);

  let pc = 0.122 * (sl.a / ol.d) ** 0.9 * (1 + 0.11 * s.style) * (1 + 0.11 * o.style) * (i === 0 ? 1.06 : 1);
  const outplayed = i ? ph > 0.54 : ph < 0.46;
  if (s.counter) pc *= o.style > 0 || outplayed ? 1.16 : 0.93;
  if (chance(m, clamp(pc, 0.02, 0.4))) { makeChance(m, i); return; }

  if (chance(m, 0.05 * (1 + (o.aggr - 2) * 0.28))) {
    const bad = weighted(m, outfield(o), (p) => (p.char === "heethoofd" ? 3 : 1) * (p.slot === "V" ? 1.6 : 1));
    const vic = someone(m, s);
    const v = { v: bad.name, s: vic.name, t: s.name, o: o.name };
    o.fouls++;
    if (chance(m, 0.008 + 0.006 * o.aggr)) {
      sendOff(o, bad); bad.rating -= 2;
      ev(m, "red", [say(m, "red", v)], { side: i ? 0 : 1 });
    } else if (chance(m, 0.6)) {
      bad.yel++; bad.rating -= 0.3;
      if (bad.yel >= 2) { sendOff(o, bad); bad.rating -= 1.5; ev(m, "red", [say(m, "red2", v)], { side: i ? 0 : 1 }); }
      else ev(m, "card", [say(m, "yellow", v)], { side: i ? 0 : 1 });
    } else ev(m, "info", [say(m, "foul", v)], { side: i });
    if (chance(m, 0.07 + o.aggr * 0.025)) injure(m, i, vic);
    return;
  }
  if (chance(m, 0.0022 * (1.6 - s.set.gym / 100))) { injure(m, i, someone(m, s)); return; }
  if (chance(m, 0.16)) chatter(m, ph, s);
  else if (chance(m, 0.06)) sing(m);
}

/** Bepaalt of een bekerduel beslist is. Uitdoelpunten tellen dubbel, zoals in 1994. */
export function decide(m: Match): 0 | 1 | undefined {
  const f = m.first ?? [0, 0];
  const h = m.score[0] + f[0], a = m.score[1] + f[1];
  if (h !== a) return h > a ? 0 : 1;
  if (m.first && (m.score[1] !== f[0])) return m.score[1] > f[0] ? 1 : 0;
  return undefined;
}

function finish(m: Match) {
  m.phase = "done";
  const w = m.score[0] - m.score[1];
  [m.home, m.away].forEach((s, i) => {
    const d = i ? -w : w;
    for (const p of [...s.xi, ...s.off]) p.rating = clamp(p.rating + clamp(d, -3, 3) * 0.22 + gauss(m) * 0.35 + (value(p, p.slot) - 52) * 0.012, 2, 10);
  });
}

/** Speelt één minuut (of één strafschop) en geeft de nieuwe gebeurtenissen terug. */
export function step(m: Match): MatchEvent[] {
  const from = m.events.length;
  if (m.phase === "done" || m.phase === "ht" || m.phase === "etb") return [];
  if (m.phase === "pre") {
    m.phase = "h1"; m.endAt = 45 + int(m, 0, 3);
    ev(m, "kickoff", [say(m, "start", { a: m.ref, t: m.home.name, o: m.away.name })]);
    return m.events.slice(from);
  }
  if (m.phase === "pens") { penKick(m); return m.events.slice(from); }
  m.minute++;
  open(m);
  if (m.minute >= m.endAt) {
    if (m.phase === "h1") { m.phase = "ht"; ev(m, "half", [`Rust. ${m.home.name} - ${m.away.name} ${m.score.join("-")}.`, verdict(m, true)]); }
    else {
      const win = m.knockout ? decide(m) : undefined;
      if (m.knockout && win === undefined) {
        if (m.phase === "h2") { m.phase = "etb"; ev(m, "extra", ["Nog geen winnaar. We gaan verlengen!"]); }
        else { m.phase = "pens"; m.pens = [0, 0]; m.penTaken = [0, 0]; ev(m, "extra", ["Strafschoppen! Dit is niets voor zwakke harten."]); }
      } else { m.winner = win; ev(m, "full", [`Het is voorbij. Einduitslag: ${m.home.name} - ${m.away.name} ${m.score.join("-")}.`, verdict(m, false)]); finish(m); }
    }
  }
  return m.events.slice(from);
}

/** Hervat na de rust of voor de verlenging. */
export function resume(m: Match) {
  if (m.phase === "ht") { m.phase = "h2"; m.minute = 45; m.endAt = 90 + int(m, 1, 4); ev(m, "kickoff", [say(m, "second", {})]); }
  else if (m.phase === "etb") { m.phase = "et"; m.minute = 90; m.endAt = 120; ev(m, "kickoff", ["De verlenging is begonnen. Dertig minuten extra."]); }
}

function penKick(m: Match) {
  const t = m.penTaken!, p = m.pens!;
  const i: 0 | 1 = t[0] <= t[1] ? 0 : 1;
  const s = i ? m.away : m.home, o = i ? m.home : m.away;
  const order = outfield(s).sort((a, b) => b.skill - a.skill);
  const sh = order[t[i] % order.length], k = keeper(o);
  const ok = chance(m, clamp(0.74 * (value(sh) / Math.max(20, value(k, k.slot))) ** 0.25 + s.set.penalty / 700 + (sh.char === "koel" ? 0.08 : 0), 0.4, 0.93));
  const out: Outcome = ok ? "goal" : pick(m, ["save", "save", "over", "post"] as const);
  t[i]++; if (ok) p[i]++;
  const v = { s: sh.name, k: k.name, t: s.name, o: o.name, v: "", a: "" };
  ev(m, "penkick", [`${sh.name} (${s.name}) legt de bal op de stip...`, chanceLines(m, "penalty", out, v)[3], `Stand in de serie: ${p[0]}-${p[1]}.`], {
    side: i, tail: 2, clock: "STR", scene: { kind: "penalty", outcome: out, side: i, seed: int(m, 1, 1e9), shooter: sh.name, keeper: k.name },
  });
  const left = [Math.max(0, 5 - t[0]), Math.max(0, 5 - t[1])];
  const done = t[0] >= 5 && t[1] >= 5 ? t[0] === t[1] && p[0] !== p[1] : p[0] > p[1] + left[1] || p[1] > p[0] + left[0];
  if (done) {
    m.winner = p[0] > p[1] ? 0 : 1;
    ev(m, "full", [`${(m.winner ? m.away : m.home).name} wint na strafschoppen!`], { clock: "EIND" });
    finish(m);
  }
}

/** Een samenvatting in één zin, bij rust of na afloop. */
function verdict(m: Match, half: boolean): string {
  const d = m.score[0] - m.score[1], w = d >= 0 ? m.home : m.away, l = d >= 0 ? m.away : m.home, v = { t: w.name, o: l.name };
  if (half) return say(m, !m.score[0] && !m.score[1] ? "half0" : Math.abs(d) >= 3 ? "halfBig" : "halfClose", v);
  return say(m, d === 0 ? "endDraw" : Math.abs(d) >= 3 ? "endBig" : "endClose", v);
}
/** Wat er tussendoor opvalt. Hangt af van de stand, het weer, de tegenstander en de spelers zelf. */
function chatter(m: Match, ph: number, s: Side) {
  const strong = ph > 0.5 ? m.home : m.away, dom = Math.abs(ph - 0.5) > 0.07;
  let t = dom ? strong : s; const tones: [Tone, number][] = [["even", dom ? 4 : 9]];
  if (dom) tones.push(["press", 6]);
  if (m.minute > 84) tones.push(["late", 14]);
  const city = (x: Side) => x.name.split(" ").pop();
  if (city(m.home) === city(m.away)) tones.push(["derby", 3]);
  if (m.weather === "wind" || m.weather === "kou") tones.push([m.weather, 2.5]);
  let who = someone(m, t);
  const diff = t === m.home ? m.score[0] - m.score[1] : m.score[1] - m.score[0];
  if (diff >= 2 && m.minute > 55) tones.push(["ahead", 4]); else if (diff < 0 && m.minute > 35) tones.push(["behind", 4]);
  // Spelers die opvallen, krijgen hun eigen zinnen.
  if (chance(m, 0.45)) {
    if (chance(m, 0.5)) { t = s; who = someone(m, s); }
    const own: Tone | undefined = who.con < 48 && m.minute > 60 ? "tired" : who.rating >= 7.3 ? "star" : who.rating <= 5.2 ? "poor" : who.age && who.age <= 19 ? "young" : who.age && who.age >= 33 ? "old" : undefined;
    if (own) tones.push([own, 12]);
  }
  const tone = weighted(m, tones, (x) => x[1])[0], o = t === m.home ? m.away : m.home;
  ev(m, "info", [infoLine(m, tone, { t: t.name, o: o.name, s: who.name, n: surname(who.name), l: who.age ?? 0 })], { side: t === m.home ? 0 : 1 });
}
/** Het publiek kiest een lieveling: wie goed speelt, heeft gescoord of gewoon geliefd is. */
function sing(m: Match) {
  const i: 0 | 1 = chance(m, 0.74) ? 0 : 1, t = i ? m.away : m.home, o = i ? m.home : m.away;
  const p = weighted(m, t.xi, (x) => Math.max(0.2, x.rating - 4.5) * (1 + x.goals * 2) * (x.slot === "A" || x.slot === "M" ? 1.5 : 1) * (0.5 + x.skill / 10));
  ev(m, "info", song(m, p, t.name, o.name), { side: i, song: true });
}

export function playOut(m: Match): Match {
  let guard = 0;
  while (m.phase !== "done" && guard++ < 400) { resume(m); step(m); }
  return m;
}
