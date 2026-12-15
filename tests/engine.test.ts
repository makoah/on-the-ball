import { describe, expect, it } from "vitest";
import * as E from "../src/engine";

const start = (seed = 1, club = 8) => E.createGame({ seed, manager: "Test", club, winPoints: 2 });

/** Een eenvoudige automatische manager: sponsor tekenen, opstelling maken, spelen. */
function turn(g: E.GameState) {
  const m = g.managers[0];
  if (m.jobless) E.changeClub(g, m.jobless[0]);
  const c = g.clubs[m.club];
  if (c.ops!.sponsorOffers.length) E.signSponsor(c, 0);
  c.ops!.boards = 100;
  for (const x of m.inbox) if (x.choices && !x.answer) E.answer(g, m, x.id, x.event === "bid" ? 2 : 0);
  if (E.currentSlot(g).week === 25) for (const p of c.players) if (p.contract === 1) { const t = E.openContract(g, m, p.id); E.offerContract(g, t, t.ask, 2); }
  E.autoLineup(c);
  const s = E.startSlot(g);
  expect(s.problem).toBeUndefined();
  E.finishSlot(g, s.matches);
}
function season(g: E.GameState) {
  let guard = 0;
  while (!g.summary && guard++ < 80) turn(g);
  expect(g.summary).toBeDefined();
}

describe("programma", () => {
  it("laat elke club 17 keer thuis en 17 keer uit spelen, tegen iedereen twee keer", () => {
    const g = start();
    for (const d of [0, 1] as const) {
      const ids = g.clubs.filter((c) => c.div === d).map((c) => c.id);
      expect(g.fixtures[d]).toHaveLength(34);
      for (const r of g.fixtures[d]) expect(new Set(r.flatMap((f) => [f.h, f.a])).size).toBe(18);
      for (const id of ids) {
        const home = g.fixtures[d].flat().filter((f) => f.h === id), away = g.fixtures[d].flat().filter((f) => f.a === id);
        expect(new Set(home.map((f) => f.a)).size).toBe(17);
        expect(new Set(away.map((f) => f.h)).size).toBe(17);
      }
    }
  });
});

describe("wedstrijd", () => {
  it("geeft met dezelfde seed precies dezelfde wedstrijd", () => {
    const run = () => { const g = start(7); const s = E.startSlot(g); return E.playOut(s.matches[0]); };
    expect(JSON.stringify(run())).toBe(JSON.stringify(run()));
  });
  it("blijft na opslaan en laden gelijk lopen", () => {
    const a = start(3); turn(a);
    const b = JSON.parse(JSON.stringify(a)) as E.GameState;
    turn(a); turn(b);
    expect(b).toEqual(JSON.parse(JSON.stringify(a)));
  });
  it("staat drie wissels toe en daarna niet meer", () => {
    const g = start(); const m = E.startSlot(g).matches[0];
    E.step(m);
    const s = m.home;
    for (let i = 0; i < 3; i++) expect(E.substitute(m, 0, s.xi[i + 1].id, s.bench[0].id)).toBeTruthy();
    expect(E.substitute(m, 0, s.xi[5].id, s.bench[0].id)).toBe(false);
    expect(s.xi).toHaveLength(11);
  });
  it("beslist elk bekerduel", () => {
    const g = start(11);
    for (let i = 0; i < 300; i++) {
      const m = E.startSlot(g).matches[0];
      m.knockout = true; m.first = i % 2 ? [1, 1] : undefined; m.rng = i * 991;
      E.playOut(m);
      expect(m.phase).toBe("done");
      expect([0, 1]).toContain(m.winner);
    }
  });
  it("telt uitdoelpunten dubbel bij gelijke stand over twee duels", () => {
    const m = { first: [1, 2], score: [2, 1] } as unknown as E.Match; // thuisploeg won uit 1 doelpunt, uitploeg 1
    expect(E.decide(m)).toBeUndefined();
    m.first = [0, 1]; m.score = [2, 1];
    expect(E.decide(m)).toBe(1);
  });
});

describe("onderhandelen", () => {
  it("koopt een speler en schrijft het geld af", () => {
    const g = start(5, 0); turn(g);
    const m = g.managers[0], me = g.clubs[m.club];
    const e = [...g.market].sort((a, b) => a.ask - b.ask)[0];
    const cash = me.cash, n = me.players.length;
    let d = E.openDeal(g, m, e);
    d = E.bid(g, m, d, d.ask); expect(d.stage).toBe("player");
    d = E.offerWage(g, m, d, d.wageAsk, 3); expect(d.stage).toBe("done");
    expect(me.cash).toBe(cash - d.fee);
    expect(me.players).toHaveLength(n + 1);
    expect(g.clubs[e.club].players.some((p) => p.id === e.pid)).toBe(false);
  });
  it("laat een belachelijk bod uitlopen op een verbroken gesprek", () => {
    const g = start(5, 0); turn(g);
    let d = E.openDeal(g, g.managers[0], g.market[0]);
    for (let i = 0; i < 3; i++) d = E.bid(g, g.managers[0], d, 1);
    expect(d.stage).toBe("off");
  });
});

describe("seizoenen", () => {
  it("speelt vijf seizoenen achter elkaar zonder kapotte gegevens", () => {
    const g = start(42);
    for (let y = 0; y < 5; y++) {
      season(g);
      for (const d of [0, 1] as const) { const t = E.table(g, d); expect(t).toHaveLength(18); expect(t.every((r) => r.pl === 34)).toBe(true); }
      expect(g.cup.winner).toBeDefined(); expect(g.euro.winner).toBeDefined();
      E.newSeason(g, y === 2 ? { club: 3 } : {});
      const ids = g.clubs.flatMap((c) => c.players.map((p) => p.id));
      expect(new Set(ids).size).toBe(ids.length);
      for (const c of g.clubs) {
        expect(c.players.length).toBeGreaterThanOrEqual(14); expect(Number.isFinite(c.cash)).toBe(true);
        for (const p of c.players) for (const v of [p.skill, p.form, p.con, p.mor, p.wage]) expect(Number.isFinite(v)).toBe(true);
      }
    }
    expect(JSON.stringify(g).length).toBeLessThan(900_000);
  }, 60_000);
});
