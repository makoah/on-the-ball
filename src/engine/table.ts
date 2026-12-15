import type { GameState } from "./types";

export interface Row { id: number; pl: number; w: number; d: number; l: number; gf: number; ga: number; pts: number; form: string }

export function table(g: GameState, div: 0 | 1, until = 99): Row[] {
  const rows = new Map<number, Row>(g.clubs.filter((c) => c.div === div).map((c) => [c.id, { id: c.id, pl: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: "" }]));
  g.fixtures[div].forEach((round, ix) => {
    if (ix > until) return;
    for (const f of round) {
      if (!f.s) continue;
      for (const [id, x, y] of [[f.h, f.s[0], f.s[1]], [f.a, f.s[1], f.s[0]]] as const) {
        const r = rows.get(id);
        if (!r) continue;
        r.pl++; r.gf += x; r.ga += y;
        if (x > y) { r.w++; r.pts += g.winPoints; r.form += "W"; }
        else if (x === y) { r.d++; r.pts++; r.form += "G"; }
        else { r.l++; r.form += "V"; }
      }
    }
  });
  const name = (id: number) => g.clubs[id].name;
  return [...rows.values()].sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || name(a.id).localeCompare(name(b.id)));
}
export const position = (g: GameState, club: number) => table(g, g.clubs[club].div).findIndex((r) => r.id === club) + 1;
export const teamName = (g: GameState, id: number) => (id >= 1000 ? g.foreign[id - 1000].name : g.clubs[id].name);
export const teamShort = (g: GameState, id: number) => (id >= 1000 ? g.foreign[id - 1000].short : g.clubs[id].short);

export function scorers(g: GameState, div: 0 | 1, n = 15) {
  return g.clubs.filter((c) => c.div === div).flatMap((c) => c.players.map((p) => ({ p, club: c }))).filter((x) => x.p.goals > 0)
    .sort((a, b) => b.p.goals - a.p.goals || a.p.apps - b.p.apps).slice(0, n);
}
