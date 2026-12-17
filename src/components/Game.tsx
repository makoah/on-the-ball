"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { advance, changeClub, currentSlot, finishSlot, newSeason, nextFor, pairings, position, slotDate, slotLabel, startSlot, teamName, goalText, clubStrength, type GameState, type Match } from "../engine";
import { unlock } from "../client/audio";
import { ART } from "../client/art";
import { CASE, CUPS, LABELS, ROOM } from "../client/office";
import { SaveError, type Store } from "../client/storage";
import { MatchDay } from "./MatchDay";
import { Finance, Honours, Inbox, Lineup, Newspaper, Programme, Settings, Squad, Stadium, Teletext, Training, Transfers } from "./Screens";
import { Btn, dt, fl, GameCtx, Shirt, Win, type Game, type Screen } from "./ui";

const NAV: [Screen, string][] = [["kantoor", "Kantoor"], ["selectie", "Selectie"], ["opstelling", "Opstelling"], ["training", "Training"], ["transfers", "Transfers"], ["financien", "Financiën"], ["stadion", "Stadion"], ["teletekst", "Teletekst"], ["programma", "Programma"], ["krant", "Krant"], ["post", "Post"], ["erelijst", "Prijzenkast"], ["instellingen", "Instellingen"]];

export function GameView({ g, slot, rev, store, onExit }: { g: GameState; slot: number; rev: number; store: Store; onExit: () => void }) {
  const [, bump] = useState(0);
  const [screen, setScreen] = useState<Screen>("kantoor");
  const [toast, setToast] = useState("");
  const [day, setDay] = useState<{ matches: Match[]; mine: number } | null>(null);
  const [saveErr, setSaveErr] = useState<{ msg: string; conflict: boolean } | null>(null);
  const revRef = useRef(rev), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), busy = useRef<Promise<void> | null>(null), dirty = useRef(false);

  // Bewaren gaat één voor één, zodat twee opdrachten elkaar nooit inhalen.
  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    while (busy.current) await busy.current;
    if (!dirty.current) return true;
    dirty.current = false;
    let ok = true;
    busy.current = store.save(slot, g, revRef.current).then((r) => { revRef.current = r; setSaveErr(null); }, (e) => { ok = false; dirty.current = true; setSaveErr({ msg: (e as Error).message, conflict: e instanceof SaveError && e.status === 409 }); });
    await busy.current; busy.current = null;
    return ok;
  }, [g, slot, store]);
  const touch = useCallback(() => { dirty.current = true; clearTimeout(timer.current); timer.current = setTimeout(() => void flush(), 1500); bump((x) => x + 1); }, [flush]);

  const playing = !!day;
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current || playing) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => { window.removeEventListener("beforeunload", warn); };
  }, [playing]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 4200); return () => clearTimeout(t); }, [toast]);

  const m = g.managers[0], c = g.clubs[m.club];
  const ctx: Game = useMemo(() => ({
    g, m, get c() { return g.clubs[m.club]; },
    act: (fn) => { const r = fn(); touch(); return r; },
    go: (s) => { setScreen(s); window.scrollTo(0, 0); },
    say: setToast,
  }), [g, m, touch]);

  const now = currentSlot(g);
  const next = nextFor(g, m.club);
  const unread = m.inbox.filter((x) => !x.read).length;

  const play = () => {
    unlock();
    if (next?.now) {
      const s = startSlot(g);
      if (s.problem) { setToast(s.problem); setScreen("opstelling"); return; }
      setDay({ matches: s.matches, mine: s.mine[m.id] });
      window.scrollTo(0, 0);
      return;
    }
    ctx.act(() => { if (pairings(g, now).length) { const s = startSlot(g); finishSlot(g, s.matches); } else advance(g); });
  };

  if (saveErr?.conflict) return (
    <main className="wrap" style={{ maxWidth: 640 }}><Win title="Verder gespeeld op een ander apparaat"><p>Dit spel is intussen ergens anders opgeslagen. Open het opnieuw om met de nieuwste stand verder te gaan.</p><div><Btn className="go" onClick={onExit}>Terug naar het begin</Btn></div></Win></main>
  );
  if (day) return <MatchDay g={g} matches={day.matches} mine={day.mine} onDone={() => { ctx.act(() => finishSlot(g, day.matches)); setDay(null); setScreen("kantoor"); window.scrollTo(0, 0); void flush(); }} />;

  return (
    <GameCtx.Provider value={ctx}>
      <main className="wrap">
        <div className="top">
          <Shirt colors={c.colors} /><h1>{c.name}</h1>
          <span>{m.name}</span><span>{dt(slotDate(g.season, now))}</span><span>{c.div ? "Eerste Divisie" : "Eredivisie"}, {position(g, c.id)}e</span>
          <span className={`cash sp ${c.cash < 0 ? "neg" : ""}`}>{fl(c.cash)}</span>
        </div>
        {saveErr && <div className="box bad row sp" role="alert" style={{ display: "flex" }}><span>Je spel is nog niet bewaard. {saveErr.msg}</span><Btn onClick={() => void flush()}>Opnieuw proberen</Btn></div>}
        {g.summary ? seasonEnd() : m.jobless ? jobless() : <>
          <nav className="nav" aria-label="Schermen">{NAV.map(([id, label]) => <Btn key={id} aria-pressed={screen === id} onClick={() => ctx.go(id)}>{label}{id === "post" && unread > 0 && <span className="badge">{unread}</span>}</Btn>)}</nav>
          {screen === "kantoor" && <Office trophies={m.trophies.length} unread={unread} night={now.day === "wo"} go={ctx.go} />}
          <div className="next">
            <div>{next ? <><span className="muted">{next.now ? "Nu aan de beurt" : "Jouw volgende wedstrijd"}: {slotLabel(next.slot)}, {dt(slotDate(g.season, next.slot))}</span><strong>{teamName(g, next.h)} - {teamName(g, next.a)}</strong></> : <><span className="muted">Geen wedstrijden meer dit seizoen</span><strong>Op naar de prijsuitreiking</strong></>}</div>
            <Btn className="go" onClick={play}>{next?.now ? "Naar de wedstrijd" : now.week < (next?.slot.week ?? 99) ? "Week verder" : "Verder"}</Btn>
          </div>
          {screen === "selectie" && <Squad />}{screen === "opstelling" && <Lineup />}{screen === "training" && <Training />}{screen === "transfers" && <Transfers />}
          {screen === "financien" && <Finance />}{screen === "stadion" && <Stadium />}{screen === "teletekst" && <Teletext />}{screen === "programma" && <Programme />}
          {screen === "krant" && <Newspaper />}{screen === "post" && <Inbox />}{screen === "erelijst" && <Honours />}
          {screen === "instellingen" && <Settings onExit={async () => { if (await flush()) onExit(); }} />}
        </>}
        {toast && <div className="toast" role="status">{toast}</div>}
      </main>
    </GameCtx.Provider>
  );

  function seasonEnd() {
    const onGo = () => setScreen("kantoor");
    const s = g.summary!, h = m.history[m.history.length - 1];
    const go = (o: { club?: number; national?: boolean }) => { ctx.act(() => newSeason(g, o)); onGo(); window.scrollTo(0, 0); };
    return (
      <Win title={`Einde van seizoen ${s.season}/${String(s.season + 1).slice(2)}`}>
        <h2 style={{ fontSize: 32 }}>{h.club} eindigt als {h.pos}e{h.pos === 1 ? ". KAMPIOEN!" : ""}</h2>
        <div className="grid2">
          <div className="box"><h3>De prijzen</h3><p>Landskampioen: {s.champion}</p><p>Beker: {s.cup}</p><p>Europa Bokaal: {s.euro}</p><p>Topscorer: {s.topscorer}</p><p>Kampioen Eerste Divisie: {s.champion1}</p></div>
          <div className="box"><h3>Op en neer</h3><p className="good">Gepromoveerd: {s.promoted.join(", ")}</p><p className="bad">Gedegradeerd: {s.relegated.join(", ")}</p><p>Prijzengeld voor ons: {fl(s.prize)}</p><p>Vertrouwen van het bestuur: {Math.round(m.board)} van 100</p></div>
        </div>
        {s.national && <div className="box" style={{ borderColor: "#f36c21" }}><h3>De bondsvoorzitter belt</h3><p>Nederland zoekt een bondscoach, en iedereen noemt jouw naam. Hoger kun je niet komen. Je mag je club er gewoon naast doen.</p><div><Btn className="go" onClick={() => go({ national: true })}>Word bondscoach</Btn></div></div>}
        {s.jobOffers.length > 0 && <div className="box"><h3>Andere clubs hebben belangstelling</h3>{s.jobOffers.map((id) => <div key={id} className="row sp"><span className="row"><Shirt colors={g.clubs[id].colors} size={26} />{g.clubs[id].name}</span><Btn onClick={() => go({ club: id })}>Overstappen</Btn></div>)}</div>}
        <div><Btn className="go" onClick={() => go({})}>Nieuw seizoen bij {c.name}</Btn></div>
      </Win>
    );
  }
  function jobless() {
    const onGo = () => setScreen("kantoor");
    return (
      <Win title="Ontslagen">
        <p>Het bestuur van {c.name} heeft je bedankt voor je inzet. Je spullen staan in een bananendoos bij de poort. Gelukkig gaat de telefoon alweer.</p>
        {m.jobless!.map((id) => { const x = g.clubs[id]; return <div key={id} className="box row sp" style={{ display: "flex" }}><span className="row"><Shirt colors={x.colors} />{x.name}<span className="muted">{x.div ? "Eerste Divisie" : "Eredivisie"}, {position(g, id)}e, gemiddelde vaardigheid {clubStrength(x).toFixed(1).replace(".", ",")}</span></span><Btn className="go" onClick={() => { ctx.act(() => changeClub(g, id)); onGo(); setToast(`Welkom bij ${x.name}. Doel: ${goalText(x.ops?.goal ?? 12, x.div)}.`); }}>Tekenen</Btn></div>; })}
      </Win>
    );
  }
}

function Office({ trophies, unread, night, go }: { trophies: number; unread: number; night: boolean; go: (s: Screen) => void }) {
  const when = night ? "night" : "day", [cx, cy, cw, ch] = CASE;
  return (
    <div className="office">
      <img src={`${ART}${when}.jpg`} width={1280} height={800} alt="" />
      {CUPS.slice(0, trophies).map(([x, y, w, h], i) => <i key={i} style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, backgroundImage: `url(${ART}${when}_full.jpg)`, backgroundSize: `${(cw / w) * 100}% ${(ch / h) * 100}%`, backgroundPosition: `${((x - cx) / (cw - w)) * 100}% ${((y - cy) / (ch - h)) * 100}%` }} />)}
      {unread > 0 && <em style={{ left: `${ROOM.post[0] + ROOM.post[2] - 3}%`, top: `${ROOM.post[1] - 2}%` }} aria-hidden>{unread}</em>}
      {Object.entries(ROOM).map(([id, [x, y, w, h]]) => { const l = Math.max(0, x), r = Math.min(100, x + w); return <button key={id} type="button" className={`hot ${y < 22 ? "low" : ""} ${r > 88 ? "r" : l < 8 ? "l" : ""}`} style={{ left: `${l}%`, top: `${y}%`, width: `${r - l}%`, height: `${h}%` }} onClick={() => go(id as Screen)}><span>{LABELS[id]}</span></button>; })}
    </div>
  );
}
