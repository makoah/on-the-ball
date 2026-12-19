import { describe, expect, it } from "vitest";
import * as E from "../src/engine";
const game = (seed = 3) => E.createGame({ seed, manager: "T", club: 2, winPoints: 2 });
describe("opmerkingen van testspelers", () => {
  it("haalt een aanvaller van de bank bij de overstap van 4-4-2 naar 4-3-3", () => {
    for (let s = 1; s < 40; s++) {
      const g = game(s), c = g.clubs[2]; c.tactics.formation = "4-4-2"; E.autoLineup(c);
      const spits = c.players.filter((p) => p.pos === "A" && c.bench.includes(p.id)).sort((x, y) => E.value(y) - E.value(x))[0];
      c.tactics.formation = "4-3-3"; E.reflow(c);
      expect(c.xi).toContain(spits.id);
      const slots = E.slotsOf("4-3-3");
      c.xi.forEach((id, i) => expect(c.players.find((p) => p.id === id)!.pos).toBe(slots[i]));
      expect(c.bench.length).toBe(5); expect(c.bench.some((b) => c.xi.includes(b))).toBe(false);
    }
  });
  it("laat de opstelling de spelers volgen", () => {
    const g = game(), c = g.clubs[2]; c.tactics.formation = "4-4-2"; E.autoLineup(c);
    const m = c.xi.findIndex((id) => c.players.find((p) => p.id === id)!.pos === "M"), a = c.players.find((p) => p.pos === "A" && !c.xi.includes(p.id))!;
    c.bench = c.bench.map((x) => (x === a.id ? c.xi[m] : x)); c.xi[m] = a.id;
    expect(E.followPlayers(c)).toBe("4-3-3"); expect(c.xi).toContain(a.id); expect(E.lineupProblem(c)).toBeUndefined();
  });
  it("zet voor elke linie een vervanger op de bank, en kiest nooit een zwakkere elf", () => {
    for (let s = 1; s < 40; s++) {
      const g = game(s), c = g.clubs[2];
      const sum = () => { const sl = E.slotsOf(c.tactics.formation); return c.xi.reduce((t, id, i) => t + E.value(c.players.find((p) => p.id === id)!, sl[i]), 0); };
      E.autoLineup(c); const old = sum(); E.bestLineup(c);
      expect(sum()).toBeGreaterThanOrEqual(old - 1e-6);
      for (const k of ["K", "V", "M", "A"]) if (c.players.some((p) => p.pos === k && !c.xi.includes(p.id))) expect(c.bench.map((id) => c.players.find((p) => p.id === id)!.pos)).toContain(k);
    }
  });
  it("waarschuwt twee keer voor het sluiten van de markt", () => {
    const g = game(); for (let w = 26; w <= 34; w++) E.processWeek(g, w);
    expect(g.managers[0].inbox.filter((x) => /transfermarkt/.test(x.title)).length).toBe(2);
  });
  it("kan een speler kopen die niet op de lijst staat, en die is duurder", () => {
    const g = game(), m = g.managers[0], me = g.clubs[2]; me.cash = 1e9; let done = 0;
    for (const c of g.clubs.filter((x) => x.id !== 2).slice(0, 20)) {
      const p = c.players.find((x) => !g.market.some((e) => e.pid === x.id))!, size = c.players.length;
      let d = E.approach(g, m, p.id); expect(E.approach(g, m, p.id).ask).toBe(d.ask);
      if (d.stage === "off") continue;
      expect(d.ask).toBeGreaterThan(E.worth(p));
      d = E.bid(g, m, d, d.ask); expect(d.stage).toBe("player"); d = E.offerWage(g, m, d, d.wageAsk * 1.1, 3);
      if (me.players.length < 28 || d.stage === "done") { expect(d.stage).toBe("done"); expect(me.players).toContain(p); expect(c.players.length).toBeGreaterThanOrEqual(size - 1); done++; }
    }
    expect(done).toBeGreaterThan(3);
  });
  it("onthoudt een mislukt gesprek", () => {
    const g = game(), m = g.managers[0]; let n = 0;
    for (const p of g.clubs[5].players) { let d = E.approach(g, m, p.id); if (d.stage === "off") continue; while (d.stage === "club") d = E.bid(g, m, d, 1); E.hangUp(g, m, d); expect(E.approach(g, m, p.id).text).toMatch(/U weer/); n++; }
    expect(n).toBeGreaterThan(0);
  });
});
