"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AGGR_NAMES, WEATHER, currentSlot, FORMATIONS, reshape, resume, slotLabel, step, STYLE_NAMES, substitute, talk, TALKS, type GameState, type Match, type MatchEvent, type Side, type Talk } from "../engine";
import { booth, calm, chant, crowdLevel, loadSound, readSound, setSound, sfx, startCrowd, stopCrowd, swell, unlock } from "../client/audio";
import { Reporter } from "../client/sound/reporter";
import { kits, type View } from "../client/scenes";
import { flatPicture, richPicture, type Picture } from "../client/picture";
import { Bar, Btn, Shirt, shortName, Tag, Win } from "./ui";

type Stage = "talk" | "live" | "after";
interface Line { clock: string; text: string; goal?: boolean; song?: boolean }
const SPEED = [["Rustig", 900], ["Normaal", 480], ["Vlug", 170]] as const;

export function MatchDay({ g, matches, mine, onDone }: { g: GameState; matches: Match[]; mine: number; onDone: () => void }) {
  const m = matches[mine];
  const me: 0 | 1 = m.home.club === g.managers[0].club ? 0 : 1;
  const us = me ? m.away : m.home;
  const slot = currentSlot(g);
  const [stage, setStage] = useState<Stage>("talk");
  const [said, setSaid] = useState<{ lines: string[]; mood: number } | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [shown, setShown] = useState({ clock: "0", score: [0, 0] as [number, number], goals: [[], []] as [string[], string[]] });
  const [paused, setPaused] = useState(false);
  const [coach, setCoach] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [onlyGoals, setOnlyGoals] = useState(false);
  const [shout, setShout] = useState("");
  const [mute, setMute] = useState(false);
  const [, bump] = useState(0);
  const screen = useRef<HTMLDivElement>(null);
  const pic = useRef<Picture | null>(null);
  const [ready, setReady] = useState(0);
  const [inScene, setInScene] = useState(false);

  const [kh, ka] = useMemo(() => kits(m.home.colors, m.away.colors), [m]);
  const cap = m.home.club < 1000 ? g.clubs[m.home.club].cap : m.att * 1.15;
  const fill = Math.min(0.97, 0.22 + 0.76 * (m.att / cap));
  const size = Math.min(1, 0.18 + m.att / 26000);
  const night = slot.day === "wo";
  const rivals = useMemo(() => matches.filter((x) => x !== m && (slot.kind !== "league" || (x.home.club < 1000 && g.clubs[x.home.club].div === g.clubs[g.managers[0].club].div))), [matches, m, g, slot]);

  const live = useRef({ paused: false, speed: 1, onlyGoals: false, stage: "talk" as Stage });
  live.current = { paused: paused || coach, speed, onlyGoals, stage };
  const skip = useRef(false);

  const radio = useMemo(() => new Reporter(booth, me), [me]);
  const opening = useRef<MatchEvent[]>([]);
  useEffect(() => { setMute(readSound().mute); void loadSound(); return () => radio.silence(); }, [radio]);
  useEffect(() => { startCrowd(size, m.weather === "regen"); return stopCrowd; }, [size, m]);

  // Het stadion wordt opgebouwd terwijl jij in de kleedkamer staat.
  useEffect(() => {
    let off = false;
    const view: View = { home: kh, fill, night, noise: 0.15 }, forms: [string, string] = [m.home.formation, m.away.formation];
    const set = (p: Picture) => { if (off) { p.dispose(); return; } pic.current = p; setReady((n) => n + 1); };
    richPicture(kh, ka, view, forms).then(set, (e) => { console.warn("Geen 3D-beeld, verder in 2D.", e); set(flatPicture(kh, ka, view, forms)); });
    return () => { off = true; pic.current?.dispose(); pic.current = null; };
  }, [kh, ka, fill, night, m]);

  const put = useCallback((l: Line) => setLines((x) => [...x.slice(-6), l]), []);
  const show = useCallback((e: MatchEvent) => setShown((s) => {
    const goals = [[...s.goals[0]], [...s.goals[1]]] as [string[], string[]];
    if (e.t === "goal" && e.scene) goals[e.side!].push(`${shortName(e.scene.shooter)} ${e.clock}'`);
    return { clock: e.clock, score: e.score, goals };
  }), []);

  // De klok: speelt minuten af en laat kansen als scène zien.
  useEffect(() => {
    if (stage !== "live" || !ready) return;
    let p = pic.current!, slow = 0;
    screen.current!.prepend(p.canvas);
    let id = 0, prev = performance.now(), acc = 0, queue: MatchEvent[] = opening.current.splice(0), stop = false;
    let scene: { e: MatchEvent; t: number; n: number; kicked: boolean; landed: boolean } | null = null;
    let wait = 0;

    // Alleen voor het geluid, dus met een andere dobbelsteen dan de wedstrijd.
    const angry = () => { if (Math.random() < 0.5) setTimeout(() => chant("koor_scheids", size), 1500); };
    const sound = (e: MatchEvent) => {
      if (e.t === "kickoff") sfx.kickoff();
      if (e.t === "half" || e.t === "extra") sfx.halftime();
      if (e.t === "full") { sfx.fulltime(); const d = m.winner !== undefined ? (m.winner === 0 ? 1 : -1) : m.score[0] - m.score[1]; setTimeout(() => (d > 0 ? sfx.cheer(size) : d < 0 ? sfx.boo(size) : undefined), 1600); }
      if (e.t === "card" || e.t === "red") { sfx.whistle(); setTimeout(() => (e.side === 1 ? sfx.cheer(size * 0.2, true) : sfx.boo(size)), 350); if (e.side === 0) angry(); }
      if (e.t === "injury") sfx.whistle();
      radio.event(e);
    };
    const result = (e: MatchEvent) => {
      const o = e.scene!.outcome, home = e.side === 0;
      calm(); radio.result(e);
      if (o === "goal") { sfx.net(); sfx.cheer(size, !home); if (!home) setTimeout(() => sfx.groan(size * 0.8), 150); crowdLevel(0.3); setTimeout(() => crowdLevel(0.1 + size * 0.14), 4500); setShout("DOELPUNT!"); }
      else if (o === "post") { sfx.post(); sfx.groan(home ? size : size * 0.5); }
      else if (o === "offside") { sfx.whistle(); if (home) { sfx.boo(size * 0.7); angry(); } }
      else if (home) sfx.groan(size * (o === "save" ? 0.9 : 0.7)); else sfx.cheer(size * 0.3, true);
      show(e);
    };
    const feed = (e: MatchEvent) => {
      if (e.scene && (!live.current.onlyGoals || e.t === "goal" || e.t === "penkick")) {
        if (e.scene.kind === "penalty" || e.scene.kind === "freekick") sfx.whistle();
        scene = { e, t: 0, n: 0, kicked: false, landed: false }; setInScene(true);
        swell(e.side === 0 ? size : size * 0.2, p.times(e.scene).build / (live.current.speed === 2 ? 1.5 : 1)); radio.build(e);
        return;
      }
      e.lines.slice(e.scene ? -(e.tail ?? 1) : 0).forEach((text) => put({ clock: e.clock, text, goal: e.t === "goal", song: e.song }));
      if (e.song) { sfx.clap(); sfx.sing(e.side ? size * 0.35 : size); }
      if (e.scene) result(e); else show(e);
      sound(e);
      wait = e.song ? 2600 : e.t === "info" ? 700 : e.t === "full" || e.t === "half" || e.t === "extra" ? 2600 : 1100;
    };
    const loop = (now: number) => {
      if (stop) return;
      id = requestAnimationFrame(loop);
      const raw = now - prev, dt = Math.min(80, raw); prev = now;
      const L = live.current;
      radio.fast = L.speed === 2; radio.tick();
      // Kan het apparaat het 3D-beeld echt niet bijhouden, dan gaat het verder in 2D.
      slow = raw > 260 && document.visibilityState === "visible" ? slow + 1 : 0;
      if (slow > 25 && p.canvas.width > 400) { p.canvas.remove(); p.dispose(); p = pic.current = flatPicture(kh, ka, { home: kh, fill, night, noise: 0.15 }, [m.home.formation, m.away.formation]); screen.current!.prepend(p.canvas); }
      if (L.paused) return;
      if (scene) {
        const s = scene, sc = s.e.scene!, T = p.times(sc), texts = s.e.lines, before = texts.length - (s.e.tail ?? 1);
        s.t += dt * (L.speed === 2 ? 1.5 : 1);
        if (skip.current) { skip.current = false; s.t = Math.max(s.t, T.total - 60); }
        while (s.n < before && s.t > (s.n / before) * T.build * 0.92) { put({ clock: s.e.clock, text: texts[s.n] }); if (s.n === before - 1) sfx.gasp(size); s.n++; }
        if (!s.kicked && s.t >= T.build) { s.kicked = true; sfx.kick(); }
        if (!s.landed && s.t >= T.build + T.flight) {
          s.landed = true;
          for (; s.n < texts.length; s.n++) put({ clock: s.e.clock, text: texts[s.n], goal: sc.outcome === "goal" });
          result(s.e);
        }
        p.scene(sc, s.t);
        if (s.t >= T.total) { scene = null; setShout(""); setInScene(false); wait = 500; }
        return;
      }
      p.idle(dt, now, (m.home.poss - m.away.poss) / Math.max(1, m.home.poss + m.away.poss), 0.5);
      wait -= dt;
      if (wait > 0) return;
      if (queue.length) { feed(queue.shift()!); return; }
      if (m.phase === "done") { stop = true; setStage("after"); return; }
      if (m.phase === "ht" || m.phase === "etb") { stop = true; setSaid(null); setStage("talk"); return; }
      acc += dt;
      if (acc < SPEED[L.speed][1] && m.phase !== "pre") return;
      acc = 0;
      queue = step(m);
      if (!queue.some((e) => e.t !== "info")) { radio.minute(m); const lead = m.score[0] - m.score[1]; if (!L.onlyGoals && L.speed < 2 && Math.random() < (lead > 0 ? 0.07 : 0.03)) chant(lead > 1 ? "koor_hossen" : "koor_lala", size); }
      if (!queue.length) { const clock = m.phase === "h1" && m.minute > 45 ? `45+${m.minute - 45}` : m.phase === "h2" && m.minute > 90 ? `90+${m.minute - 90}` : `${m.minute}`; setShown((s) => ({ ...s, clock })); }
    };
    id = requestAnimationFrame(loop);
    return () => { stop = true; cancelAnimationFrame(id); setShout(""); setInScene(false); p.canvas.remove(); };
  }, [stage, ready, m, kh, ka, fill, night, size, put, show, radio]);

  const ground = m.home.club < 1000 ? g.clubs[m.home.club].ground : `Uit bij ${m.home.name}`;
  const minute = Math.min(m.minute, 90);
  const scoreAt = (x: Match): [number, number] => {
    if (stage === "after") return x.score;
    const t = m.phase === "ht" ? 45 : minute;
    const e = x.events.filter((v) => v.min <= t && (t > 45 || v.min <= 45)).pop();
    return m.phase === "pre" || !e ? [0, 0] : e.score;
  };
  const toggleMute = () => { unlock(); setMute(setSound({ mute: !mute }).mute); if (!mute) radio.silence(); };

  const Board = (
    <div className="board">
      <div className="t">{m.home.name}<div className="g">{shown.goals[0].join(", ")}</div></div>
      <div className="s" aria-live="polite">{shown.score[0]} - {shown.score[1]}<small>{stage === "after" ? "Afgelopen" : m.phase === "pre" ? "Voor de aftrap" : m.phase === "ht" && stage === "talk" ? "Rust" : shown.clock === "STR" ? `Strafschoppen ${m.pens?.join("-")}` : `${shown.clock}'`}</small></div>
      <div className="t">{m.away.name}<div className="g">{shown.goals[1].join(", ")}</div></div>
    </div>
  );
  const begin = () => { unlock(); const from = m.events.length; resume(m); opening.current = m.events.slice(from); setLines([]); setStage("live"); setPaused(false); };

  return (
    <main className="wrap">
      {stage !== "live" && Board}
      {stage === "talk" && (
        <div className="col" style={{ gap: 12 }}>
          <section className="locker"><div className="chalk">
            <h2>{m.phase === "pre" ? "Voor de wedstrijd" : m.phase === "ht" ? `Rust, het staat ${m.score.join("-")}` : "Nog dertig minuten"}</h2>
            {said ? <><p className="big">{said.mood > 2.5 ? "De deur vliegt bijna uit zijn scharnieren." : said.mood > 0 ? "Het is stil, maar het is aangekomen." : "Dat had je beter niet kunnen zeggen."}</p>{said.lines.map((l) => <p key={l}>{l}</p>)}</> : <p className="big">Elf paar ogen kijken je aan. Wat zeg je?</p>}
          </div></section>
          <div className="grid2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))" }}>
            <Win title="Toespraak">
              <p className="muted">{slotLabel(slot)}. {m.att.toLocaleString("nl-NL")} toeschouwers. Scheidsrechter: {m.ref}.{m.first ? ` Heenduel: ${m.first[1]}-${m.first[0]}.` : ""}</p>
              {!said && <div className="col">{TALKS.map((t) => <Btn key={t.id} style={{ textAlign: "left" }} onClick={() => setSaid(talk(m, me, t.id as Talk))}><strong>{t.label}</strong><br /><span className="muted">{t.quote}</span></Btn>)}</div>}
              <div className="row"><Btn className="go" onClick={begin}>{m.phase === "pre" ? "Het veld op" : "Verder spelen"}</Btn>{!said && <span className="muted">Je mag ook niets zeggen.</span>}</div>
            </Win>
            <Coach m={m} me={me} onChange={() => bump((x) => x + 1)} />
          </div>
        </div>
      )}
      {stage === "live" && (
        <div className="console">
          <div className={`pitch ${m.weather === "regen" ? "rain" : ""}`} ref={screen} role="img" aria-label="Het wedstrijdbeeld. Het verslag staat eronder in tekst.">
            {!ready && <p className="wait">De spelers staan in de tunnel...</p>}
            {ready > 0 && !inScene && <div className="minute"><span>{ground}</span><span>{night ? "Avondwedstrijd onder de lampen" : WEATHER[m.weather ?? "mooi"]}</span><b className="m">{shown.clock === "STR" ? "STR" : `${shown.clock}.`}<small>{shown.clock === "STR" ? "strafschoppen" : "minuut"}</small></b><strong>{m.home.name}</strong><strong>{m.away.name}</strong><b className="sc">{shown.score[0]} : {shown.score[1]}</b><span className="ft"><i>{STYLE_NAMES[us.style + 2]}</i><i>{AGGR_NAMES[us.aggr]}</i></span></div>}
            {inScene && <div className="bug">{shown.clock}&apos; {m.home.short} {shown.score[0]}-{shown.score[1]} {m.away.short}</div>}
            {shout && <div className="shout" aria-hidden>{shout}</div>}
          </div>
          <div className="ticker" aria-live="polite">{lines.map((l, i) => <p key={`${i}${l.text}`} className={l.goal ? "goal" : l.song ? "song" : ""}>{l.text}</p>)}</div>
          <Fields rivals={rivals} scoreAt={scoreAt} />
          <div className="row ctl">
            <Btn aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? "Doorspelen" : "Pauze"}</Btn>
            <Btn className="go" onClick={() => setCoach(true)}>Wissel en tactiek</Btn>
            <Btn onClick={() => { skip.current = true; }} disabled={!inScene}>Scène overslaan</Btn>
            <div className="seg" role="group" aria-label="Tempo">{SPEED.map(([l], i) => <Btn key={l} aria-pressed={speed === i} onClick={() => setSpeed(i)}>{l}</Btn>)}</div>
            <label className="btn row"><input type="checkbox" checked={onlyGoals} onChange={(e) => setOnlyGoals(e.target.checked)} />Alleen doelpunten</label>
            <Btn aria-pressed={mute} onClick={toggleMute}>{mute ? "Geluid aan" : "Geluid uit"}</Btn>
          </div>
        </div>
      )}
      {stage === "after" && (
        <div className="mlay">
          <Win title="Na de wedstrijd">
            <div className="grid2">{[m.home, m.away].map((s) => <Ratings key={s.club} s={s} me={s === us} />)}</div>
            <div className="box"><h3>Cijfers</h3><table><tbody>{([["Balbezit", (s: Side) => `${Math.round((s.poss / Math.max(1, m.home.poss + m.away.poss)) * 100)}%`], ["Schoten", (s) => s.shots], ["Op doel", (s) => s.onTarget], ["Hoekschoppen", (s) => s.corners], ["Overtredingen", (s) => s.fouls]] as [string, (s: Side) => string | number][]).map(([l, f]) => <tr key={l}><td className="num">{f(m.home)}</td><td style={{ textAlign: "center" }}>{l}</td><td>{f(m.away)}</td></tr>)}</tbody></table></div>
            {m.pens && <p>Strafschoppen: {m.pens.join("-")}</p>}
            <div><Btn className="go" onClick={onDone}>Terug naar kantoor</Btn></div>
          </Win>
          <Elsewhere title="Uitslagen" rivals={rivals} scoreAt={scoreAt} />
        </div>
      )}
      {coach && <div className="modal" role="dialog" aria-modal="true" aria-label="Wissel en tactiek"><Coach m={m} me={me} onChange={() => bump((x) => x + 1)} onClose={() => setCoach(false)} /></div>}
    </main>
  );
}

/** Drie andere velden tegelijk. Een veld waar net is gescoord, komt vanzelf in beeld. */
function Fields({ rivals, scoreAt }: { rivals: Match[]; scoreAt: (x: Match) => [number, number] }) {
  const [page, setPage] = useState(0), seen = useRef(new Map<number, string>()), [hot, setHot] = useState<number[]>([]);
  useEffect(() => { const t = setInterval(() => setPage((p) => p + 1), 4500); return () => clearInterval(t); }, []);
  const now = rivals.map((x) => `${x.ix}:${scoreAt(x).join("-")}`).join();
  useEffect(() => {
    const fresh = rivals.filter((x) => { const v = scoreAt(x).join("-"), o = seen.current.get(x.ix); seen.current.set(x.ix, v); return o !== undefined && o !== v && v !== "0-0"; }).map((x) => x.ix);
    if (!fresh.length) return;
    setHot(fresh); const t = setTimeout(() => setHot([]), 4000); return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);
  if (!rivals.length) return <div className="fields"><div className="fx"><span>Vandaag geen andere wedstrijden</span></div></div>;
  const n = Math.ceil(rivals.length / 3), base = rivals.slice((page % n) * 3, (page % n) * 3 + 3), top = rivals.filter((x) => hot.includes(x.ix)).slice(0, 3);
  const list = [...top, ...base.filter((x) => !top.includes(x))].slice(0, 3);
  return <div className="fields">{list.map((x) => <div key={x.ix} className={`fx ${hot.includes(x.ix) ? "fresh" : ""}`}><span>{x.home.name}<br />{x.away.name}</span><b>{scoreAt(x).join(":")}</b></div>)}</div>;
}

function Elsewhere({ title, rivals, scoreAt }: { title: string; rivals: Match[]; scoreAt: (x: Match) => [number, number] }) {
  if (!rivals.length) return null;
  return <Win title={title}><table><tbody>{rivals.map((x) => { const s = scoreAt(x); return <tr key={x.ix}><td>{x.home.short} - {x.away.short}</td><td className="num">{s[0]}-{s[1]}</td></tr>; })}</tbody></table></Win>;
}
function Ratings({ s, me }: { s: Side; me: boolean }) {
  const all = [...s.xi, ...s.off];
  return (
    <div className="box"><h3 className="row"><Shirt colors={s.colors} size={24} />{s.name}</h3>
      <table><thead><tr><th>Speler</th><th className="num">Cijfer</th></tr></thead><tbody>{all.map((p) => <tr key={p.id}><td>{p.name}{p.goals > 0 && ` (${p.goals} ${p.goals === 1 ? "goal" : "goals"})`}{p.red ? <span className="bad"> rood</span> : p.yel ? <span style={{ color: "#8a6a00" }}> geel</span> : null}{p.inj ? <span className="bad"> geblesseerd</span> : null}{me && p.con < 45 ? <span className="muted"> moe</span> : null}</td><td className={`num ${p.rating >= 7.5 ? "good" : p.rating < 5 ? "bad" : ""}`}>{p.rating.toFixed(1).replace(".", ",")}</td></tr>)}</tbody></table>
    </div>
  );
}

function Coach({ m, me, onChange, onClose }: { m: Match; me: 0 | 1; onChange: () => void; onClose?: () => void }) {
  const s = me ? m.away : m.home;
  const [out, setOut] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const set = (f: () => void) => { f(); onChange(); };
  return (
    <Win title="Wissel en tactiek" right={onClose && <Btn className="small" onClick={onClose}>Sluiten</Btn>}>
      <div className="grid2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))" }}>
        <div className="box"><h3>Op het veld</h3><p className="muted">{m.phase === "pre" ? "Wissels kunnen na de aftrap." : s.subs ? `Nog ${s.subs} ${s.subs === 1 ? "wissel" : "wissels"}. Kies wie eruit gaat.` : "Je wissels zijn op."}</p>
          <table><tbody>{[...s.xi].sort((a, b) => "KVMA".indexOf(a.slot) - "KVMA".indexOf(b.slot)).map((p) => <tr key={p.id} className={out === p.id ? "pick" : ""}><td><Tag p={p.slot} /></td><td><button className="link" disabled={m.phase === "pre" || !s.subs} onClick={() => { setOut(p.id); setNote(""); }}>{p.name}</button>{p.yel > 0 && <span style={{ color: "#8a6a00" }}> geel</span>}</td><td><Bar v={p.con} label="Conditie" /></td><td className="num">{p.rating.toFixed(1).replace(".", ",")}</td></tr>)}</tbody></table></div>
        <div className="col">
          <div className="box"><h3>Bank</h3><p className="muted">{note || (out ? "Kies nu wie erin komt." : "Conditie staat in de balk.")}</p>
            <table><tbody>{s.bench.map((p) => <tr key={p.id}><td><Tag p={p.pos} /></td><td><button className="link" disabled={!out || !s.subs} onClick={() => set(() => { const e = substitute(m, me, out!, p.id); if (e) { setNote(e.lines[0]); setOut(null); } })}>{p.name}</button></td><td className="num">{Math.round(p.skill)}/{Math.round(p.form)}</td><td><Bar v={p.con} label="Conditie" /></td></tr>)}</tbody></table></div>
          <div className="box"><h3>Tactiek</h3>
            <label className="field">Opstelling<select value={s.formation} onChange={(e) => set(() => reshape(s, e.target.value))}>{FORMATIONS.map((f) => <option key={f}>{f}</option>)}</select></label>
            <label className="field">Speelwijze<select value={s.style} onChange={(e) => set(() => { s.style = Number(e.target.value); })}>{STYLE_NAMES.map((n, i) => <option key={n} value={i - 2}>{n}</option>)}</select></label>
            <label className="field">Inzet<select value={s.aggr} onChange={(e) => set(() => { s.aggr = Number(e.target.value); })}>{AGGR_NAMES.map((n, i) => <option key={n} value={i}>{n}</option>)}</select></label>
            <label className="row"><input type="checkbox" checked={s.trap} onChange={(e) => set(() => { s.trap = e.target.checked; })} />Buitenspelval</label>
            <label className="row"><input type="checkbox" checked={s.counter} onChange={(e) => set(() => { s.counter = e.target.checked; })} />Loeren op de counter</label>
          </div>
        </div>
      </div>
      {onClose && <div><Btn className="go" onClick={onClose}>Doorspelen</Btn></div>}
    </Win>
  );
}
