#!/usr/bin/env node
// Maakt de stem en de geluidseffecten met ElevenLabs. Draai dit zelf, op je eigen computer: npm run geluid -- --help
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = process.env.AFTRAP_MAP ?? join(dirname(fileURLToPath(import.meta.url)), "../..");
const API = process.env.ELEVENLABS_TEST_URL ?? "https://api.elevenlabs.io";
const OUT = join(ROOT, "public/audio"), MAN = join(OUT, "manifest.json");
const STEM = { model: "eleven_v4", taal: "nl", formaat: "mp3_44100_64", instellingen: { stability: 0.5, similarity_boost: 0.75 } };
const FX = { model: "eleven_text_to_sound_v3", formaat: "mp3_44100_128", perSeconde: 40 };
const PROEF = ["saai-1", "penalty-3", "naast-3", "doelpunt_voor-2", "doelpunt_tegen-1", "fluit_aftrap-1", "publiek_geroezemoes-1", "juich_thuis-1"];

const HELP = `Gebruik: npm run geluid -- [opties]

  --dry-run         Toon wat er gemaakt zou worden en wat het kost. Maakt niets.
  --proef           Maak alleen de proef: 5 zinnen en 3 effecten.
  --alleen <code>   Maak deze regel(s) opnieuw, bijvoorbeeld --alleen doelpunt_voor-3 of --alleen naast-1,hout-2
  --max <credits>   Andere bovengrens dan 15000.
  --help            Deze uitleg.

In .env.local moeten ELEVENLABS_API_KEY en ELEVENLABS_VOICE_ID staan.`;

const stop = (t) => { console.error(`\n${t}`); process.exit(1); };
const nl = (n) => Math.round(n).toLocaleString("nl-NL");

const a = process.argv.slice(2), opt = { dry: false, proef: false, alleen: [], max: 15000 };
for (let i = 0; i < a.length; i++) {
  if (a[i] === "--dry-run") opt.dry = true;
  else if (a[i] === "--proef") opt.proef = true;
  else if (a[i] === "--alleen") { const v = a[++i]; if (!v || v.startsWith("--")) stop("Zet achter --alleen een code, bijvoorbeeld naast-1."); opt.alleen.push(...v.split(",").map((x) => x.trim()).filter(Boolean)); }
  else if (a[i] === "--max") { opt.max = Number(a[++i]); if (!(opt.max > 0)) stop("Zet achter --max een aantal credits."); }
  else if (a[i] === "--help") { console.log(HELP); process.exit(0); }
  else stop(`Onbekende optie: ${a[i]}\n\n${HELP}`);
}

function env() {
  const p = join(ROOT, ".env.local"), out = {};
  if (existsSync(p)) for (const l of readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(l);
    if (m) out[m[1]] = /^(["']).*\1$/.test(m[2]) ? m[2].slice(1, -1) : m[2].replace(/\s+#.*$/, "");
  }
  return out;
}
const { ELEVENLABS_API_KEY: key, ELEVENLABS_VOICE_ID: voice } = env();

const json = (p) => JSON.parse(readFileSync(p, "utf8"));
const sha = (x) => createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 24);
const regels = json(join(ROOT, "tools/audio/regels.json")), effecten = json(join(ROOT, "tools/audio/effecten.json"));
const items = [
  ...Object.entries(regels).flatMap(([groep, c]) => c.regels.map((tekst, i) => ({ id: `${groep}-${i + 1}`, groep, soort: "stem", tekst, credits: tekst.length, hash: sha(["stem", tekst, voice ?? "", STEM]) }))),
  ...effecten.flatMap((e) => Array.from({ length: e.varianten }, (_, i) => ({ id: `${e.id}-${i + 1}`, groep: e.id, soort: "effect", tekst: e.prompt, lus: !!e.lus, seconden: e.seconden, invloed: e.invloed, credits: Math.ceil(e.seconden * FX.perSeconde), hash: sha(["effect", e.prompt, e.seconden, e.invloed, !!e.lus, i, FX]) }))),
];
const byId = new Map(items.map((x) => [x.id, x]));
if (byId.size !== items.length) stop("Er staan twee keer dezelfde codes in regels.json en effecten.json.");
for (const id of opt.alleen) if (!byId.has(id)) stop(`De code "${id}" bestaat niet. Codes staan in de zinnenlijst, bijvoorbeeld doelpunt_voor-3.`);

const old = existsSync(MAN) ? json(MAN).bestanden ?? {} : {};
const file = (x) => `${x.soort}/${x.id}.mp3`;
const good = (x) => old[x.id]?.hash === x.hash && existsSync(join(OUT, old[x.id].bestand));
let todo = opt.alleen.length ? opt.alleen.map((id) => byId.get(id)) : items.filter((x) => !good(x));
if (opt.proef && !opt.alleen.length) todo = todo.filter((x) => PROEF.includes(x.id));
todo = [...new Set(todo)];

// Is een regel alleen van plek veranderd, dan bestaat het geluid al onder een andere code. Dat kost niets.
const moved = new Map();
if (!opt.alleen.length) for (const x of todo) { const f = Object.values(old).find((o) => o.hash === x.hash && existsSync(join(OUT, o.bestand))); if (f) moved.set(x.id, f.bestand); }
const make = todo.filter((x) => !moved.has(x.id)), sum = make.reduce((s, x) => s + x.credits, 0);
const n = (s) => make.filter((x) => x.soort === s).length, c = (s) => make.filter((x) => x.soort === s).reduce((t, x) => t + x.credits, 0);

console.log(`${opt.proef ? "Proef" : opt.alleen.length ? "Opnieuw maken" : "Alles"}: ${make.length} bestanden, geschat ${nl(sum)} credits.`);
console.log(`  Stem:      ${n("stem")} bestanden, ${nl(c("stem"))} credits`);
console.log(`  Effecten:  ${n("effect")} bestanden, ${nl(c("effect"))} credits`);
if (!opt.proef && !opt.alleen.length) console.log(`  Al klaar:  ${items.length - todo.length} bestanden${moved.size ? `, en ${moved.size} alleen van naam veranderd` : ""}`);
if (opt.dry) { if (!voice) console.log("\nEr staat nog geen ELEVENLABS_VOICE_ID in .env.local. Daarom telt elke zin als nieuw."); console.log("\nDit was een proefberekening. Er is niets gemaakt."); process.exit(0); }
if (sum > opt.max) stop(`Dat is meer dan de grens van ${nl(opt.max)} credits. Er is niets gemaakt. Wil je dit toch, gebruik dan --max ${Math.ceil(sum / 1000) * 1000}.`);
if (make.length && !key) stop("ELEVENLABS_API_KEY ontbreekt in .env.local. Er is niets gemaakt.");
if (make.some((x) => x.soort === "stem") && !voice) stop("ELEVENLABS_VOICE_ID ontbreekt in .env.local. Er is niets gemaakt.");
if (existsSync(join(ROOT, ".git"))) try { execFileSync("git", ["check-ignore", "-q", ".env.local"], { cwd: ROOT }); } catch { stop("Let op: git negeert .env.local niet, dus je sleutel kan op GitHub belanden. Zet .env.local eerst in .gitignore."); }

const man = { ...old };
for (const s of ["stem", "effect"]) mkdirSync(join(OUT, s), { recursive: true });
function save() {
  // Alleen wat nog in de lijsten staat, in vaste volgorde.
  const b = {}; for (const x of items) if (man[x.id]) b[x.id] = man[x.id];
  writeFileSync(`${MAN}.tmp`, `${JSON.stringify({ versie: 1, bestanden: b }, null, 1)}\n`); renameSync(`${MAN}.tmp`, MAN);
}
const entry = (x, buf) => ({ bestand: file(x), groep: x.groep, soort: x.soort, ...(x.lus ? { lus: true } : {}), tekst: x.tekst, seconden: Math.round((buf.length * 8) / (x.soort === "stem" ? 64 : 128)) / 1000, hash: x.hash });
// Eerst alles inlezen en dan pas schrijven, anders overschrijven verhuizende regels elkaar.
for (const [id, buf] of [...moved].map(([id, f]) => [id, readFileSync(join(OUT, f))])) { const x = byId.get(id); writeFileSync(join(OUT, file(x)), buf); man[id] = entry(x, buf); }
if (moved.size) save();

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const uitleg = { 401: "De API-sleutel klopt niet.", 402: "Je hebt niet genoeg credits.", 403: "Deze sleutel mag dit niet. Geef hem toegang tot Text to Speech en Sound Effects.", 404: "De stem is niet gevonden. Controleer ELEVENLABS_VOICE_ID." };
async function call(x) {
  const [path, body] = x.soort === "stem"
    ? [`/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=${STEM.formaat}`, { text: x.tekst, model_id: STEM.model, language_code: STEM.taal, voice_settings: STEM.instellingen }]
    : [`/v1/sound-generation?output_format=${FX.formaat}`, { text: x.tekst, model_id: FX.model, duration_seconds: x.seconden, prompt_influence: x.invloed, loop: x.lus }];
  for (let t = 0; ; t++) {
    const r = await fetch(API + path, { method: "POST", headers: { "xi-api-key": key, "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(180_000) });
    if (r.ok) {
      const buf = Buffer.from(await r.arrayBuffer());
      if (!/^audio\//.test(r.headers.get("content-type") ?? "") || buf.length < 400) throw new Error("ElevenLabs stuurde geen geluid terug.");
      return { buf, cost: Number(r.headers.get("character-cost") ?? r.headers.get("x-character-count")) || x.credits };
    }
    if ((r.status === 429 || r.status === 503) && t < 5) { await wait(1500 * 2 ** t * (process.env.ELEVENLABS_TEST_URL ? 0.01 : 1)); continue; }
    const d = await r.json().catch(() => ({})), why = typeof d.detail === "string" ? d.detail : d.detail?.message ?? JSON.stringify(d.detail ?? "");
    const e = new Error(`${uitleg[r.status] ?? `Fout ${r.status}.`} ${why}`.trim()); e.fatal = [401, 402, 403, 404].includes(r.status) || /quota|credits/i.test(why); throw e;
  }
}
let used = 0, done = 0, halt = ""; const bad = [], queue = [...make];
async function worker() {
  while (queue.length && !halt) {
    const x = queue.shift();
    try {
      const { buf, cost } = await call(x); used += cost;
      const p = join(OUT, file(x)); writeFileSync(`${p}.tmp`, buf); renameSync(`${p}.tmp`, p);
      man[x.id] = entry(x, buf); save();
      console.log(`  ${String(++done).padStart(3)}/${make.length}  ${x.id}`);
      if (used > opt.max) halt = `De grens van ${nl(opt.max)} credits is bereikt.`;
    } catch (e) { bad.push(x.id); console.error(`  MISLUKT  ${x.id}: ${e.message}`); if (e.fatal) halt = "Gestopt, want de volgende zouden ook mislukken."; }
  }
}
await Promise.all([worker(), worker()]);
save();
if (!opt.proef && !opt.alleen.length && !bad.length && !halt) for (const [id, o] of Object.entries(old)) if (!byId.has(id)) rmSync(join(OUT, o.bestand), { force: true });
console.log(`\nKlaar: ${done} gemaakt, ongeveer ${nl(used)} credits gebruikt.`);
if (halt) console.log(halt);
if (bad.length) { console.log(`Niet gelukt: ${bad.join(", ")}. Draai hetzelfde commando nog eens; wat klaar is, wordt overgeslagen.`); process.exit(1); }
console.log("Luisteren: npm run dev, en open http://localhost:3000/audio/luister.html");
