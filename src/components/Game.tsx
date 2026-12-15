"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { advance, changeClub, currentSlot, finishSlot, newSeason, nextFor, pairings, position, slotDate, slotLabel, startSlot, teamName, goalText, clubStrength, type GameState, type Match } from "../engine";
import { unlock } from "../client/audio";
import { drawOffice, HOTSPOTS } from "../client/office";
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
          {screen === "kantoor" && <OfficeCanvas colors={c.colors} week={now.week} trophies={m.trophies.length} unread={unread > 0} lights={now.day === "wo"} go={ctx.go} />}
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

function OfficeCanvas({ go, ...v }: { colors: [string, string]; week: number; trophies: number; unread: boolean; lights: boolean; go: (s: Screen) => void }) {
  const ref = useRef<HTMLCanvasElement>(null), view = useRef(v);
  view.current = v;
  useEffect(() => {
    const c = ref.current!.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let id = 0, lastT = -1e3;
    const loop = (t: number) => { if (t - lastT > 66) { drawOffice(c, view.current, still ? 0 : t); lastT = t; } id = requestAnimationFrame(loop); };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div className="office">
      <canvas ref={ref} width={320} height={200} aria-hidden />
      {HOTSPOTS.map((h) => <button key={h.id} type="button" className={`hot ${h.y < 20 ? "low" : ""} ${h.x > 230 ? "r" : h.x < 20 ? "l" : ""}`} style={{ left: `${h.x / 3.2}%`, top: `${h.y / 2}%`, width: `${h.w / 3.2}%`, height: `${h.h / 2}%` }} onClick={() => go(h.id as Screen)}><span>{h.label}</span></button>)}
    </div>
  );
}
