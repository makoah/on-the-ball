"use client";
import { useCallback, useEffect, useState } from "react";
import { CLUBS, createGame, type GameState } from "../engine";
import { setVolume, unlock } from "../client/audio";
import { auth, cloud, local, logout, me, type Account, type SaveInfo } from "../client/storage";
import { GameView } from "./Game";
import { Btn, Shirt, Win } from "./ui";

interface Open { g: GameState; slot: number; rev: number }

export function App() {
  const [acc, setAcc] = useState<Account | null>(null);
  const [saves, setSaves] = useState<SaveInfo[] | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const [fresh, setFresh] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [sure, setSure] = useState<number | null>(null);
  const store = acc?.user ? cloud : local;

  useEffect(() => {
    void me().then(setAcc);
    try { const s = JSON.parse(localStorage.getItem("aftrap94:geluid") ?? "{}"); setVolume(s.v ?? 0.7, !!s.mute); } catch { /* standaardgeluid */ }
  }, []);
  const refresh = useCallback(async () => {
    if (!acc) return;
    try { setSaves(await (acc.user ? cloud : local).list()); setErr(""); } catch (e) { setSaves([]); setErr((e as Error).message); }
  }, [acc]);
  useEffect(() => { void refresh(); }, [refresh]);

  if (open) return <GameView key={`${open.slot}`} {...open} store={store} onExit={() => { setOpen(null); void refresh(); }} />;

  const load = async (slot: number) => { unlock(); try { const { g, rev } = await store.load(slot); setOpen({ g, rev, slot }); } catch (e) { setErr((e as Error).message); } };
  const begin = async (g: GameState) => {
    const slot = fresh!;
    try { const rev = await store.save(slot, g, 0); setFresh(null); setOpen({ g, slot, rev }); } catch (e) { setErr((e as Error).message); }
  };

  return (
    <main className="wrap" style={{ maxWidth: 900 }}>
      <div className="title"><h1>Aftrap ’94</h1><p>Jij bent de trainer, de koopman en de psycholoog. Zet de waterkoker aan, het seizoen begint.</p></div>
      {err && <p className="box bad" role="alert">{err}</p>}
      {!acc ? <p style={{ color: "#fff", textAlign: "center" }}>Laden...</p> : fresh ? <NewGame onStart={begin} onBack={() => setFresh(null)} /> : (
        <>
          <Win title={acc.user ? `Spellen van ${acc.user}` : "Spellen op dit apparaat"} right={acc.user ? <button className="link" style={{ color: "#fff" }} onClick={async () => { await logout(); setAcc({ ...acc, user: null }); }}>Uitloggen</button> : undefined}>
            <div className="col">
              {[1, 2, 3].map((n) => {
                const s = saves?.find((x) => x.slot === n);
                return (
                  <div key={n} className="box row sp" style={{ display: "flex" }}>
                    {s ? <>
                      <div className="row"><Shirt colors={s.label.colors} /><div><strong>{s.label.club}</strong><br /><span className="muted">{s.label.manager}, seizoen {s.label.season}/{String(s.label.season + 1).slice(2)}, week {s.label.week}, {s.label.pos}e</span></div></div>
                      <div className="row"><Btn className="go" onClick={() => load(n)}>Verder spelen</Btn><Btn className="red" onClick={async () => { if (sure !== n) { setSure(n); return; } setSure(null); try { await store.remove(n); } catch (e) { setErr((e as Error).message); } void refresh(); }}>{sure === n ? "Voorgoed verwijderen?" : "Verwijderen"}</Btn></div>
                    </> : <><span className="muted">Leeg</span><Btn className="go" disabled={!saves} onClick={() => { unlock(); setFresh(n); }}>Nieuw spel</Btn></>}
                  </div>
                );
              })}
            </div>
          </Win>
          {!acc.user && (acc.accounts ? <Login codeNeeded={acc.codeNeeded} onUser={(user) => setAcc({ ...acc, user })} />
            : <Win title="Account"><p>{acc.down ? "De accounts zijn nu niet bereikbaar. Je kunt wel als gast spelen." : "Er is nog geen database gekoppeld. Je speelt als gast, en je spel blijft in deze browser bewaard."}</p></Win>)}
        </>
      )}
    </main>
  );
}

function Login({ codeNeeded, onUser }: { codeNeeded: boolean; onUser: (n: string) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [f, setF] = useState({ name: "", password: "", code: "" });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const reg = mode === "register";
  return (
    <Win title={reg ? "Account maken" : "Inloggen"}>
      <p>Met een account heb je je eigen spellen, op elk apparaat. Zonder account blijft een spel alleen in deze browser staan.</p>
      <form className="col" style={{ maxWidth: 380 }} onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setErr("");
        try { onUser((await auth(mode, f.name, f.password, f.code)).user); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
      }}>
        <label className="field">Naam<input type="text" autoComplete="username" required maxLength={24} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="field">Wachtwoord{reg && " (minstens 8 tekens)"}<input type="password" autoComplete={reg ? "new-password" : "current-password"} required minLength={reg ? 8 : 1} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
        {reg && codeNeeded && <label className="field">Uitnodigingscode<input type="text" required value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} /></label>}
        {err && <p className="bad" role="alert">{err}</p>}
        <div className="row"><button className="btn go" disabled={busy}>{reg ? "Account maken" : "Inloggen"}</button><button type="button" className="link" onClick={() => { setMode(reg ? "login" : "register"); setErr(""); }}>{reg ? "Ik heb al een account" : "Nieuw account maken"}</button></div>
      </form>
    </Win>
  );
}

function NewGame({ onStart, onBack }: { onStart: (g: GameState) => void; onBack: () => void }) {
  const [name, setName] = useState(""); const [club, setClub] = useState(8); const [pts, setPts] = useState<2 | 3>(2);
  const stars = (s: number) => "★".repeat(Math.max(1, Math.round((s - 2) / 1.2))).padEnd(5, "☆");
  return (
    <Win title="Nieuw spel">
      <form className="col" onSubmit={(e) => { e.preventDefault(); onStart(createGame({ seed: crypto.getRandomValues(new Int32Array(1))[0], manager: name, club, winPoints: pts })); }}>
        <div className="grid2">
          <label className="field">Jouw naam<input type="text" maxLength={24} required value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="field">Punten voor een overwinning<select value={pts} onChange={(e) => setPts(Number(e.target.value) as 2 | 3)}><option value={2}>2 punten, zoals in 1994</option><option value={3}>3 punten, zoals nu</option></select></label>
        </div>
        <div className="grid2">
          {[0, 1].map((d) => (
            <fieldset key={d} className="box" style={{ margin: 0, gap: 0 }}>
              <legend style={{ fontFamily: "var(--kop)", padding: "0 6px" }}>{d ? "Eerste Divisie" : "Eredivisie"}</legend>
              {CLUBS.map((c, i) => (i < 18) === !d && (
                <label key={i} className="row" style={{ cursor: "pointer", background: club === i ? "#ffeaa0" : undefined, padding: "2px 4px", flexWrap: "nowrap" }}>
                  <input type="radio" name="club" checked={club === i} onChange={() => setClub(i)} /><Shirt colors={[c[4], c[5]]} size={24} /><span style={{ flex: 1 }}>{c[0]}</span><span aria-label={`Sterkte ${c[3]}`}>{stars(c[3])}</span>
                </label>
              ))}
            </fieldset>
          ))}
        </div>
        <p className="muted">Clubs en spelers zijn verzonnen. In het spel kun je alle namen aanpassen bij Instellingen.</p>
        <div className="row"><button className="btn go">Teken het contract</button><Btn onClick={onBack}>Terug</Btn></div>
      </form>
    </Win>
  );
}
