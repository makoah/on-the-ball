"use client";
import { useEffect, useState } from "react";
import {
  AGGR_NAMES, answer, approach, askSponsor, bestLineup, avgRating, bid, boardsWeekly, buildFac, buildStand, capacity, CHAR_INFO, CUP_ROUNDS, deadlineDate, doPR, EURO_ROUNDS, FAC, facCost, findPlayer, fit, followPlayers, FORMATIONS, goalText, hangUp,
  lineupProblem, load, loadWord, loanMax, marketOpen, moodWord, offerContract, offerWage, openContract, openDeal, PR_ACTIONS, reflow, scorers, setLoan, signSponsor, slotDate, slotsOf, slotLabel, standCost, STYLE_NAMES,
  table, teamName, TRAIN_INFO, tvWeekly, upkeep, value, worth, book, nextFor, type Cup, type Deal, type Facility, type Player, type Pos, type Talks, type TrainKind,
} from "../engine";
import { readSound, setSound, sfx, type Sound } from "../client/audio";
import { Bar, Board, Btn, Dark, dt, Face, fl, Shirt, shortName, status, Tag, useGame, Win } from "./ui";

const c1 = (n: number) => n.toFixed(1).replace(".", ",");

/* ---------- Selectie ---------- */
type Sort = "pos" | "skill" | "form" | "con" | "mor" | "wage" | "age" | "goals" | "rating";
export function Squad() {
  const { c, act, say } = useGame();
  const [sort, setSort] = useState<Sort>("pos"); const [sel, setSel] = useState<number | null>(null);
  const val = (p: Player) => ({ pos: -"KVMA".indexOf(p.pos) * 100 + p.skill, skill: p.skill, form: p.form, con: p.con, mor: p.mor, wage: p.wage, age: p.age, goals: p.goals, rating: avgRating(p) })[sort];
  const ps = [...c.players].sort((a, b) => val(b) - val(a));
  const p = c.players.find((x) => x.id === sel);
  const th = (k: Sort, label: string, n = false) => <th className={n ? "num" : ""} aria-sort={sort === k ? "descending" : undefined}><button className="link" onClick={() => setSort(k)} style={{ textDecoration: sort === k ? "underline" : "none" }}>{label}</button></th>;
  return (
    <Board title={`Selectie (${c.players.length})`}>
      {p && <PlayerCard key={p.id} p={p} onClose={() => setSel(null)} onList={() => { act(() => { p.listed = !p.listed; }); say(p.listed ? `${p.name} staat op de transferlijst.` : `${p.name} is van de lijst.`); }} />}
      <div className="scroll"><table>
        <thead><tr>{th("pos", "Pos")}<th>Naam</th>{th("age", "Lft", true)}{th("skill", "Vaardigheid", true)}{th("form", "Vorm", true)}{th("con", "Conditie")}{th("mor", "Moraal")}{th("goals", "Goals", true)}{th("rating", "Cijfer", true)}{th("wage", "Salaris", true)}<th className="num">Contract</th><th>Bijzonder</th></tr></thead>
        <tbody>{ps.map((x) => <tr key={x.id} className={sel === x.id ? "pick" : ""}><td><Tag p={x.pos} /></td><td style={{ whiteSpace: "nowrap" }}><button className="link" onClick={() => { setSel(x.id); window.scrollTo(0, 0); }}>{x.name}</button></td><td className="num">{x.age}</td><td className="num">{Math.round(x.skill)}</td><td className="num">{Math.round(x.form)}</td><td><Bar v={x.con} label="Conditie" /></td><td><Bar v={x.mor} label="Moraal" /></td><td className="num">{x.goals}</td><td className="num">{x.apps ? c1(avgRating(x)) : "-"}</td><td className="num">{fl(x.wage)}</td><td className="num">{x.contract} jr</td><td className="bad" style={{ whiteSpace: "nowrap" }}>{status(x)}{x.listed ? " Te koop" : ""}</td></tr>)}</tbody>
      </table></div>
    </Board>
  );
}
function PlayerCard({ p, onClose, onList }: { p: Player; onClose: () => void; onList: () => void }) {
  const { g, m, act } = useGame();
  const [t, setT] = useState<Talks | null>(null); const [wage, setWage] = useState(p.wage); const [years, setYears] = useState(2);
  return (
    <div className="box">
      <div className="row sp"><h3>{p.name}</h3><Btn className="small" onClick={onClose}>Sluiten</Btn></div>
      <p>{CHAR_INFO[p.char]}. {p.age} jaar. Marktwaarde ongeveer {fl(worth(p))}. Dit seizoen {p.apps} duels, {p.goals} goals, {p.assists} assists, {p.yel} keer geel.</p>
      {!t ? <div className="row"><Btn onClick={() => { const n = act(() => openContract(g, m, p.id)); setT(n); setWage(n.ask); }}>Praten over nieuw contract</Btn><Btn onClick={onList}>{p.listed ? "Van de transferlijst" : "Op de transferlijst"}</Btn></div> : (
        <div className="row" style={{ alignItems: "start", flexWrap: "nowrap" }}><Face mood={t.mood} seed={p.id} /><div className="col" style={{ flex: 1 }}>
          <p className="say">{t.text}</p>
          {!t.done && !t.off && <div className="row"><label className="field">Salaris per week<input type="number" min={0} step={50} value={wage} onChange={(e) => setWage(Number(e.target.value))} /></label><label className="field">Jaren<select value={years} onChange={(e) => setYears(Number(e.target.value))}>{[1, 2, 3, 4].map((y) => <option key={y}>{y}</option>)}</select></label><Btn className="go" onClick={() => setT(act(() => offerContract(g, t, wage, years)))}>Voorstellen</Btn></div>}
        </div></div>)}
    </div>
  );
}

/* ---------- Opstelling ---------- */
/** Sterkte per linie, zoals op het klembord: de som van de waardes gedeeld door tien. */
function dept(ps: { p: Player; s: Pos }[]) {
  const o = { K: 0, V: 0, M: 0, A: 0 };
  for (const { p, s } of ps) o[s] += value(p, s) / 10;
  const mor = ps.reduce((x, y) => x + y.p.mor, 0) / Math.max(1, ps.length) / 10;
  return { ...o, mor, sum: o.K + o.V + o.M + o.A };
}
export function Lineup() {
  const { g, c, act, say } = useGame();
  const [sel, setSel] = useState<number | null>(null);
  const t = c.tactics, slots = slotsOf(t.formation);
  const get = (id: number) => c.players.find((p) => p.id === id);
  const problem = lineupProblem(c);
  const told = (f?: string) => { if (f) say(`De opstelling is nu ${f}.`); };
  const swap = (id: number) => {
    if (sel === null) { setSel(id); return; }
    if (sel !== id) act(() => {
      const where = (x: number): [number[], number] | null => { let i = c.xi.indexOf(x); if (i >= 0) return [c.xi, i]; i = c.bench.indexOf(x); return i >= 0 ? [c.bench, i] : null; };
      const a = where(sel), b = where(id);
      if (a && b) { a[0][a[1]] = id; b[0][b[1]] = sel; } else if (a) a[0][a[1]] = id; else if (b) b[0][b[1]] = sel;
      // Komt er iemand in de elf, dan volgt de opstelling de spelers. Twee van plek wisselen op het veld verandert niets.
      if ((a?.[0] === c.xi) !== (b?.[0] === c.xi)) told(followPlayers(c));
    });
    setSel(null);
  };
  const toggle = (p: Player) => {
    if (sel !== null) { swap(p.id); return; }
    const i = c.xi.indexOf(p.id);
    if (i < 0 && !fit(p)) { say(`${p.name} kan niet spelen: ${status(p).toLowerCase()}.`); return; }
    if (i < 0 && !c.xi.some((x) => !get(x))) { say("Er staan er al elf. Klik eerst iemand weg, of klik op het veld op de man die hij moet vervangen."); return; }
    act(() => {
      if (i >= 0) { c.xi[i] = 0; return; }
      c.bench = c.bench.filter((x) => x !== p.id);
      const free = c.xi.map((x, k) => (get(x) ? -1 : k)).filter((k) => k >= 0);
      c.xi[free.find((k) => slots[k] === p.pos) ?? free[0]] = p.id;
      told(followPlayers(c));
    });
  };
  const bench = (p: Player) => act(() => {
    if (c.bench.includes(p.id)) c.bench = c.bench.filter((x) => x !== p.id);
    else if (c.bench.length >= 5) say("Er passen er maar vijf op de bank.");
    else c.bench.push(p.id);
  });
  const spot = (i: number) => {
    const p = get(c.xi[i]);
    if (!p) return <button key={i} className="pl out" onClick={() => setSel(null)}><span>Leeg</span></button>;
    return <button key={i} className={`pl ${sel === p.id ? "pick" : ""} ${fit(p) ? "" : "out"}`} onClick={() => swap(p.id)} title={p.name}><Shirt colors={slots[i] === "K" ? ["#e8d33f", "#222222"] : c.colors} size={36} /><span>{shortName(p.name)}</span><span>{Math.round(p.skill)}/{Math.round(p.form)}{p.pos !== slots[i] ? ` (${p.pos})` : ""}</span></button>;
  };
  const lines: [string, number[]][] = [["A", []], ["M", []], ["V", []], ["K", []]];
  slots.forEach((s, i) => lines.find((l) => l[0] === s)![1].push(i));
  const on = c.xi.map(get).filter((p): p is Player => !!p);
  const taker = (k: "penalty" | "freekick" | "captain", label: string) => <label className="field">{label}<select value={t[k] ?? ""} onChange={(e) => act(() => { t[k] = Number(e.target.value); })}>{!on.some((p) => p.id === t[k]) && <option value="">Kies een speler</option>}{on.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>;
  const next = nextFor(g, c.id), opp = next ? (next.h === c.id ? next.a : next.h) : undefined;
  const us = dept(c.xi.map((id, i) => ({ p: get(id)!, s: slots[i] })).filter((x) => x.p));
  const them = opp === undefined ? null : opp >= 1000
    ? (() => { const v = (g.foreign[opp - 1000].str * 8 + 12) * 0.094; return { K: v, V: v * 4, M: v * 4, A: v * 2, mor: 6, sum: v * 11 }; })()
    : (() => { const o = g.clubs[opp], sl = slotsOf(o.tactics.formation); return dept(o.xi.map((id, i) => ({ p: o.players.find((p) => p.id === id)!, s: sl[i] })).filter((x) => x.p)); })();
  const strength = (n: string, d: ReturnType<typeof dept> | null) => d && <table className="str"><caption>{n}</caption><tbody>{([["Keeper", d.K], ["Verdediging", d.V], ["Middenveld", d.M], ["Aanval", d.A], ["Moraal", d.mor]] as [string, number][]).map(([l, v]) => <tr key={l}><td>{l}</td><td className="num">{c1(v)}</td></tr>)}<tr className="tot"><td>Totaal</td><td className="num">{c1(d.sum)}</td></tr></tbody></table>;
  const group = { K: "K", V: "V", M: "M", A: "A" } as const;
  return (
    <Board title={next ? `${teamName(g, next.h)} - ${teamName(g, next.a)}` : "Opstelling en tactiek"} right={<Btn className="small" onClick={() => { act(() => bestLineup(c)); setSel(null); say(`De assistent kiest ${t.formation}, met de beste spelers op hun eigen plek.`); }}>Laat de assistent kiezen</Btn>}>
      <p className={problem ? "bad" : "muted"}>{problem ?? (sel ? `${get(sel)?.name} gekozen. Klik op de speler met wie hij van plek moet wisselen.` : "Klik op een naam om hem op te stellen of weg te halen. B zet hem op de bank.")}</p>
      <div className="sheet">
        <div className="scroll"><table className="roster"><thead><tr><th /><th>Speler</th><th className="num">Lft</th><th className="num">Vh</th><th className="num">Vorm</th><th className="num">Waarde</th><th>Conditie</th><th>Bank</th></tr></thead>
          {(Object.keys(group) as Pos[]).map((k) => <tbody key={k}>{c.players.filter((p) => p.pos === k).sort((a, b) => value(b) - value(a)).map((p, i, all) => { const inn = c.xi.includes(p.id); return (
            <tr key={p.id}>{i === 0 && <th rowSpan={all.length} scope="rowgroup" className="grp">{k}</th>}
              <td className={`nm ${inn ? "in" : ""} ${sel === p.id ? "sel" : ""}`}><button aria-pressed={inn} onClick={() => toggle(p)}>{p.name}{status(p) && <span className="bad"> {p.inj ? "gebl." : p.sus ? "gesch." : "moe"}</span>}</button></td>
              <td className="num">{p.age}</td><td className="num">{Math.round(p.skill)}</td><td className={`num ${p.form < 8 ? "bad" : p.form > 13 ? "good" : ""}`}>{Math.round(p.form)}</td><td className="num">{c1(value(p) / 10)}</td><td><Bar v={p.con} label="Conditie" /></td>
              <td><button className={`bk ${c.bench.includes(p.id) ? "on" : ""}`} disabled={inn} aria-pressed={c.bench.includes(p.id)} aria-label={`${p.name} op de bank`} onClick={() => bench(p)}>B</button></td></tr>); })}</tbody>)}
        </table><p className="count">Opgesteld: {on.length} &nbsp; Bank: {c.bench.length}</p></div>
        <div className="strs">{strength("Wij", us)}{strength(opp === undefined ? "" : teamName(g, opp), them)}</div>
      </div>
      <div className="grid2">
        <div className="field11">{lines.map(([k, ix]) => <div className="line" key={k}>{ix.map((i) => spot(i))}</div>)}</div>
        <div className="box"><h3>Speelplan</h3>
          <label className="field">Opstelling<select value={t.formation} onChange={(e) => { act(() => { t.formation = e.target.value; reflow(c); }); setSel(null); }}>{FORMATIONS.map((f) => <option key={f}>{f}</option>)}</select></label>
          <label className="field">Speelwijze: {STYLE_NAMES[t.style + 2]}<input type="range" min={-2} max={2} value={t.style} onChange={(e) => act(() => { t.style = Number(e.target.value); })} /></label>
          <label className="field">Inzet: {AGGR_NAMES[t.aggr]}<input type="range" min={0} max={4} value={t.aggr} onChange={(e) => act(() => { t.aggr = Number(e.target.value); })} /></label>
          <label className="row"><input type="checkbox" checked={t.trap} onChange={(e) => act(() => { t.trap = e.target.checked; })} />Buitenspelval (geoefend: {Math.round(c.ops!.set.offside)}%)</label>
          <label className="row"><input type="checkbox" checked={t.counter} onChange={(e) => act(() => { t.counter = e.target.checked; })} />Loeren op de counter</label>
          {taker("captain", "Aanvoerder")}{taker("penalty", "Strafschoppen")}{taker("freekick", "Vrije trappen")}
        </div>
      </div>
    </Board>
  );
}

/* ---------- Training ---------- */
export function Training() {
  const { g, c, act, say } = useGame();
  const o = c.ops!, l = load(o.training), kinds = Object.keys(TRAIN_INFO) as TrainKind[];
  const pre = g.slots[g.slotIx].week <= 4;
  const camp = (cost: number, con: number, mor: number, form: number, text: string) => { if (c.cash < cost) return say("Daar is geen geld voor."); act(() => { book(c, "Overig", -cost); o.campDone = true; for (const p of c.players) { p.con = Math.min(100, p.con + con); p.mor = Math.min(100, p.mor + mor); p.form = Math.min(20, p.form + form); } }); say(text); };
  return (
    <Board title="Training" right={<span>Belasting: {loadWord(l)}</span>}>
      <p className="muted">Twee trainingen per dag. De hele week herhaalt zich tot je iets verandert.</p>
      <div className="week">{["Maandag", "Dinsdag", "Woensdag", "Donderdag", "Vrijdag"].map((d, i) => <div key={d}><b>{d}</b>{[0, 1].map((k) => { const ix = i * 2 + k; return <select key={k} aria-label={`${d} ${k ? "middag" : "ochtend"}`} value={o.training[ix]} onChange={(e) => act(() => { o.training[ix] = e.target.value as TrainKind; })}>{kinds.map((x) => <option key={x} value={x}>{TRAIN_INFO[x].label}</option>)}</select>; })}</div>)}</div>
      <div className="grid2">
        <div className="box"><h3>Geoefend</h3><table><tbody>{([["corner", "Hoekschoppen"], ["freekick", "Vrije trappen"], ["penalty", "Strafschoppen"], ["offside", "Buitenspelval"], ["gym", "Lenigheid"]] as const).map(([k, n]) => <tr key={k}><td>{n}</td><td><Bar v={o.set[k]} label={n} /></td><td className="num">{Math.round(o.set[k])}%</td></tr>)}</tbody></table><p className="muted">Wat je niet oefent, zakt langzaam weg.</p></div>
        <div className="box"><h3>Wat doet wat?</h3><table><tbody>{kinds.map((k) => <tr key={k}><td style={{ whiteSpace: "nowrap" }}>{TRAIN_INFO[k].label}</td><td>{TRAIN_INFO[k].info}</td></tr>)}</tbody></table></div>
      </div>
      {pre && <div className="box"><h3>Trainingskamp</h3>{o.campDone ? <p>Jullie zijn al op kamp geweest. Iemand mist nog een sok.</p> : <><p>Voor de competitie begint kun je één keer op kamp.</p><div className="row"><Btn onClick={() => camp(8000, 10, 4, 0.5, "Kamperen op de Veluwe. Het regende, maar de barbecue was gezellig.")}>Veluwe ({fl(8000)})</Btn><Btn onClick={() => camp(35000, 16, 2, 1, "Bergen op, bergen af. Iedereen is topfit en niemand wil ooit nog een berg zien.")}>Oostenrijk ({fl(35000)})</Btn><Btn onClick={() => camp(75000, 8, 14, 2.5, "Zon, zee en af en toe een bal. De sfeer is geweldig.")}>Spaanse kust ({fl(75000)})</Btn></div></>}</div>}
    </Board>
  );
}

/* ---------- Transfers ---------- */
export function Transfers() {
  const { g, m, c, act } = useGame();
  const [deal, setDeal] = useState<Deal | null>(null); const [amt, setAmt] = useState(0); const [years, setYears] = useState(3); const [pos, setPos] = useState(""); const [from, setFrom] = useState(-1);
  const list = g.market.map((e) => ({ e, f: findPlayer(g, e.pid) })).filter((x) => x.f && (!pos || x.f.p.pos === pos)).sort((a, b) => b.f!.p.skill - a.f!.p.skill);
  const dp = deal && findPlayer(g, deal.pid)?.p;
  const upd = (d: Deal) => { setDeal(d); if (d.stage === "player" && deal?.stage === "club") setAmt(d.wageAsk); if (d.stage === "done") sfx.cash(); };
  return (
    <Win title="Transfermarkt" right={<span>In kas: {fl(c.cash)}</span>}>
      {deal && dp && (
        <div className="box"><h3>{dp.name} <span className="muted">({dp.pos}, {dp.age} jaar, vaardigheid {Math.round(dp.skill)})</span></h3>
          <div className="row" style={{ alignItems: "start", flexWrap: "nowrap" }}><Face mood={deal.mood} seed={deal.stage === "club" ? deal.club * 7 + 3 : deal.pid} /><div className="col" style={{ flex: 1 }}>
            <p className="say">{deal.text}</p><p className="muted">Stemming: {moodWord(deal.mood)}</p>
            {deal.stage === "club" && <div className="row"><label className="field">Jouw bod in guldens<input type="number" min={0} step={5000} value={amt} onChange={(e) => setAmt(Number(e.target.value))} /></label><Btn className="go" onClick={() => upd(act(() => bid(g, m, deal, amt)))}>Bieden</Btn></div>}
            {deal.stage === "player" && <div className="row"><label className="field">Salaris per week<input type="number" min={0} step={50} value={amt} onChange={(e) => setAmt(Number(e.target.value))} /></label><label className="field">Jaren<select value={years} onChange={(e) => setYears(Number(e.target.value))}>{[1, 2, 3, 4].map((y) => <option key={y}>{y}</option>)}</select></label><Btn className="go" onClick={() => upd(act(() => offerWage(g, m, deal, amt, years)))}>Voorstellen</Btn></div>}
            <div><Btn className="small" onClick={() => { if (deal.stage === "off") act(() => hangUp(g, m, deal)); setDeal(null); }}>{deal.stage === "done" || deal.stage === "off" ? "Sluiten" : "Ophangen"}</Btn></div>
          </div></div>
        </div>
      )}
      {marketOpen(g) && <p className={g.slots[g.slotIx].week > 28 ? "bad" : "muted"}>De markt sluit na {dt(deadlineDate(g))}. Daarna kun je tot de zomer niet meer kopen of verkopen.</p>}
      {!marketOpen(g) ? <><p>De markt is dicht. De transferperiode eindigde op {dt(deadlineDate(g))}. In de zomer, aan het begin van het nieuwe seizoen, kun je weer kopen en verkopen.</p><p className="muted">Wat nu nog wel kan: aflopende contracten verlengen bij Selectie. Doe dat voor het einde van het seizoen, anders vertrekt zo'n speler gratis.</p></> : <>
        <div className="box"><h3>Zelf een club bellen</h3><p>Je mag ook vragen naar een speler die niet op de lijst staat. Zijn club hoeft hem niet kwijt, dus dat kost meer.</p>
          <label className="field">Club<select value={from} onChange={(e) => setFrom(Number(e.target.value))}><option value={-1}>Kies een club</option>{[0, 1].map((d) => <optgroup key={d} label={d ? "Eerste Divisie" : "Eredivisie"}>{g.clubs.filter((k) => k.div === d && k.id !== c.id && !k.ops).sort((a, b) => a.name.localeCompare(b.name)).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</optgroup>)}</select></label>
          {from >= 0 && <div className="scroll"><table><thead><tr><th>Pos</th><th>Naam</th><th className="num">Lft</th><th className="num">Vaardigheid</th><th className="num">Vorm</th><th className="num">Marktwaarde</th><th /></tr></thead><tbody>{g.clubs[from].players.filter((p) => !pos || p.pos === pos).sort((a, b) => "KVMA".indexOf(a.pos) - "KVMA".indexOf(b.pos) || b.skill - a.skill).map((p) => { const on = g.market.find((e) => e.pid === p.id); return <tr key={p.id}><td><Tag p={p.pos} /></td><td>{p.name}{p.inj ? <span className="bad"> geblesseerd</span> : null}</td><td className="num">{p.age}</td><td className="num">{Math.round(p.skill)}</td><td className="num">{Math.round(p.form)}</td><td className="num">{fl(worth(p))}</td><td><Btn className="small" onClick={() => { const d = act(() => (on ? openDeal(g, m, on) : approach(g, m, p.id))); setDeal(d); setAmt(d.ask); window.scrollTo(0, 0); }}>{on ? "Bellen (staat op de lijst)" : "Bellen"}</Btn></td></tr>; })}</tbody></table></div>}
        </div>
        <h3>Te koop</h3>
        <div className="row sp"><div className="seg" role="group" aria-label="Positie">{[["", "Alles"], ["K", "Keepers"], ["V", "Verdedigers"], ["M", "Middenvelders"], ["A", "Aanvallers"]].map(([k, n]) => <Btn key={k} aria-pressed={pos === k} onClick={() => setPos(k)}>{n}</Btn>)}</div></div>
        {list.length === 0 ? <p>Niemand op de lijst. Kijk volgende week nog eens.</p> : <div className="scroll"><table><thead><tr><th>Pos</th><th>Naam</th><th className="num">Lft</th><th className="num">Vaardigheid</th><th className="num">Vorm</th><th>Club</th><th className="num">Vraagprijs</th><th /></tr></thead><tbody>{list.map(({ e, f }) => <tr key={e.pid}><td><Tag p={f!.p.pos} /></td><td>{f!.p.name}{f!.p.inj ? <span className="bad"> geblesseerd</span> : null}</td><td className="num">{f!.p.age}</td><td className="num">{Math.round(f!.p.skill)}</td><td className="num">{Math.round(f!.p.form)}</td><td>{f!.c.name}</td><td className="num">{fl(e.ask)}</td><td><Btn className="small" onClick={() => { setDeal(act(() => openDeal(g, m, e))); setAmt(e.ask); window.scrollTo(0, 0); }}>Bellen</Btn></td></tr>)}</tbody></table></div>}
        <p className="muted">Zelf iemand verkopen? Zet hem bij Selectie op de transferlijst. Biedingen komen in je postvak.</p></>}
    </Win>
  );
}

/* ---------- Financiën ---------- */
export function Finance() {
  const { g, m, c, act, say } = useGame();
  const o = c.ops!, led = Object.entries(o.ledger).sort((a, b) => b[1] - a[1]), wages = c.players.reduce((s, p) => s + p.wage, 0);
  const weekIn = tvWeekly(c) + (o.sponsor?.weekly ?? 0) + Math.round(boardsWeekly(c) * (o.boards / 100));
  const h = o.cashHistory, lo = Math.min(0, ...h), hi = Math.max(1, ...h);
  const pts = h.map((v, i) => `${(i / Math.max(1, h.length - 1)) * 300},${70 - ((v - lo) / (hi - lo)) * 66}`).join(" ");
  const [word, setWord] = useState("");
  return (
    <Dark title="Financiën" right={<span>In kas: {fl(c.cash)}</span>}>
      {!o.sponsor && <div className="box"><h3>Shirtsponsor zoeken</h3>{word && <p className="say">{word}</p>}<div className="grid2">{o.sponsorOffers.map((s, i) => <div key={s.name} className="box" style={{ opacity: s.gone ? 0.5 : 1 }}><div className="row" style={{ flexWrap: "nowrap" }}><Face mood={s.gone ? 0 : s.mood} seed={s.name.length * 5 + i} /><h3>{s.name}</h3></div><p>{fl(s.weekly)} per week<br />{fl(s.perWin)} per overwinning<br />{fl(s.title)} bij het kampioenschap<br />{s.years} {s.years === 1 ? "seizoen" : "seizoenen"}</p><div className="row"><Btn disabled={s.gone} onClick={() => setWord(`${s.name}: ${act(() => askSponsor(g, c, i))}`)}>Meer vragen</Btn><Btn className="go" disabled={s.gone} onClick={() => { act(() => signSponsor(c, i)); sfx.cash(); say(`${s.name} staat op het shirt.`); }}>Tekenen</Btn></div></div>)}</div>{o.sponsorOffers.every((s) => s.gone) && <p className="bad">Je hebt ze allemaal weggejaagd. Volgend seizoen zijn er nieuwe sponsors.</p>}</div>}
      <div className="grid2">
        <div className="col"><div className="box"><h3>Dit seizoen</h3>{led.length ? <table><tbody>{led.map(([k, v]) => <tr key={k}><td>{k}</td><td className={`num ${v < 0 ? "bad" : "good"}`}>{fl(v)}</td></tr>)}<tr style={{ borderTop: "2px solid" }}><td>Resultaat</td><td className="num">{fl(led.reduce((s, x) => s + x[1], 0))}</td></tr></tbody></table> : <p className="muted">Nog niets geboekt.</p>}
          {h.length > 2 && <figure style={{ margin: 0 }}><svg viewBox="0 0 300 72" role="img" aria-label="Verloop van de kas per week" style={{ width: "100%", background: "#e6f0d8", border: "1px solid var(--donker)" }}><line x1="0" x2="300" y1={70 + (lo / (hi - lo)) * 66} y2={70 + (lo / (hi - lo)) * 66} stroke="#b5231f" strokeDasharray="4 3" /><polyline points={pts} fill="none" stroke="#17703a" strokeWidth="2" /></svg><figcaption className="muted">De kas per week</figcaption></figure>}
        </div>
          <div className="box"><h3>Lening: {fl(o.loan)}</h3><p className="muted">Maximaal {fl(loanMax(c))}, ongeveer 11% rente per jaar.</p><div className="row">{[100000, 500000].map((x) => <Btn key={x} disabled={o.loan + x > loanMax(c)} onClick={() => act(() => setLoan(c, o.loan + x))}>Leen {fl(x)}</Btn>)}<Btn disabled={!o.loan} onClick={() => { const e = act(() => setLoan(c, o.loan - Math.min(o.loan, Math.max(0, c.cash)))); if (e) say(e); }}>Aflossen</Btn></div></div>
          <div className="box"><h3>Goede sier maken</h3><p>Populariteit: <Bar v={c.fans} label="Populariteit" /></p>{PR_ACTIONS.map((a, i) => <Btn key={a.label} onClick={() => say(act(() => doPR(g, m, i)))}>{a.label} ({fl(a.cost)})</Btn>)}</div>
        </div>
        <div className="col">
          <div className="box"><h3>Elke week</h3><table><tbody><tr><td>Vaste inkomsten</td><td className="num good">{fl(weekIn)}</td></tr><tr><td>Salarissen</td><td className="num bad">{fl(-wages)}</td></tr><tr><td>Onderhoud</td><td className="num bad">{fl(-upkeep(o))}</td></tr></tbody></table><p className="muted">Recettes komen erbij na elke thuiswedstrijd.</p>{o.sponsor && <p>Shirtsponsor: {o.sponsor.name}, nog {o.sponsor.years} {o.sponsor.years === 1 ? "seizoen" : "seizoenen"}.</p>}</div>
          <div className="box"><h3>Toegangsprijzen</h3><label className="field">Staanplaats: {fl(o.priceStand)}<input type="range" min={5} max={40} value={o.priceStand} onChange={(e) => act(() => { o.priceStand = Number(e.target.value); })} /></label><label className="field">Zitplaats: {fl(o.priceSeat)}<input type="range" min={10} max={80} value={o.priceSeat} onChange={(e) => act(() => { o.priceSeat = Number(e.target.value); })} /></label></div>
          <div className="box"><h3>Reclameborden</h3>{o.boards ? <p>Alle borden zijn verkocht voor {fl(boardsWeekly(c))} per week.</p> : <><p>De borden langs het veld zijn leeg. Een middagje bellen levert {fl(boardsWeekly(c))} per week op.</p><div><Btn onClick={() => { act(() => { o.boards = 100; }); say("Alle borden zijn vol. Zelfs de slager doet mee."); }}>Borden verkopen</Btn></div></>}</div>
        </div>
      </div>
    </Dark>
  );
}

/* ---------- Stadion ---------- */
export function Stadium() {
  const { c, act, say } = useGame();
  const o = c.ops!;
  const run = (f: () => string | undefined, ok: string) => { const e = act(f); say(e ?? ok); };
  return (
    <Dark title={c.ground} right={<span>{capacity(o).toLocaleString("nl-NL")} plaatsen</span>}>
      <StadiumPlan />
      {o.builds.length > 0 && <div className="box"><h3>In aanbouw</h3>{o.builds.map((b, i) => <p key={i}>{b.label}, nog {b.weeks} {b.weeks === 1 ? "week" : "weken"}</p>)}</div>}
      <div className="grid2">{o.stands.map((s, i) => <div key={s.name} className="box"><h3>{s.name}</h3><p>{s.seat.toLocaleString("nl-NL")} zitplaatsen, {s.stand.toLocaleString("nl-NL")} staanplaatsen</p><div className="row"><Btn onClick={() => run(() => buildStand(c, i, 1000, 0), "De heipalen gaan de grond in.")}>+1.000 zitplaatsen ({fl(standCost(1000, 0))})</Btn><Btn onClick={() => run(() => buildStand(c, i, 0, 1000), "De betonmolen draait.")}>+1.000 staanplaatsen ({fl(standCost(0, 1000))})</Btn></div></div>)}</div>
      <div className="box"><h3>Het complex</h3><div className="scroll"><table><tbody>{(Object.keys(FAC) as Facility[]).map((f) => <tr key={f}><td style={{ whiteSpace: "nowrap" }}>{FAC[f].label}</td><td aria-label={`Niveau ${o.fac[f]} van 5`}>{"■".repeat(o.fac[f])}{"□".repeat(5 - o.fac[f])}</td><td>{FAC[f].info}</td><td className="num">{o.fac[f] < 5 ? <Btn className="small" onClick={() => run(() => buildFac(c, f), "De aannemer begint maandag.")}>Verbeteren ({fl(facCost(o.fac[f]))})</Btn> : "Top"}</td></tr>)}</tbody></table></div></div>
    </Dark>
  );
}
function StadiumPlan() {
  const { c } = useGame(), o = c.ops!, GOLD = "#ffd84a";
  // Elk blokje is een stuk tribune van ongeveer 100 plaatsen. Zitplaatsen liggen het dichtst bij het veld.
  const PER = 100, out: React.ReactNode[] = [];
  o.stands.forEach((st, k) => {
    const long = k % 2 === 0, cols = long ? 16 : 10, total = Math.round((st.seat + st.stand) / PER), seats = Math.round(st.seat / PER), busy = o.builds.filter((b) => b.stand === k).reduce((n, b) => n + Math.round(((b.addSeat ?? 0) + (b.addStand ?? 0)) / PER), 0);
    for (let n = 0; n < total + busy; n++) {
      const row = Math.floor(n / cols), col = n % cols, inner = 11, w = (long ? 200 : 124) / cols, sp = 1 + row * 0.055, x = ((col + 0.5) / cols - 0.5) * (long ? 200 : 124) * sp, d = (long ? 78 : 118) + row * inner;
      const fill = n >= total ? GOLD : n < seats ? "#58d0f0" : "#e8402c";
      const a = [[-w * sp / 2, 0], [w * sp / 2, 0], [w * (sp + 0.05) / 2, inner - 2], [-w * (sp + 0.05) / 2, inner - 2]].map(([p, q]) => { const u = x + p * 0.94, v = d + q; return (k === 0 ? [u, -v] : k === 2 ? [u, v] : k === 1 ? [-v, u] : [v, u]).map((z) => z.toFixed(1)).join(); }).join(" ");
      out.push(<polygon key={`${k}-${n}`} points={a} fill={fill} />);
    }
  });
  return (
    <figure className="plan"><svg viewBox="-235 -165 470 330" role="img" aria-label="Plattegrond van het stadion">
      <rect x="-104" y="-66" width="208" height="132" fill="#8d9199" rx="10" /><rect x="-96" y="-60" width="192" height="120" fill="#4f9a2f" />
      {[0, 2, 4, 6].map((i) => <rect key={i} x={-96 + i * 27.4} y="-60" width="27.4" height="120" fill="#458c28" />)}
      <g fill="none" stroke="#f4f8ee" strokeWidth="1.5"><rect x="-90" y="-54" width="180" height="108" /><path d="M0-54v108M-90-26h24v52h-24M90-26H66v52h24" /><circle r="16" /></g>{out}
    </svg><figcaption><span><i style={{ background: "#58d0f0" }} />Zitplaatsen</span><span><i style={{ background: "#e8402c" }} />Staanplaatsen</span><span><i style={{ background: GOLD }} />In aanbouw</span></figcaption></figure>
  );
}

/* ---------- Teletekst ---------- */
export function Teletext() {
  const { g, c } = useGame();
  const [page, setPage] = useState(819); const [div, setDiv] = useState<0 | 1>(c.div);
  const [clock, setClock] = useState("");
  useEffect(() => { const f = () => setClock(new Date().toLocaleTimeString("nl-NL")); f(); const i = setInterval(f, 1000); return () => clearInterval(i); }, []);
  const last = g.fixtures[div].reduce((r, x, i) => (x[0].s ? i : r), -1);
  const [round, setRound] = useState<number | null>(null);
  const rd = round ?? Math.max(0, last);
  const pages: [number, string, string][] = [[819, "Stand", "r"], [818, "Uitslagen", "gr"], [820, "Topscorers", "y"], [821, "Elftal van de week", "c"], [830, "Beker", "r"], [840, "Europa", "gr"]];
  const league = div ? "Eerste Divisie" : "Eredivisie";
  const title = { 819: `Stand ${league}`, 818: `${league}, ronde ${rd + 1}`, 820: `Topscorers ${league}`, 821: "Elftal van de week", 830: g.cup.name, 840: g.euro.name }[page];
  return (
    <section className="ttx">
      <div className="h"><span className="gr">{page}</span><span>AFTRAP-TEKST {page}</span><span className="y">{clock}</span></div>
      <h2>{title}</h2>
      {page === 819 && <div className="scroll"><table><thead><tr><th className="num">#</th><th>Club</th><th className="num">G</th><th className="num">W</th><th className="num">G</th><th className="num">V</th><th className="num">P</th><th className="num">Saldo</th><th>Laatste 5</th></tr></thead><tbody>{table(g, div).map((r, i) => <tr key={r.id} className={`${r.id === c.id ? "me" : ""} ${(div ? i === 1 : i === 3 || i === 15) ? "cut" : ""}`}><td className="num">{i + 1}</td><td>{g.clubs[r.id].name}</td><td className="num">{r.pl}</td><td className="num">{r.w}</td><td className="num">{r.d}</td><td className="num">{r.l}</td><td className="num y">{r.pts}</td><td className="num">{r.gf}-{r.ga}</td><td>{r.form.slice(-5)}</td></tr>)}</tbody></table><p className="c" style={{ marginTop: 8 }}>{div ? "De eerste twee promoveren." : "De eerste drie en de bekerwinnaar spelen Europees. De laatste twee degraderen."}</p></div>}
      {page === 818 && <><table><tbody>{g.fixtures[div][rd].map((f) => <tr key={f.h} className={f.h === c.id || f.a === c.id ? "me" : ""}><td>{g.clubs[f.h].name}</td><td>{g.clubs[f.a].name}</td><td className="num y">{f.s ? f.s.join("-") : "-"}</td></tr>)}</tbody></table><div className="keys"><button className="c" disabled={rd === 0} onClick={() => setRound(rd - 1)}>Vorige ronde</button><button className="c" disabled={rd === 33} onClick={() => setRound(rd + 1)}>Volgende ronde</button></div></>}
      {page === 820 && (scorers(g, div).length ? <table><tbody>{scorers(g, div).map(({ p, club }) => <tr key={p.id} className={club.id === c.id ? "me" : ""}><td>{p.name}</td><td className="c">{club.name}</td><td className="num y">{p.goals}</td></tr>)}</tbody></table> : <p>Nog geen doelpunten gemaakt.</p>)}
      {page === 821 && (g.teamOfWeek.length ? <table><tbody>{g.teamOfWeek.map((p) => <tr key={p.pid} className={p.club === c.name ? "me" : ""}><td className="c">{p.pos}</td><td>{p.name}</td><td>{p.club}</td><td className="num y">{c1(p.rating)}</td></tr>)}</tbody></table> : <p>Komt na de eerste speelronde.</p>)}
      {page === 830 && <CupPage cup={g.cup} names={CUP_ROUNDS} />}{page === 840 && <CupPage cup={g.euro} names={EURO_ROUNDS} />}
      <div className="keys">{pages.map(([n, l, k]) => <button key={n} className={k} aria-current={page === n || undefined} onClick={() => { setPage(n); sfx.click(); }}>{l} {n}</button>)}{page <= 820 && <button onClick={() => { setDiv(div ? 0 : 1); setRound(null); }}>Naar {div ? "Eredivisie" : "Eerste Divisie"}</button>}</div>
    </section>
  );
}
function CupPage({ cup, names }: { cup: Cup; names: string[] }) {
  const { g, c } = useGame();
  const rounds = [...(cup.ties.length ? [{ name: names[cup.round], ties: cup.ties }] : []), ...[...cup.log].reverse()];
  return <>{cup.winner !== undefined && <p className="y">Winnaar: {teamName(g, cup.winner)}</p>}{rounds.slice(0, 3).map((r) => <div key={r.name}><p className="c" style={{ marginTop: 8 }}>{r.name}</p><table><tbody>{r.ties.map((t) => <tr key={t.a} className={t.a === c.id || t.b === c.id ? "me" : ""}><td className={t.winner === t.a ? "gr" : ""}>{teamName(g, t.a)}</td><td className={t.winner === t.b ? "gr" : ""}>{teamName(g, t.b)}</td><td className="num y">{t.leg1?.join("-") ?? "-"}{t.leg2 ? `  ${t.leg2.join("-")}` : ""}{t.pens ? ` (str. ${t.pens.join("-")})` : ""}</td></tr>)}</tbody></table></div>)}</>;
}

/* ---------- Programma ---------- */
export function Programme() {
  const { g, c } = useGame();
  return (
    <Board title="Programma"><div className="scroll"><table><thead><tr><th>Datum</th><th>Wedstrijd</th><th /><th className="num">Uitslag</th></tr></thead><tbody>{g.slots.filter((s) => s.kind !== "end").map((s, i) => {
      let h: number | undefined, a: number | undefined, res = "", me = -1;
      if (s.kind === "league") { const f = g.fixtures[c.div][s.round].find((x) => x.h === c.id || x.a === c.id)!; h = f.h; a = f.a; if (f.s) { res = f.s.join("-"); me = h === c.id ? 0 : 1; me = Math.sign(f.s[me] - f.s[1 - me]); } }
      else if (s.kind === "friendly") { h = c.id; a = g.friendly[c.id]?.[s.round]; }
      else {
        const cup = s.kind === "cup" ? g.cup : g.euro, ties = cup.round === s.round ? cup.ties : cup.log[s.round]?.ties, t = ties?.find((x) => x.a === c.id || x.b === c.id);
        if (!t) return null;
        [h, a] = s.leg === 2 ? [t.b, t.a] : [t.a, t.b]; const r = s.leg === 2 ? t.leg2 && [...t.leg2].reverse() : t.leg1; if (r) res = r.join("-");
      }
      if (a === undefined || h === undefined) return null;
      return <tr key={i} className={g.slots[g.slotIx] === s ? "me" : ""}><td style={{ whiteSpace: "nowrap" }}>{dt(slotDate(g.season, s))}</td><td>{teamName(g, h)} - {teamName(g, a)}</td><td className="muted">{slotLabel(s)}</td><td className={`num ${res && s.kind === "league" ? (me > 0 ? "good" : me < 0 ? "bad" : "") : ""}`}>{res}</td></tr>;
    })}</tbody></table></div></Board>
  );
}

/* ---------- Krant ---------- */
export function Newspaper() {
  const { g, m, c } = useGame();
  const [lead, ...rest] = g.news;
  return (
    <section className="paper"><div className="mast"><h2>De Voetbalbode</h2><span>{dt(slotDate(g.season, g.slots[g.slotIx]))}. Losse nummers f 1,50</span></div>
      {lead ? <><div className="lead"><h3>{lead.title}</h3><p>{lead.text}</p></div><div className="cols">{rest.slice(0, 11).map((n, i) => <article key={i}><h3>{n.title}</h3><p>{n.text}</p></article>)}</div></> : <div className="lead"><h3>{m.name} nieuwe trainer van {c.name}</h3><p>Niemand weet waar hij vandaan komt, maar hij heeft een eigen fluitje meegenomen. &quot;Dat vonden wij doorslaggevend&quot;, aldus de voorzitter.</p></div>}
    </section>
  );
}

/* ---------- Postvak ---------- */
export function Inbox() {
  const { g, m, act } = useGame();
  // Wat je hebt gezien, is gelezen. Berichten met een vraag blijven open tot je antwoordt.
  useEffect(() => { if (m.inbox.some((x) => !x.read && !x.choices)) act(() => m.inbox.forEach((x) => { if (!x.choices) x.read = true; })); }, [m, act]);
  return (
    <Win title="Postvak">{m.inbox.length === 0 && <p>Geen post. Geniet ervan.</p>}{m.inbox.map((x) => (
      <article key={x.id} className="box"><div className="row sp"><h3>{x.title}</h3><span className="muted">{x.from}</span></div><p>{x.text}</p>
        {x.answer ? <p className="say">{x.answer}</p> : x.choices && <div className="row">{x.choices.map((k, i) => <Btn key={k.label} onClick={() => act(() => answer(g, m, x.id, i))}>{k.label}</Btn>)}</div>}</article>
    ))}</Win>
  );
}

/* ---------- Prijzenkast ---------- */
export function Honours() {
  const { m, c } = useGame();
  return (
    <Dark title="Prijzenkast">
      <div className="grid2">
        <div className="box"><h3>Hoe sta je ervoor?</h3><table><tbody><tr><td>Doel van het bestuur</td><td>{goalText(c.ops!.goal, c.div)}</td></tr><tr><td>Vertrouwen</td><td><Bar v={m.board} label="Vertrouwen van het bestuur" /></td></tr><tr><td>Supporters</td><td><Bar v={c.fans} label="Supporters" /></td></tr><tr><td>Jouw naam in het voetbal</td><td><Bar v={m.rep} label="Reputatie" /></td></tr><tr><td>Gewonnen, gelijk, verloren</td><td>{m.won}, {m.drawn}, {m.lost}</td></tr></tbody></table></div>
        <div className="box"><h3>Gewonnen prijzen</h3>{m.trophies.length ? m.trophies.map((t) => <p key={t}>★ {t}</p>) : <p className="muted">Voorlopig staat er een bloempot. Word landskampioen met een grote naam, en Oranje belt.</p>}</div>
      </div>
      {m.history.length > 0 && <div className="scroll"><table><thead><tr><th>Seizoen</th><th>Club</th><th>Competitie</th><th className="num">Plaats</th><th>Beker</th><th>Europa</th></tr></thead><tbody>{m.history.map((h) => <tr key={h.season}><td>{h.season}/{String(h.season + 1).slice(2)}</td><td>{h.club}</td><td>{h.div ? "Eerste Divisie" : "Eredivisie"}</td><td className="num">{h.pos}</td><td>{h.cup}</td><td>{h.euro}</td></tr>)}</tbody></table></div>}
    </Dark>
  );
}

/* ---------- Instellingen en redactie ---------- */
export function Settings({ onExit }: { onExit: () => void }) {
  const { g, c, act } = useGame();
  const [snd, setSnd] = useState<Sound>({ stem: 0.9, publiek: 0.7, effecten: 0.7, mute: false }); const [club, setClub] = useState(c.id);
  useEffect(() => setSnd(readSound()), []);
  const sound = (p: Partial<Sound>) => setSnd({ ...setSound(p) });
  const x = g.clubs[club];
  const name = (v: string, old: string) => v.slice(0, 32) || old;
  return (
    <Win title="Instellingen" right={<Btn className="small" onClick={onExit}>Bewaren en stoppen</Btn>}>
      <div className="box"><h3>Geluid</h3>
        {([["stem", "Verslaggever"], ["publiek", "Publiek en sfeer"], ["effecten", "Fluitje, bal en knoppen"]] as const).map(([k, n]) => <label key={k} className="field">{n}: {Math.round(snd[k] * 100)}%<input type="range" min={0} max={1} step={0.05} value={snd[k]} disabled={snd.mute} onChange={(e) => sound({ [k]: Number(e.target.value) })} /></label>)}
        <label className="row"><input type="checkbox" checked={snd.mute} onChange={(e) => sound({ mute: e.target.checked })} />Alles uit</label>
        <div className="row"><Btn onClick={() => sfx.kickoff()}>Fluitje testen</Btn><Btn onClick={() => sfx.cheer(1)}>Gejuich testen</Btn></div></div>
      <div className="box"><h3>Redactie: namen aanpassen</h3><p className="muted">Wijzigingen gelden voor dit spel en worden meteen bewaard.</p>
        <label className="field">Club<select value={club} onChange={(e) => setClub(Number(e.target.value))}>{g.clubs.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</select></label>
        <div key={club} className="col"><div className="grid2"><label className="field">Naam van de club<input type="text" maxLength={32} defaultValue={x.name} onBlur={(e) => act(() => { x.name = name(e.target.value.trim(), x.name); })} /></label><label className="field">Stadion<input type="text" maxLength={32} defaultValue={x.ground} onBlur={(e) => act(() => { x.ground = name(e.target.value.trim(), x.ground); })} /></label><label className="field">Afkorting<input type="text" maxLength={3} defaultValue={x.short} onBlur={(e) => act(() => { x.short = name(e.target.value.trim().toUpperCase(), x.short); })} /></label></div>
          <div className="grid2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 230px), 1fr))", gap: 6 }}>{x.players.map((p) => <label key={p.id} className="row" style={{ flexWrap: "nowrap" }}><Tag p={p.pos} /><input type="text" aria-label={`Naam van ${p.name}`} maxLength={32} defaultValue={p.name} onBlur={(e) => act(() => { p.name = name(e.target.value.trim(), p.name); })} /></label>)}</div></div>
      </div>
    </Win>
  );
}
