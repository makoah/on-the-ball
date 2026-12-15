import { pick, type Dice } from "./rng";
import type { Outcome, SceneKind } from "./types";

// {s} schutter, {a} aangever, {v} verdediger, {k} keeper, {t} aanvallende ploeg, {o} tegenstander
type Vars = Record<string, string>;
export const fill = (t: string, v: Vars) => {
  const out = t.replace(/\{(\w)\}/g, (_, k) => v[k] ?? "");
  return out.charAt(0).toUpperCase() + out.slice(1);
};

const BUILD: Record<SceneKind, string[][]> = {
  solo: [
    ["{s} pikt de bal op rond de middellijn...", "Hij gaat er één voorbij... en nog één!", "Schiet dan, man!"],
    ["{a} met een steekpass op {s}...", "{v} grijpt mis!", "{s} haalt uit..."],
    ["Balverlies bij {o}! {s} neemt over...", "Hij kapt naar binnen, {v} ligt op zijn achterste...", "Daar komt het schot..."],
    ["{s} en {a}, een-tweetje...", "Wat een combinatie, dat hebben ze vast niet op de training geleerd...", "{s} legt aan..."],
    ["{s} zet aan. Die is sneller dan zijn eigen schaduw...", "{v} hijgt erachteraan...", "Nu moet het gebeuren..."],
  ],
  cross: [
    ["{a} over de flank...", "Hij haalt de achterlijn, daar is de voorzet...", "{s} komt ingelopen..."],
    ["{a} krijgt alle ruimte op rechts...", "Hoge bal voor het doel...", "{s} torent boven {v} uit..."],
    ["Mooie opening op {a}...", "Die krult de bal tussen keeper en verdediging...", "{s} gooit zijn hoofd erin..."],
  ],
  long: [
    ["{t} komt er niet doorheen...", "{s} kijkt eens op. Dat is toch zeker 25 meter...", "Hij probeert het gewoon!"],
    ["De bal stuit voor de voeten van {s}...", "Dit zal hij toch niet...", "Jawel, hij haalt verwoestend uit..."],
    ["{a} legt terug op {s}...", "Niemand die hem aanvalt...", "Daar gaat het afstandsschot..."],
  ],
  one: [
    ["De bal gaat over de hele verdediging van {o} heen...", "{s} staat helemaal alleen!", "Oog in oog met {k}..."],
    ["{v} glijdt uit! Wat een pech...", "{s} kan zo doorlopen...", "Alleen {k} staat er nog tussen..."],
    ["Lange bal van {a}...", "De vlag blijft omlaag! {s} is erdoor...", "{k} komt zijn doel uit..."],
  ],
  freekick: [
    ["Vrije trap voor {t}, net buiten de zestien...", "{k} schreeuwt zijn muurtje op de plek...", "{s} neemt zijn aanloop..."],
    ["{v} trekt aan de noodrem. Vrije trap!", "{s} legt de bal nog eens goed...", "Een diepe zucht, en daar gaat hij..."],
  ],
  corner: [
    ["Hoekschop voor {t}...", "{a} zwaait de bal hoog voor het doel...", "{s} maakt zich los van {v}..."],
    ["Hoekschop. Iedereen trekt aan iedereen...", "{a} met de voorzet...", "{s} springt..."],
  ],
  penalty: [
    ["De scheidsrechter wijst naar de stip! STRAFSCHOP voor {t}!", "{s} pakt de bal. Heel het stadion houdt de adem in...", "Hij loopt aan..."],
    ["{v} maait {s} onderuit. Strafschop, geen twijfel mogelijk!", "{k} danst op de doellijn...", "Daar komt de aanloop..."],
  ],
};

const END: Record<Outcome, string[]> = {
  goal: [
    "DOELPUNT!!! {s} laat {k} kansloos!",
    "GOOOAAAL! {s}! Wat een knal!",
    "Hij zit! {s} schrijft zijn naam op het scorebord!",
    "DOELPUNT voor {t}! {k} kan de bal uit het net vissen!",
    "Raak! {s} draait zich om en rent naar het publiek!",
    "JA HOOR! {s}! Daar hoef je geen uitleg bij te geven!",
    "Binnen! {k} had hem bijna, maar van bijna kun je niks kopen!",
  ],
  save: [
    "Wat een redding van {k}!",
    "{k} tikt hem uit de hoek! Fantastisch!",
    "Recht in de handen van {k}. Die plukt hem als een appel.",
    "{k} gooit zijn hele lichaam ervoor en houdt hem!",
    "Gestopt! {k} krijgt straks een extra biertje van de verdediging.",
  ],
  post: [
    "OP DE PAAL! De keeper was geklopt!",
    "De lat! Het hele doel staat te trillen!",
    "Paal! {s} grijpt naar zijn hoofd.",
  ],
  wide: [
    "Naast! {s} kijkt naar zijn schoen. Die kan er niets aan doen.",
    "Rakelings naast de paal!",
    "Voorlangs! Daar zat meer in.",
    "Naast. De ballenjongen heeft het vanavond druk.",
  ],
  over: [
    "Hoog over! Die komt nooit meer terug.",
    "Over! Op de parkeerplaats gaat een autoalarm af.",
    "De tribune in. Vak F mag de bal houden.",
    "Huizenhoog over. {s} speelde vroeger zeker rugby.",
  ],
  block: [
    "{v} gooit zich ervoor! Geblokt!",
    "{v} met een perfecte sliding. Weg is de kans.",
    "Via het been van {v} weg. Dat been is morgen blauw.",
  ],
  offside: [
    "De vlag gaat omhoog. Buitenspel!",
    "Buitenspel! {s} gelooft er niets van.",
    "{o} stapt keurig uit. Buitenspel.",
  ],
};
const PEN_END: Partial<Record<Outcome, string[]>> = {
  goal: ["Keeper de ene hoek, bal de andere. DOELPUNT!", "Snoeihard door het midden! Raak!", "DOELPUNT! {s} blijft ijskoud vanaf elf meter!"],
  save: ["GESTOPT! {k} is de held!", "{k} ruikt de goede hoek en heeft hem!"],
  over: ["Over! Vanaf elf meter! Dat wordt een lange busreis naar huis.", "Over het doel! {s} wil door de grond zakken."],
  post: ["OP DE PAAL! Wat een drama voor {s}!"],
};

export function chanceLines(d: Dice, kind: SceneKind, out: Outcome, v: Vars): string[] {
  const end = (kind === "penalty" && PEN_END[out]) || END[out];
  return [...pick(d, BUILD[kind]), pick(d, end)].map((l) => fill(l, v));
}

const INFO = {
  even: [
    "De bal gaat rond op het middenveld. En nog eens rond.",
    "Het spel golft op en neer, zonder veel gevaar.",
    "Ingooi. Het is niet anders.",
    "{o} en {t} houden elkaar stevig in de greep.",
    "Iemand op de hoofdtribune vouwt zijn krant open.",
    "{s} verstuurt een pass naar niemand in het bijzonder.",
    "De grensrechter krijgt advies van vak G. Ongevraagd.",
    "Een duif landt op de middenstip en wordt door niemand gehinderd.",
    "{s} strikt zijn veter. De wedstrijd wacht beleefd.",
    "Vanuit de dug-out klinkt geschreeuw, maar niemand verstaat het.",
    "De broodjes kroket zijn op bij vak C. Daar wordt de sfeer grimmig.",
  ],
  press: [
    "{t} zet {o} nu onder druk.",
    "{t} is duidelijk de baas op het middenveld.",
    "{o} komt er niet meer aan te pas.",
    "{s} is werkelijk overal te vinden.",
    "Het publiek gaat er eens goed voor staan.",
  ],
  late: [
    "De supporters fluiten al om het eindsignaal.",
    "De scheidsrechter kijkt op zijn horloge. Het publiek ook.",
    "De eerste mensen gaan weg om de file voor te zijn.",
    "Kramp bij {s}. De verzorger komt met het waterzakje.",
  ],
};
export function infoLine(d: Dice, tone: keyof typeof INFO, v: Vars) {
  return fill(pick(d, INFO[tone]), v);
}

const YELLOW = [
  "{v} maait {s} omver. Geel!",
  "{v} trekt {s} aan zijn shirt. Dat kost geel.",
  "Geel voor {v}. Hij zwaait nog vriendelijk naar de arbiter.",
  "{v} heeft iets te zeggen over het gezichtsvermogen van de scheidsrechter. Geel.",
];
const RED = [
  "ROOD! {v} mag onder de douche!",
  "{v} gaat er met twee benen in. Rood, en terecht!",
];
const RED2 = ["Tweede geel voor {v}. En dus ROOD!"];
const FOUL = ["Overtreding van {v} op {s}. De arbiter houdt het bij een praatje.", "{v} raakt alles behalve de bal. Vrije trap op het middenveld."];
const INJ = ["{s} blijft liggen. Dit ziet er niet goed uit...", "{s} grijpt naar zijn been. Hij kan niet verder!"];

export const line = {
  yellow: (d: Dice, v: Vars) => fill(pick(d, YELLOW), v),
  red: (d: Dice, v: Vars) => fill(pick(d, RED), v),
  red2: (d: Dice, v: Vars) => fill(pick(d, RED2), v),
  foul: (d: Dice, v: Vars) => fill(pick(d, FOUL), v),
  injury: (d: Dice, v: Vars) => fill(pick(d, INJ), v),
};
