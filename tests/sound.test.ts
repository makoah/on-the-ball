import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as E from "../src/engine";
import { Reporter, type Booth } from "../src/client/sound/reporter";
import { rms, trim, weave } from "../src/client/sound/mix";

const regels: Record<string, { regels: string[] }> = JSON.parse(readFileSync("tools/audio/regels.json", "utf8"));
const LINES = Object.fromEntries(Object.entries(regels).map(([g, c]) => [g, c.regels.map((t, i) => ({ id: `${g}-${i + 1}`, sec: 1 + t.length / 18 }))]));
const match = (seed: number) => { const g = E.createGame({ seed, manager: "T", club: 2, winPoints: 2 }); const s = E.startSlot(g), m = s.matches[s.mine[g.managers[0].id]]; m.knockout = seed % 4 === 0; return m; };

/** Speelt een wedstrijd af zoals het scherm dat doet, met een nepklok en een nepstem. */
function listen(m: E.Match, speed = 1, lines: Booth["lines"] = () => LINES) {
  let t = 0, end = 0, cur = ""; const log: { id: string; at: number; end: number; why?: E.MatchEvent; cut?: string }[] = [], overlaps: string[] = [];
  const sec = new Map(Object.values(LINES).flat().map((x) => [x.id, x.sec]));
  const me: 0 | 1 = m.home.human ? 0 : 1; let why: E.MatchEvent | undefined;
  const r = new Reporter({ lines, now: () => t, random: Math.random, stop() { const l = log.at(-1); if (l && t < end) { l.end = t; l.cut = "ja"; } end = t; cur = ""; },
    play(id) { if (cur && t < end) overlaps.push(`${cur} en ${id}`); cur = id; end = t + sec.get(id)! * 1000; log.push({ id, at: t, end, why }); } }, me);
  r.fast = speed === 2;
  const pass = (ms: number) => { for (let i = 0; i < ms; i += 50) { t += 50; r.tick(); } };
  for (let guard = 0; m.phase !== "done" && guard < 400; guard++) {
    let evs: E.MatchEvent[];
    if (m.phase === "ht" || m.phase === "etb") { pass(4000); const f = m.events.length; E.resume(m); evs = m.events.slice(f); } else { pass([900, 480, 170][speed]); evs = E.step(m); }
    if (!evs.some((e) => e.t !== "info")) r.minute(m);
    for (const e of evs) {
      why = e;
      if (e.scene) { r.build(e); pass(3900 / (speed === 2 ? 1.5 : 1)); r.result(e); pass(e.t === "goal" ? 4300 : 1900); pass(500); }
      else { r.event(e); pass(e.song ? 2600 : e.t === "info" ? 700 : 1500); }
    }
  }
  pass(9000);
  return { log, overlaps, me, t };
}

describe("verslaggever", () => {
  it("verandert geen enkele uitslag, en verbruikt niets van de dobbelsteen", () => {
    for (let s = 1; s <= 40; s++) {
      const a = match(s), b = match(s); E.playOut(a); listen(b, s % 3);
      expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    }
  });
  it("praat nooit door zichzelf heen, en herhaalt een zin niet kort na elkaar", () => {
    for (let s = 1; s <= 60; s++) {
      const { log, overlaps } = listen(match(s), s % 3);
      expect(overlaps).toEqual([]);
      for (let i = 1; i < log.length; i++) { expect(log[i].at).toBeGreaterThanOrEqual(log[i - 1].end); expect(log[i].id).not.toBe(log[i - 1].id); }
    }
  });
  it("meldt elk doelpunt, aan de goede kant, en kapt een doelpunt nooit af voor iets kleiners", () => {
    let n = 0, cutNormal = 0;
    for (let s = 1; s <= 80; s++) {
      const m = match(s), { log, me } = listen(m, s % 3);
      for (const e of m.events) if (e.t === "goal") {
        const l = log.find((x) => x.why === e && x.id.startsWith("doelpunt_")); expect(l).toBeTruthy(); n++;
        const d = e.score[me] - e.score[me ? 0 : 1], g = l!.id.split("-")[0];
        if (e.side !== me) expect(g).toBe("doelpunt_tegen"); else expect(g).toBe(e.min >= 85 && (d === 0 || d === 1) ? "doelpunt_laat" : "doelpunt_voor");
      }
      log.forEach((l, i) => { if (l.cut && /^doelpunt/.test(l.id)) expect(log[i + 1].id).toMatch(/^doelpunt/); if (l.cut) cutNormal++; });
    }
    expect(n).toBeGreaterThan(80); expect(cutNormal).toBeGreaterThan(0);
  });
  it("zegt alleen wat bij de gebeurtenis past", () => {
    const want: Record<string, string> = { save: "redding", post: "hout", wide: "naast", over: "over", block: "geblokt", offside: "buitenspel" };
    for (let s = 1; s <= 60; s++) for (const l of listen(match(s)).log) {
      const g = l.id.split("-")[0], e = l.why;
      if (Object.values(want).includes(g)) expect(want[e!.scene!.outcome]).toBe(g);
      if (g === "rood") expect(e!.t).toBe("red"); if (g === "geel") expect(e!.t).toBe("card");
    }
  });
  it("laat stiltes vallen, en zegt bij snel spelen alleen het belangrijkste", () => {
    let talk = 0, all = 0;
    for (let s = 1; s <= 40; s++) { const r = listen(match(s)); talk += r.log.reduce((a, l) => a + l.end - l.at, 0); all += r.t; }
    expect(talk / all).toBeLessThan(0.6); expect(talk / all).toBeGreaterThan(0.1);
    for (let s = 1; s <= 40; s++) for (const l of listen(match(s), 2).log) expect(l.id).not.toMatch(/^(saai|ruim|slotfase|geel|kans|vrije|blessure)/);
  });
  it("blijft stil als er geen opnames zijn", () => { expect(listen(match(3), 1, () => ({})).log).toEqual([]); });
});

describe("rekenen met geluid", () => {
  it("laat een lus zonder sprong rondlopen", () => {
    const x = new Float32Array(44100).map((_, i) => Math.sin(i * 0.0613) * 0.5), [w] = weave([x], 8000);
    let step = 0; for (let i = 1; i < x.length; i++) step = Math.max(step, Math.abs(x[i] - x[i - 1]));
    expect(w.length).toBe(36100); expect(Math.abs(w[0] - w[w.length - 1])).toBeLessThan(step * 1.6);
    expect(rms([w])).toBeGreaterThan(0.25);
  });
  it("knipt stilte weg", () => { const x = new Float32Array(1000); x.fill(0.5, 200, 700); expect(trim([x])).toEqual({ from: 200, to: 700 }); });
});

describe("genereerscript", () => {
  const dir = mkdtempSync(join(tmpdir(), "aftrap-")); let url = "", calls: { path: string; body: Record<string, unknown>; key?: string }[] = [], fail = 0, status = 429;
  const srv = createServer((q, r) => { let b = ""; q.on("data", (d) => (b += d)).on("end", () => {
    if (fail > 0) { fail--; r.writeHead(status, { "content-type": "application/json" }).end('{"detail":{"message":"nep"}}'); return; }
    calls.push({ path: q.url!, body: JSON.parse(b), key: q.headers["xi-api-key"] as string }); r.writeHead(200, { "content-type": "audio/mpeg" }).end(Buffer.alloc(8000, 1)); }); });
  const run = (...a: string[]) => new Promise<{ code: number; out: string }>((ok) => execFile("node", ["tools/audio/maak.mjs", ...a], { env: { ...process.env, AFTRAP_MAP: dir, ELEVENLABS_TEST_URL: url } }, (e, o, x) => ok({ code: e ? Number(e.code) : 0, out: o + x })));
  const man = () => JSON.parse(readFileSync(join(dir, "public/audio/manifest.json"), "utf8")).bestanden;
  beforeAll(async () => { cpSync("tools/audio", join(dir, "tools/audio"), { recursive: true }); await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r)); url = `http://127.0.0.1:${(srv.address() as { port: number }).port}`; });
  afterAll(() => { srv.close(); });
  it("doet alles wat is afgesproken", async () => {
    let r = await run("--dry-run"); expect(r.code).toBe(0); expect(r.out).toMatch(/155 bestanden/); expect(calls.length).toBe(0);
    r = await run("--proef"); expect(r.code).toBe(1); expect(r.out).toMatch(/API_KEY ontbreekt/);
    writeFileSync(join(dir, ".env.local"), 'ELEVENLABS_API_KEY="geheim123"\nELEVENLABS_VOICE_ID=stem1\n');
    r = await run("--max", "100"); expect(r.code).toBe(1); expect(calls.length).toBe(0);
    fail = 2; r = await run("--proef"); expect(r.code).toBe(0); expect(calls.length).toBe(8); expect(Object.keys(man()).length).toBe(8);
    const v = calls.find((c) => c.path.includes("text-to-speech"))!, x = calls.find((c) => c.body.loop)!;
    expect(v.path).toContain("/stem1?"); expect(v.body).toMatchObject({ model_id: "eleven_v4", language_code: "nl" }); expect(x.body).toMatchObject({ model_id: "eleven_text_to_sound_v3", duration_seconds: 25 });
    calls = []; r = await run("--proef"); expect(calls.length).toBe(0);
    r = await run(); expect(r.code).toBe(0); expect(calls.length).toBe(147); expect(r.out).not.toContain("geheim123"); expect(JSON.stringify(man())).not.toMatch(/geheim123|stem1/);
    calls = []; await run("--alleen", "naast-2"); expect(calls.length).toBe(1);
    const p = join(dir, "tools/audio/regels.json"), j = JSON.parse(readFileSync(p, "utf8")); j.naast.regels.splice(0, 1); j.over.regels[0] = "[groans] Iets anders."; writeFileSync(p, JSON.stringify(j));
    calls = []; r = await run(); expect(r.code).toBe(0); expect(calls.map((c) => c.body.text)).toEqual(["[groans] Iets anders."]); expect(man()["naast-5"]).toBeUndefined();
    status = 401; fail = 99; r = await run("--alleen", "naast-1,naast-2,naast-3,over-1"); expect(r.code).toBe(1); expect(r.out).toMatch(/sleutel klopt niet/); expect(fail).toBeGreaterThanOrEqual(97);
  }, 60000);
});
