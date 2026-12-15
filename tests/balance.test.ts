import { describe, expect, it } from "vitest";
import * as E from "../src/engine";

// Draait seizoenen met een passieve manager en bewaakt dat het voetbal geloofwaardig blijft.
describe("balans", () => {
  it("levert geloofwaardige uitslagen en een haalbare begroting", () => {
    let goals = 0, n = 0, hw = 0, dr = 0, yel = 0, red = 0, inj = 0;
    const out: string[] = [];
    for (const club of [0, 8, 15, 18, 30]) {
      const g = E.createGame({ seed: 100 + club, manager: "B", club, winPoints: 2 });
      const m = g.managers[0], c = g.clubs[club], cash0 = c.cash;
      let guard = 0, sacked = false;
      while (!g.summary && guard++ < 80) {
        if (m.jobless) { sacked = true; m.jobless = undefined; m.board = 50; }
        if (c.ops!.sponsorOffers.length) E.signSponsor(c, 0);
        c.ops!.boards = 100;
        for (const x of m.inbox) if (x.event === "bid" && !x.answer) E.answer(g, m, x.id, 2);
        E.autoLineup(c);
        const s = E.startSlot(g);
        for (const x of s.matches) E.playOut(x);
        if (E.currentSlot(g).kind === "league") for (const x of s.matches) {
          n++; goals += x.score[0] + x.score[1]; if (x.score[0] > x.score[1]) hw++; if (x.score[0] === x.score[1]) dr++;
          for (const e of x.events) { if (e.t === "card") yel++; if (e.t === "red") red++; if (e.t === "injury") inj++; }
        }
        E.finishSlot(g, s.matches);
      }
      const t = E.table(g, 0), h = m.history[0];
      const con = c.players.reduce((s, p) => s + p.con, 0) / c.players.length, mor = c.players.reduce((s, p) => s + p.mor, 0) / c.players.length;
      out.push(`${c.name}: ${h.pos}e (doel ${c.ops!.goal}) kas ${cash0} -> ${Math.round(c.cash)} bestuur ${Math.round(m.board)} fans ${Math.round(c.fans)} con ${Math.round(con)} mor ${Math.round(mor)} ontslagen ${sacked} | kampioen ${g.clubs[t[0].id].name} ${t[0].pts}, laatste ${g.clubs[t[17].id].name} ${t[17].pts} | topscorer ${g.summary!.topscorer} | ${JSON.stringify(c.ops!.ledger)}`);
    }
    if (process.env.SHOW) process.stderr.write(out.join("\n") + "\n" + JSON.stringify({ goals: goals / n, hw: hw / n, dr: dr / n, yel: yel / n, red: red / n, inj: inj / n }) + "\n");
    expect(goals / n).toBeGreaterThan(2.4); expect(goals / n).toBeLessThan(3.6);
    expect(hw / n).toBeGreaterThan(0.38); expect(hw / n).toBeLessThan(0.58);
    expect(dr / n).toBeGreaterThan(0.17); expect(dr / n).toBeLessThan(0.33);
    expect(red / n).toBeLessThan(0.3);
  }, 60_000);
});
