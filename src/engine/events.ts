import { book } from "./finance";
import { chance, clamp, pick, rnd } from "./rng";
import { sellTo } from "./transfers";
import type { Club, GameState, Manager, Msg, Player } from "./types";

interface Ctx { g: GameState; m: Manager; c: Club; p: Player }
interface Ev {
  id: string; from: string; title: string; text: string; w?: (x: Ctx) => number;
  choices: [label: string, run: (x: Ctx) => string][];
}
const mor = (p: Player, n: number) => { p.mor = clamp(p.mor + n, 0, 100); };
const team = (c: Club, n: number) => c.players.forEach((p) => mor(p, n));
const fans = (c: Club, n: number) => { c.fans = clamp(c.fans + n, 0, 100); };
const board = (m: Manager, n: number) => { m.board = clamp(m.board + n, 0, 100); };

// {p} is een speler, {c} de club
const EVENTS: Ev[] = [
  { id: "disco", from: "De Telegraafpaal", title: "Gezien in de discotheek", text: "{p} is om half vier 's nachts gezien in discotheek De Spiegelbal, dansend op een tafel. Wat doe je?", choices: [
    ["Boete geven (f 2.500)", ({ c, p }) => { book(c, "Overig", 2500); mor(p, p.char === "gevoelig" || p.char === "diva" ? -14 : -5); return `${p.name} betaalt, in muntjes.`; }],
    ["Door de vingers zien", ({ c, p }) => { mor(p, 6); p.con = clamp(p.con - 8, 5, 100); team(c, -1); return "De rest van de selectie heeft het ook gehoord. Het wordt druk in De Spiegelbal."; }],
    ["Vragen of het gezellig was", ({ c, p }) => { mor(p, 8); team(c, p.char === "grapjas" ? 3 : 1); return `${p.name} doet het dansje voor. De kleedkamer ligt dubbel.`; }]] },
  { id: "kroket", from: "Kantine", title: "De kroketten zijn op", text: "De kantinejuffrouw dreigt op te stappen. Ze wil een nieuwe frituur van f 4.000.", choices: [
    ["Kopen", ({ c }) => { book(c, "Overig", -4000); fans(c, 3); return "De hele tribune ruikt ernaar. Heerlijk."; }],
    ["Nee, er zijn ook boterhammen", ({ c }) => { fans(c, -4); return "Vak F heeft er een spandoek over gemaakt."; }]] },
  { id: "krant", from: "Pers", title: "Ruzie in de krant", text: "{p} zegt in de krant dat de training \"meer op bejaardengym lijkt\".", choices: [
    ["Op het matje roepen", ({ p, m }) => { mor(p, p.char === "heethoofd" ? 4 : -8); board(m, 2); return "Het bestuur waardeert je daadkracht."; }],
    ["Een open gesprek", ({ c, p }) => { mor(p, 7); team(c, 1); return `${p.name} voelt zich gehoord.`; }],
    ["Extra rondjes voor iedereen", ({ c }) => { team(c, -4); c.players.forEach((x) => { x.con = clamp(x.con + 4, 0, 100); }); return "Fit zijn ze nu wel. Vrolijk niet."; }]] },
  { id: "baby", from: "Selectie", title: "Gezinsuitbreiding", text: "{p} wordt vader en wil een paar dagen vrij.", choices: [
    ["Natuurlijk, gefeliciteerd!", ({ c, p }) => { mor(p, 18); p.con = clamp(p.con - 5, 5, 100); book(c, "Overig", -250); return "Er staan beschuiten met muisjes in de kleedkamer."; }],
    ["Na de wedstrijd mag het", ({ p }) => { mor(p, -16); return "Zijn schoonmoeder heeft het clubsecretariaat gebeld. Drie keer."; }]] },
  { id: "hond", from: "Terreinknecht", title: "Hond op het veld", text: "Een hond heeft een kuil gegraven in het strafschopgebied. Herstel kost f 3.000.", choices: [
    ["Laten repareren", ({ c }) => { book(c, "Overig", -3000); return "Het gras ligt er weer keurig bij."; }],
    ["De hond tot mascotte maken", ({ c }) => { fans(c, 5); return "Hij heet nu Kuiltje. De fanshop verkoopt knuffels."; }]] },
  { id: "auto", from: "Politie", title: "Te hard gereden", text: "{p} is geflitst met 187 kilometer per uur. Op weg naar de training, dat wel.", choices: [
    ["Boete betalen (f 1.500)", ({ c, p }) => { book(c, "Overig", -1500); mor(p, 7); return "Volgende keer rijdt hij weer net zo hard, maar dan vrolijker."; }],
    ["Voortaan op de fiets", ({ p }) => { mor(p, -5); p.con = clamp(p.con + 8, 0, 100); return `${p.name} heeft nu de beste kuiten van de competitie.`; }]] },
  { id: "pak", from: "Voorzitter", title: "Nieuwe clubkostuums", text: "De voorzitter wil iedereen in een lichtgroen colbert. Kosten: f 12.000.", choices: [
    ["Prachtig, doen", ({ c, m }) => { book(c, "Overig", -12000); board(m, 6); team(c, -3); return "De voorzitter straalt. De spelers niet."; }],
    ["Vriendelijk weigeren", ({ c, m }) => { board(m, -4); team(c, 3); return "De selectie is je eeuwig dankbaar."; }]] },
  { id: "griep", from: "Verzorger", title: "Griep in de selectie", text: "Vijf man liggen met griep op bed. De verzorger wil iedereen een uiensap van eigen recept geven.", choices: [
    ["Uiensap voor iedereen", ({ g, c }) => { if (chance(g, 0.5)) { c.players.forEach((p) => { p.con = clamp(p.con + 6, 0, 100); }); return "Het werkt! Niemand durft meer ziek te zijn."; } team(c, -5); return "Nu is iedereen misselijk."; }],
    ["Gewoon een dokter bellen", ({ c }) => { book(c, "Overig", -1200); c.players.slice(0, 5).forEach((p) => { p.con = clamp(p.con - 8, 5, 100); }); return "Over een paar dagen is het voorbij."; }]] },
  { id: "school", from: "Basisschool De Regenboog", title: "Bezoek in de klas", text: "Groep 6 wil {p} graag interviewen. De belangrijkste vraag: \"Heb jij een hond?\"", choices: [
    ["Hij komt eraan", ({ c, p }) => { fans(c, 4); mor(p, 4); return "Dertig kinderen willen nu een abonnement."; }],
    ["Geen tijd", ({ c }) => { fans(c, -3); return "Groep 6 heeft een tekening gestuurd. Je staat er niet flatteus op."; }]] },
  { id: "scout", from: "Scout Leen", title: "Een tip", text: "Scout Leen heeft \"de nieuwe wereldster\" gezien op een camping in Zeeland. Hij wil f 8.000 voor onderzoek.", choices: [
    ["Doen", ({ g, c, p }) => { book(c, "Overig", -8000); if (chance(g, 0.4)) { p.form = clamp(p.form + 4, 1, 20); return `Geen wereldster, maar Leen leerde er een trucje dat ${p.name} nu ook kan.`; } return "De wereldster bleek 46 jaar en kampwinkelier."; }],
    ["Leen mag thuisblijven", () => "Leen is beledigd en scout nu alleen nog kroegen."]] },
  { id: "bijgeloof", from: "Selectie", title: "Geluksonderbroek", text: "{p} wast zijn geluksonderbroek al zes weken niet. De rest van de kleedkamer klaagt.", choices: [
    ["Wassen. Nu.", ({ c, p }) => { mor(p, -10); p.form = clamp(p.form - 1, 1, 20); team(c, 3); return "Iedereen haalt weer adem."; }],
    ["Niet aankomen", ({ c, p }) => { mor(p, 8); p.form = clamp(p.form + 2, 1, 20); team(c, -3); return "Hij heeft nu een eigen hoek in de kleedkamer. Een grote hoek."; }]] },
  { id: "tv", from: "Omroep", title: "Spelletjesprogramma", text: "De televisie wil je als gast in een quiz. Het betaalt f 10.000 aan de club.", choices: [
    ["Meedoen", ({ g, c, m }) => { book(c, "Overig", 10000); if (chance(g, 0.5)) { fans(c, 5); return "Je wint een magnetron en de harten van het publiek."; } fans(c, -2); board(m, -2); return "Je wist niet hoeveel spelers een elftal heeft. Heel Nederland keek."; }],
    ["Ik ben trainer, geen clown", ({ m }) => { board(m, 2); return "Het bestuur vindt dat een waardig antwoord."; }]] },
  { id: "gras", from: "Terreinknecht", title: "Het veld lang of kort?", text: "De terreinknecht vraagt hoe het gras moet voor de komende weken.", choices: [
    ["Kort en nat", ({ c }) => { c.players.filter((p) => p.pos === "M").forEach((p) => { p.form = clamp(p.form + 0.8, 1, 20); }); return "Je middenvelders vinden het heerlijk."; }],
    ["Lang en stroef", ({ c }) => { c.players.filter((p) => p.pos === "V").forEach((p) => { p.form = clamp(p.form + 0.8, 1, 20); }); return "De verdedigers zijn dik tevreden. De bal ligt ergens."; }]] },
  { id: "loon", from: "Selectie", title: "{p} wil meer geld", text: "{p} vindt dat hij te weinig verdient, en zegt dat ook tegen iedereen die het niet wil horen.", w: ({ p }) => (p.char === "diva" ? 3 : 1), choices: [
    ["10% erbij", ({ p }) => { p.wage = Math.round((p.wage * 1.1) / 50) * 50; mor(p, 16); return `${p.name} fluit weer onder de douche.`; }],
    ["Presteer eerst maar eens", ({ g, p }) => { if (p.char === "werker" || p.char === "leider" || chance(g, 0.35)) { p.form = clamp(p.form + 2, 1, 20); return "Hij neemt het serieus en traint extra."; } mor(p, -14); return "Hij traint nu met zijn jas aan."; }]] },
];

const PRESS: [string, [string, (x: Ctx) => void, string][]][] = [
  ["\"Trainer, is de titel dit jaar haalbaar?\"", [
    ["\"Wij worden gewoon kampioen.\"", ({ c, m }) => { fans(c, 4); board(m, -3); team(c, 2); }, "De supporters zingen het al. Het bestuur slikt."],
    ["\"We kijken van week tot week.\"", ({ m }) => { board(m, 2); }, "De journalist valt in slaap. Het bestuur is tevreden."],
    ["\"Vraag dat maar aan mijn verdedigers.\"", ({ c }) => { c.players.filter((p) => p.pos === "V").forEach((p) => mor(p, -5)); }, "Je verdedigers hebben de krant gelezen."]]],
  ["\"Wat vindt u van de arbitrage de laatste tijd?\"", [
    ["\"Die man had een bril nodig. En een hond.\"", ({ c }) => { fans(c, 3); book(c, "Overig", -5000); team(c, 2); }, "De bond stuurt een rekening van f 5.000. De fans vinden je geweldig."],
    ["\"Scheidsrechters maken ook fouten.\"", ({ m }) => { board(m, 2); }, "Keurig. Een beetje saai, maar keurig."]]],
  ["\"{p} lijkt niet in vorm. Moet hij niet naar de bank?\"", [
    ["\"Hij is mijn beste man.\"", ({ p }) => { mor(p, 12); }, "Hij heeft het artikel uitgeknipt en boven zijn bed gehangen."],
    ["\"Misschien wel, ja.\"", ({ p }) => { mor(p, p.char === "heethoofd" ? 5 : -12); p.form = clamp(p.form + (p.char === "heethoofd" ? 2 : 0), 1, 20); }, "Dat is hard aangekomen."],
    ["\"Moet jij niet naar een andere krant?\"", ({ c }) => { team(c, 3); fans(c, -1); }, "De spelers klappen. De krant niet."]]],
];

const sub = (t: string, p: Player, c: Club) => t.replaceAll("{p}", p.name).replaceAll("{c}", c.name);

/** Gooit af en toe iets onverwachts in het postvak. */
export function randomEvent(g: GameState, m: Manager) {
  const c = g.clubs[m.club];
  const recent = new Set(m.inbox.slice(0, 14).map((x) => x.event));
  if (chance(g, 0.34)) {
    const p = pick(g, c.players);
    const pool = EVENTS.filter((e) => !recent.has(e.id) && rnd(g) < (e.w?.({ g, m, c, p }) ?? 1.5) / 3);
    if (pool.length) {
      const e = pick(g, pool);
      push(g, m, { from: e.from, title: sub(e.title, p, c), text: sub(e.text, p, c), event: e.id, data: { pid: p.id }, choices: e.choices.map(([label]) => ({ label })) });
      return;
    }
  }
  if (chance(g, 0.13) && !recent.has("pers")) {
    const ix = Math.floor(rnd(g) * PRESS.length);
    const p = pick(g, [...c.players].sort((a, b) => a.form - b.form).slice(0, 6));
    push(g, m, { from: "Pers", title: "Interview", text: sub(PRESS[ix][0], p, c), event: "pers", data: { pid: p.id, ix }, choices: PRESS[ix][1].map(([label]) => ({ label })) });
  }
}
export function push(g: GameState, m: Manager, msg: Omit<Msg, "id">) {
  m.inbox.unshift({ id: g.nextId++, ...msg });
  if (m.inbox.length > 40) m.inbox.length = 40;
}

export function answer(g: GameState, m: Manager, id: number, choice: number): string {
  const msg = m.inbox.find((x) => x.id === id);
  if (!msg || msg.answer || !msg.choices?.[choice]) return "";
  const c = g.clubs[m.club];
  let res = "";
  if (msg.event === "bid") {
    const d = msg.data as { pid: number; club: number; fee: number; max: number };
    if (choice === 0) res = sellTo(g, m, d.pid, d.club, d.fee);
    else if (choice === 1) {
      const more = Math.round((d.fee * 1.15) / 5000) * 5000;
      res = more <= d.max ? sellTo(g, m, d.pid, d.club, more) : `${g.clubs[d.club].name} haakt af. Te duur.`;
    } else res = "Je bedankt beleefd voor de belangstelling.";
  } else {
    const p = c.players.find((x) => x.id === msg.data?.pid) ?? c.players[0];
    const x = { g, m, c, p };
    if (msg.event === "pers") { const o = PRESS[Number(msg.data?.ix)][1][choice]; o[1](x); res = o[2]; }
    else res = EVENTS.find((e) => e.id === msg.event)?.choices[choice]?.[1](x) ?? "";
  }
  const said = msg.choices[choice].label;
  msg.answer = `${said}${/[.!?]"?$/.test(said) ? "" : "."} ${res}`;
  msg.read = true;
  return res;
}
