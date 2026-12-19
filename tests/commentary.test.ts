import { describe, expect, it } from "vitest";
import * as E from "../src/engine";

function matches(n: number) {
  const out: E.Match[] = [];
  for (let i = 0; i < n; i++) {
    const g = E.createGame({ seed: i * 71 + 5, manager: "T", club: 2, winPoints: 2 });
    const m = E.startSlot(g).matches[0];
    if (i % 4 === 0) m.away.name = "Schiehaven Rotterdam";
    m.weather = (["mooi", "wind", "kou"] as const)[i % 3]; m.rng = i * 4099 + 1; m.knockout = i % 5 === 0;
    out.push(E.playOut(m));
  }
  return out;
}
describe("commentaar", () => {
  const ms = matches(250), texts = ms.flatMap((m) => m.events.flatMap((e) => e.lines));
  it("vult elke naam in", () => {
    for (const t of texts) { expect(t).not.toMatch(/[{}]|undefined|null|NaN/); expect(t).not.toMatch(/ {2}|^ | ,| \./); }
  });
  it("heeft ruim vierhonderd verschillende zinnen", () => { expect(E.countLines()).toBeGreaterThan(400); });
  it("zegt in één wedstrijd zelden twee keer hetzelfde", () => {
    let rep = 0, all = 0;
    for (const m of ms) { const l = m.events.flatMap((e) => (e.t === "info" ? e.lines : e.scene ? [e.lines[0], e.lines[3]] : [])); all += l.length; rep += l.length - new Set(l).size; }
    expect(rep / all).toBeLessThan(0.02);
  });
  it("zingt over spelers die op dat moment op het veld staan", () => {
    const songs = ms.flatMap((m) => m.events.filter((e) => e.song).map((e) => ({ m, e })));
    expect(songs.length / ms.length).toBeGreaterThan(1);
    for (const { m, e } of songs) {
      const s = e.side ? m.away : m.home, names = [...s.xi, ...s.off].map((p) => E.surname(p.name).toLowerCase()), l = e.lines.join(" ").toLowerCase();
      expect(names.some((n) => l.includes(n)) || l.includes(s.name.toLowerCase())).toBe(true);
    }
  });
  it("laat de afloop pas na de aanloop komen", () => { for (const m of ms) for (const e of m.events) if (e.scene) expect(e.lines.length - (e.tail ?? 1)).toBe(e.t === "penkick" ? 1 : 3); });
  it("noemt een hattrick alleen bij drie goals", () => {
    for (const m of ms) for (const e of m.events) if (e.lines.some((l) => l.startsWith("HATTRICK"))) expect(m.events.filter((x) => x.t === "goal" && x.min <= e.min && x.scene!.shooter === e.scene!.shooter && x.side === e.side).length).toBeGreaterThanOrEqual(3);
  });
});
