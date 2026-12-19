import type { Match, MatchEvent } from "../../engine";

/** Wat de verslaggever nodig heeft. In de tests zijn dit nepversies. */
export interface Booth {
  /** Alle opgenomen zinnen per soort, met hun lengte in seconden. */
  lines(): Record<string, { id: string; sec: number }[]>;
  play(id: string): void;
  stop(): void;
  now(): number;
  /** Nooit de dobbelsteen van de wedstrijd: het geluid mag de uitslag niet veranderen. */
  random(): number;
}
const FILL = 0, NORMAL = 1, BIG = 2, GOAL = 3;
interface Want { group: string; prio: number; only?: number[]; until: number }

// Blijft bewaard tussen wedstrijden, zodat de volgende niet met dezelfde zin begint.
const used: Record<string, string[]> = {};

/** Bepaalt wanneer de radioverslaggever iets zegt, en vooral wanneer niet. */
export class Reporter {
  fast = false;
  private busy = 0; private prio = -1; private waiting?: Want;
  private hot = 0; private fills = 0; private lastFill = -1e9; private once = new Set<string>();
  constructor(private b: Booth, private me: 0 | 1) {}

  get talking() { return this.b.now() < this.busy; }
  silence() { this.waiting = undefined; if (this.talking) this.b.stop(); this.busy = 0; this.prio = -1; }

  private say(group: string, prio: number, o: { p?: number; only?: number[]; patient?: boolean } = {}): boolean {
    const t = this.b.now();
    if (o.p !== undefined && this.b.random() >= o.p) return false;
    if (this.talking && prio <= this.prio) {
      if (o.patient) this.waiting = { group, prio, only: o.only, until: t + 7000 };
      return false;
    }
    // Na een zin even niets. Alleen grote momenten wachten daar niet op.
    if (prio <= NORMAL && t < this.busy + 900) return false;
    const all = this.b.lines()[group] ?? [], pool = o.only ? all.filter((x) => o.only!.includes(Number(x.id.split("-").pop()))) : all;
    if (!pool.length) return false;
    const seen = (used[group] ??= []), keep = Math.max(1, Math.floor(pool.length / 2));
    const recent = seen.filter((id) => pool.some((x) => x.id === id)).slice(-Math.min(keep, pool.length - 1 || 0));
    const fresh = pool.length > 1 ? pool.filter((x) => !recent.includes(x.id)) : pool;
    const x = fresh[Math.floor(this.b.random() * fresh.length)] ?? fresh[0];
    seen.push(x.id); if (seen.length > 12) seen.shift();
    if (this.talking) this.b.stop();
    if (prio >= BIG) this.waiting = undefined;
    this.b.play(x.id); this.busy = t + x.sec * 1000 + 120; this.prio = prio;
    return true;
  }
  /** Roep dit elk beeld aan: zegt wat moest wachten. */
  tick() {
    const w = this.waiting;
    if (!w || this.talking) return;
    this.waiting = undefined;
    if (this.b.now() < w.until) this.say(w.group, w.prio, { only: w.only });
  }
  /** De aanloop van een kans begint. Verklapt de afloop niet. */
  build(e: MatchEvent) {
    const k = e.scene!.kind; this.hot = e.min;
    if (k === "penalty") this.say("penalty", BIG, { only: e.t === "penkick" ? [3, 4] : undefined, p: e.t === "penkick" ? 0.5 : 1 });
    else if (this.fast) return;
    else if (k === "freekick") this.say("vrije_trap", NORMAL, { p: 0.8 });
    else if (k === "cross" || k === "corner") this.say("kans_voorzet", NORMAL, { p: 0.6 });
    else this.say("kans_schot", NORMAL, { p: 0.6 });
  }
  /** De afloop is te zien. */
  result(e: MatchEvent) {
    const o = e.scene!.outcome, mine = e.side === this.me; this.hot = e.min;
    if (o === "goal") {
      if (e.t === "penkick") { this.say(mine ? "doelpunt_voor" : "doelpunt_tegen", BIG, { only: mine ? [3, 5, 7] : [3, 4, 6], p: 0.8 }); return; }
      const d = e.score[this.me] - e.score[this.me ? 0 : 1];
      const late = mine && e.min >= 85 && (d === 0 || d === 1);
      if (!(late && this.say("doelpunt_laat", GOAL))) this.say(mine ? "doelpunt_voor" : "doelpunt_tegen", GOAL);
      return;
    }
    if (this.fast && e.scene!.kind !== "penalty") return;
    const g = { save: "redding", post: "hout", wide: "naast", over: "over", block: "geblokt", offside: "buitenspel" }[o];
    this.say(g, BIG, { p: o === "post" || e.scene!.kind === "penalty" ? 1 : 0.75 });
  }
  /** Al het andere dat gebeurt. */
  event(e: MatchEvent) {
    if (e.t === "kickoff") { this.hot = e.min; if (e.min < 90) this.say(e.min < 45 ? "aftrap" : "tweede_helft", NORMAL, { patient: true }); }
    else if (e.t === "half") this.say("rust", BIG, { patient: true });
    else if (e.t === "full") this.say("eindsignaal", BIG, { patient: true });
    else if (e.t === "extra") this.say("verlenging", BIG, { patient: true });
    else if (e.t === "red") { this.hot = e.min; this.say("rood", BIG, { patient: true }); }
    else if (e.t === "injury") { this.hot = e.min; if (!this.fast) this.say("blessure", NORMAL, { patient: true }); }
    else if (e.t === "card") { this.hot = e.min; if (!this.fast) this.say("geel", NORMAL, { p: 0.65 }); }
  }
  /** Er ging een minuut voorbij zonder iets bijzonders. */
  minute(m: Match) {
    const t = this.b.now(), diff = Math.abs(m.score[0] - m.score[1]);
    if (this.fast || this.talking || (m.phase !== "h1" && m.phase !== "h2" && m.phase !== "et")) return;
    const end = (m.phase === "h2" && m.minute >= 85) || (m.phase === "et" && m.minute >= 115);
    if (end && diff <= 1 && !this.once.has("slot" + m.phase)) { if (this.say("slotfase", FILL)) this.once.add("slot" + m.phase); return; }
    if (end || this.fills >= 4 || t - this.lastFill < 12000) return;
    const big = diff >= 3 && !this.once.has("ruim" + m.phase);
    if (!big && m.minute - this.hot < 10) return;
    if (this.say(big ? "ruim" : "saai", FILL, { p: big ? 0.25 : 0.4 })) { this.fills++; this.lastFill = t; if (big) this.once.add("ruim" + m.phase); }
  }
}
