// Alle gegevens van een spel zijn gewone JSON. Daardoor kan dezelfde motor in de
// browser draaien (eigen spel) en later op de server (samen online).

export type Pos = "K" | "V" | "M" | "A";
export type Character = "leider" | "heethoofd" | "gevoelig" | "werker" | "diva" | "grapjas" | "koel";

export interface Player {
  id: number;
  name: string;
  age: number;
  pos: Pos;
  /** Vaardigheid 1-10, met decimalen achter de schermen. */
  skill: number;
  /** Vorm 1-20. */
  form: number;
  /** Conditie 0-100. */
  con: number;
  /** Moraal 0-100. */
  mor: number;
  char: Character;
  /** Salaris per week in guldens. */
  wage: number;
  /** Aantal seizoenen dat het contract nog loopt, dit seizoen meegerekend. */
  contract: number;
  inj: number;
  injName?: string;
  sus: number;
  yel: number;
  apps: number;
  goals: number;
  assists: number;
  ratingSum: number;
  listed?: boolean;
}

export interface Tactics {
  formation: string;
  /** -2 (muur) tot 2 (alles naar voren). */
  style: number;
  /** 0 (rustig) tot 4 (keihard). */
  aggr: number;
  trap: boolean;
  counter: boolean;
  penalty?: number;
  freekick?: number;
  captain?: number;
}

export type TrainKind =
  | "conditie" | "techniek" | "corners" | "vrijetrap" | "strafschop"
  | "buitenspel" | "gymnastiek" | "herstel" | "teamgeest" | "vrij";

export interface SetPieces {
  corner: number;
  freekick: number;
  penalty: number;
  offside: number;
  gym: number;
}

export interface Stand { name: string; stand: number; seat: number }
export type Facility = "training" | "jeugd" | "medisch" | "fanshop" | "horeca";
export interface Build { label: string; weeks: number; stand?: number; addStand?: number; addSeat?: number; fac?: Facility }

export interface SponsorDeal { name: string; weekly: number; perWin: number; title: number; years: number }
export interface SponsorOffer extends SponsorDeal { patience: number; max: number; mood: number; gone?: boolean }

/** Alles wat alleen een door een mens geleide club bijhoudt. */
export interface Ops {
  training: TrainKind[];
  set: SetPieces;
  priceStand: number;
  priceSeat: number;
  stands: Stand[];
  fac: Record<Facility, number>;
  builds: Build[];
  sponsor?: SponsorDeal;
  sponsorOffers: SponsorOffer[];
  boards: number;
  loan: number;
  ledger: Record<string, number>;
  cashHistory: number[];
  goal: number;
  campDone: boolean;
  prDone: number;
}

export interface Club {
  id: number;
  name: string;
  short: string;
  ground: string;
  div: 0 | 1;
  str: number;
  colors: [string, string];
  base: number;
  cap: number;
  fans: number;
  cash: number;
  players: Player[];
  xi: number[];
  bench: number[];
  tactics: Tactics;
  ops?: Ops;
}

export interface Foreign { id: number; name: string; short: string; str: number; colors: [string, string]; land: string }

export interface Fixture { h: number; a: number; s?: [number, number] }

export interface Tie {
  a: number;
  b: number;
  leg1?: [number, number];
  leg2?: [number, number];
  pens?: [number, number];
  winner?: number;
}
export interface Cup { key: "cup" | "euro"; name: string; round: number; ties: Tie[]; byes: number[]; log: { name: string; ties: Tie[] }[]; winner?: number }

export interface Slot { week: number; day: "wo" | "za"; kind: "friendly" | "league" | "cup" | "euro" | "end"; round: number; leg?: 1 | 2 }

export interface Choice { label: string }
export interface Msg {
  id: number;
  from: string;
  title: string;
  text: string;
  event?: string;
  choices?: Choice[];
  data?: Record<string, number | string>;
  answer?: string;
  read?: boolean;
}
export interface News { week: number; title: string; text: string }

export interface SeasonLine { season: number; club: string; div: 0 | 1; pos: number; cup: string; euro: string }

export interface Manager {
  id: string;
  name: string;
  club: number;
  rep: number;
  board: number;
  inbox: Msg[];
  history: SeasonLine[];
  trophies: string[];
  won: number;
  drawn: number;
  lost: number;
  jobless?: number[];
  nationalCoach?: boolean;
  /** Clubs die even niet meer over een speler willen praten: speler en de week waarin het weer kan. */
  cold?: Record<number, number>;
}

export interface MarketEntry { pid: number; club: number; ask: number }

export interface SeasonSummary {
  season: number;
  champion: string;
  champion1: string;
  cup: string;
  euro: string;
  relegated: string[];
  promoted: string[];
  topscorer: string;
  left: string[];
  youth: string[];
  jobOffers: number[];
  national: boolean;
  prize: number;
}

export interface GameState {
  v: 1;
  rng: number;
  nextId: number;
  season: number;
  slotIx: number;
  slots: Slot[];
  winPoints: 2 | 3;
  clubs: Club[];
  foreign: Foreign[];
  fixtures: [Fixture[][], Fixture[][]];
  cup: Cup;
  euro: Cup;
  friendly: Record<number, number[]>;
  managers: Manager[];
  market: MarketEntry[];
  news: News[];
  teamOfWeek: { pid: number; name: string; club: string; pos: Pos; rating: number }[];
  summary?: SeasonSummary;
}

/* ---------- Wedstrijd ---------- */

export type SceneKind = "solo" | "cross" | "long" | "one" | "freekick" | "corner" | "penalty";
export type Outcome = "goal" | "save" | "post" | "wide" | "over" | "block" | "offside";
export interface Scene { kind: SceneKind; outcome: Outcome; side: 0 | 1; seed: number; shooter: string; keeper: string }

export interface LivePlayer {
  id: number; name: string; pos: Pos; slot: Pos;
  skill: number; form: number; con: number; mor: number; char: Character;
  rating: number; yel: number; red?: boolean; inj?: number; injName?: string;
  goals: number; assists: number; played: boolean;
  /** Leeftijd, en doelpunten en duels van voor deze wedstrijd. Alleen voor het commentaar. */
  age?: number; sg?: number; sa?: number;
}
export interface Side {
  club: number; name: string; short: string; colors: [string, string];
  xi: LivePlayer[]; bench: LivePlayer[]; off: LivePlayer[];
  subs: number; formation: string; style: number; aggr: number; trap: boolean; counter: boolean;
  penalty?: number; freekick?: number; captain?: number;
  set: SetPieces; boost: number; human: boolean;
  shots: number; onTarget: number; corners: number; fouls: number; poss: number;
  bonus?: number;
}
export type Weather = "mooi" | "wind" | "kou" | "regen";
export type Phase = "pre" | "h1" | "ht" | "h2" | "etb" | "et" | "pens" | "done";
export interface MatchEvent {
  min: number;
  clock: string;
  t: "kickoff" | "half" | "full" | "chance" | "goal" | "card" | "red" | "injury" | "sub" | "info" | "penkick" | "extra";
  side?: 0 | 1;
  lines: string[];
  scene?: Scene;
  /** Hoeveel regels pas na de afloop komen. Standaard één. */
  tail?: number;
  /** Het publiek zingt. */
  song?: boolean;
  score: [number, number];
}
export interface Match {
  rng: number;
  kind: Slot["kind"];
  home: Side;
  away: Side;
  minute: number;
  endAt: number;
  phase: Phase;
  score: [number, number];
  knockout: boolean;
  /** Uitslag van het eerste duel, gezien vanuit deze thuisploeg en uitploeg. */
  first?: [number, number];
  pens?: [number, number];
  penTaken?: [number, number];
  winner?: 0 | 1;
  att: number;
  events: MatchEvent[];
  weather?: Weather;
  said?: string[];
  ref: string;
  /** Plaats in het wedstrijdprogramma, om de uitslag terug te boeken. */
  ix: number;
}
