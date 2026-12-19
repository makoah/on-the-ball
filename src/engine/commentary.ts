import { chance, pick, type Dice } from "./rng";
import type { Character, LivePlayer, Outcome, Pos, SceneKind, Weather } from "./types";

// Alle teksten zijn voor dit spel geschreven.
// {s} speler of schutter, {n} zijn achternaam, {a} aangever, {v} verdediger, {k} keeper, {t} zijn ploeg, {o} tegenstander,
// {g} aantal goals dit seizoen, {l} leeftijd, {e} stand, {m} minuut

type Vars = Record<string, string | number>;
/** Een wedstrijd onthoudt wat er al gezegd is, zodat dezelfde zin niet snel terugkomt. */
export interface Voice extends Dice { said?: string[] }

export const fill = (t: string, v: Vars) => {
  const out = t.replace(/\{(\w)\}/g, (_, k) => String(v[k] ?? ""));
  return out.charAt(0).toUpperCase() + out.slice(1);
};
export const surname = (n: string) => n.split(" ").slice(1).join(" ") || n;

const keyOf = (x: string | string[]) => (typeof x === "string" ? x : x[0]).slice(0, 28);
function fresh<X extends string | string[]>(d: Voice, pool: readonly X[]): X {
  const said = (d.said ??= []), open = pool.filter((x) => !said.includes(keyOf(x)));
  const x = pick(d, open.length ? open : pool);
  said.push(keyOf(x));
  if (said.length > 160) said.shift();
  return x;
}

/* ---------- Aanloop naar een kans ---------- */
export const BUILD: Record<SceneKind, string[][]> = {
  solo: [
    ["{s} pikt de bal op rond de middellijn...", "Hij gaat er één voorbij... en nog één!", "Schiet dan, man!"],
    ["{a} met een steekpass op {s}...", "{v} grijpt mis!", "{s} haalt uit..."],
    ["Balverlies bij {o}! {s} neemt over...", "Hij kapt naar binnen, {v} ligt op zijn achterste...", "Daar komt het schot..."],
    ["{s} en {a}, een-tweetje...", "Wat een combinatie, dat hebben ze vast niet op de training geleerd...", "{s} legt aan..."],
    ["{s} zet aan. Die is sneller dan zijn eigen schaduw...", "{v} hijgt erachteraan...", "Nu moet het gebeuren..."],
    ["{n}... nog steeds {n}...", "Niemand houdt hem tegen! {v} kijkt alleen nog naar zijn rugnummer...", "{n} haalt uit..."],
    ["Daar is {s}. Hij heeft de ruimte, en hij weet het...", "Schijnbeweging! {v} loopt de verkeerde kant op...", "Met links, met rechts, het maakt hem niet uit..."],
    ["{a} wipt de bal over zijn tegenstander heen naar {s}...", "Die neemt hem mee in één beweging...", "{v} komt nog, maar is hij op tijd?"],
    ["Een gestolen bal! {s} heeft hem op zijn schoen...", "Hij danst langs {v} alsof het een trainingspilon is...", "En nu schieten..."],
    ["{s} draait weg. En nog eens. Waar is de bal?", "{v} weet het ook niet...", "Daar is hij weer, en hij schiet..."],
    ["{t} komt eruit met vier man...", "{a} ziet {s} gaan en legt hem precies goed...", "Eén tikje opzij en dan..."],
  ],
  cross: [
    ["{a} over de flank...", "Hij haalt de achterlijn, daar is de voorzet...", "{s} komt ingelopen..."],
    ["{a} krijgt alle ruimte op de vleugel...", "Hoge bal voor het doel...", "{s} torent boven {v} uit..."],
    ["Mooie opening op {a}...", "Die krult de bal tussen keeper en verdediging...", "{s} gooit zijn hoofd erin..."],
    ["{a} stuift langs de zijlijn, het krijt vliegt in het rond...", "Voorzet op maat...", "{s} springt, en hij hangt in de lucht..."],
    ["{a} kijkt, {a} wacht, {a} geeft voor...", "{v} komt te laat in de lucht...", "{s} heeft hem op zijn voorhoofd..."],
    ["De back van {o} is even de weg kwijt. {a} niet...", "Daar komt de bal, met effect...", "{s} duikt erop af..."],
    ["Snelle aanval van {t} over de zijkant...", "{a} met een voorzet waar een strik omheen kan...", "{s} hoeft alleen nog te koppen..."],
    ["{a} houdt de bal nog net binnen. Of niet? De vlag blijft omlaag...", "Voor het doel ermee...", "{s} wint het duel van {v}..."],
  ],
  long: [
    ["{t} komt er niet doorheen...", "{s} kijkt eens op. Dat is toch zeker 25 meter...", "Hij probeert het gewoon!"],
    ["De bal stuit voor de voeten van {s}...", "Dit zal hij toch niet...", "Jawel, hij haalt verwoestend uit..."],
    ["{a} legt terug op {s}...", "Niemand die hem aanvalt...", "Daar gaat het afstandsschot..."],
    ["{s} loopt en loopt en niemand doet iets...", "\"Schieten!\" roept het hele vak...", "Nou, vooruit dan..."],
    ["Een afgeslagen bal komt bij {s} terecht...", "Ver weg nog, maar hij neemt een lange aanloop...", "Vol op de wreef..."],
    ["{o} trekt een muur op rond het strafschopgebied...", "{s} heeft daar een oplossing voor...", "Van ver, heel ver..."],
    ["{s} krijgt de bal en ziet {k} een stap te ver naar voren staan...", "Hij denkt er even over na...", "En daar gaat hij..."],
    ["{a} tikt de bal opzij naar {s}...", "Het gras ligt er goed bij, de bal ook...", "Dat wordt een streep..."],
  ],
  one: [
    ["De bal gaat over de hele verdediging van {o} heen...", "{s} staat helemaal alleen!", "Oog in oog met {k}..."],
    ["{v} glijdt uit! Wat een pech...", "{s} kan zo doorlopen...", "Alleen {k} staat er nog tussen..."],
    ["Lange bal van {a}...", "De vlag blijft omlaag! {s} is erdoor...", "{k} komt zijn doel uit..."],
    ["Terugspeelbal van {v}... veel te zacht!", "{s} zit ertussen en stormt op het doel af...", "{k} maakt zich zo breed als een kledingkast..."],
    ["{a} met een bal waar ze straks nog over praten...", "{s} loopt erop, helemaal vrij!", "{k} twijfelt. Komen of blijven..."],
    ["Misverstand achterin bij {o}. \"Los!\" riep iemand. Iedereen liet los...", "{s} niet, die pakt hem mee...", "Alleen nog {k}..."],
    ["{s} breekt door! {v} hangt aan zijn shirt, maar dat houdt het niet...", "Wat een kans wordt dit...", "{s} en {k}, verder niemand..."],
  ],
  freekick: [
    ["Vrije trap voor {t}, net buiten de zestien...", "{k} schreeuwt zijn muurtje op de plek...", "{s} neemt zijn aanloop..."],
    ["{v} trekt aan de noodrem. Vrije trap!", "{s} legt de bal nog eens goed...", "Een diepe zucht, en daar gaat hij..."],
    ["Vrije trap op een gevaarlijke plek...", "De scheidsrechter stapt de muur af. Hij heeft grote voeten...", "{s} kijkt van de bal naar de hoek, en weer terug..."],
    ["{s} en {a} overleggen bij de bal. Het duurt lang...", "{a} loopt eroverheen! Dat was afgesproken...", "{s} schiet..."],
    ["Overtreding van {v}. Hij steekt zijn handen omhoog, maar niemand gelooft hem...", "{s} likt aan zijn lippen. Dit is zijn afstand...", "Over de muur misschien..."],
    ["De muur van {o} staat. Iedereen beschermt wat hem dierbaar is...", "{k} gluurt langs de schouders...", "{s} loopt aan..."],
  ],
  corner: [
    ["Hoekschop voor {t}...", "{a} zwaait de bal hoog voor het doel...", "{s} maakt zich los van {v}..."],
    ["Hoekschop. Iedereen trekt aan iedereen...", "{a} met de voorzet...", "{s} springt..."],
    ["{a} legt de bal op het kwartcirkeltje. Iemand gooit een aansteker, hij gooit hem netjes terug...", "De bal draait naar het doel toe...", "{s} komt van achteren aangedenderd..."],
    ["De lange mannen van {t} zijn mee naar voren...", "{a} steekt zijn arm op. Niemand weet wat dat betekent...", "Hij valt goed! {s} kopt..."],
    ["Alweer een hoekschop voor {t}...", "{k} duwt en wordt geduwd...", "{s} stijgt boven alles en iedereen uit..."],
    ["{a} trapt de hoekschop...", "{v} let op de bal en vergeet {s}...", "Dat had hij niet moeten doen..."],
  ],
  penalty: [
    ["De scheidsrechter wijst naar de stip! STRAFSCHOP voor {t}!", "{s} pakt de bal. Heel het stadion houdt de adem in...", "Hij loopt aan..."],
    ["{v} maait {s} onderuit. Strafschop, geen twijfel mogelijk!", "{k} danst op de doellijn...", "Daar komt de aanloop..."],
    ["HANDS! roept iedereen. En de scheidsrechter roept mee: STRAFSCHOP!", "{v} laat zijn armen zien alsof ze niet van hem zijn...", "{s} legt de bal neer. Nu wordt het stil..."],
    ["Duwtje in de rug, en {s} gaat liggen. De bal gaat op de stip!", "{o} protesteert met elf man tegelijk...", "{s} kijkt {k} aan. {k} kijkt terug..."],
    ["STRAFSCHOP! De trainer van {o} gooit zijn jas op de grond...", "{s} veegt zijn handen af. Alsof hij die nodig heeft...", "Eén, twee, drie passen..."],
  ],
};

/* ---------- Afloop ---------- */
export const END: Record<Outcome, string[]> = {
  goal: [
    "DOELPUNT!!! {s} laat {k} kansloos!",
    "GOOOAAAL! {s}! Wat een knal!",
    "Hij zit! {s} schrijft zijn naam op het scorebord!",
    "DOELPUNT voor {t}! {k} kan de bal uit het net vissen!",
    "Raak! {s} draait zich om en rent naar het publiek!",
    "JA HOOR! {s}! Daar hoef je geen uitleg bij te geven!",
    "Binnen! {k} had hem bijna, maar van bijna kun je niks kopen!",
    "{n}! {n}! {n}! Het dak gaat eraf!",
    "DOELPUNT! Vreemden vallen elkaar om de hals!",
    "In het net! {k} slaat met zijn vuist op het gras!",
    "Erin! {s} wist het al voordat hij schoot!",
    "DOELPUNT! De man van het scorebord zoekt snel het goede cijfer!",
    "Zo maak je ze! {s}, dames en heren!",
    "GOAL! {t} viert feest, {o} zoekt de schuldige!",
    "Hij ligt erin! {s} verdwijnt onder een berg ploeggenoten!",
    "Prachtig! {s} zet {k} op de foto!",
    "DOELPUNT! Vak F is al zijn bier kwijt, en het kan niemand schelen!",
  ],
  save: [
    "Wat een redding van {k}!",
    "{k} tikt hem uit de hoek! Fantastisch!",
    "Recht in de handen van {k}. Die plukt hem als een appel.",
    "{k} gooit zijn hele lichaam ervoor en houdt hem!",
    "Gestopt! {k} krijgt straks een extra biertje van de verdediging.",
    "{k}! Waar haalt hij die vandaan?",
    "Met de vingertoppen! {k} staat op en doet alsof het niets was.",
    "{k} zegt nee.",
    "Daar is {k} weer! {s} schudt vol ongeloof zijn hoofd.",
    "Gepakt! {k} blijft nog even op de bal liggen. Lekker koel.",
    "{k} heeft vandaag acht armen.",
    "Katachtig! {k} landt ook nog op zijn pootjes.",
    "{k} bokst de bal weg, en bijna ook zijn eigen verdediger.",
    "Geen doorkomen aan {k}. Die moet je meenemen op vakantie, dan komt er niemand in je tent.",
  ],
  post: [
    "OP DE PAAL! De keeper was geklopt!",
    "De lat! Het hele doel staat te trillen!",
    "Paal! {s} grijpt naar zijn hoofd.",
    "PENG! Hout! Nou ja, aluminium.",
    "Op de paal! {k} geeft hem een dankbaar klopje.",
    "De paal redt {o}! Geef die man een contract.",
    "Binnenkant paal, en toch eruit! Hoe kan dat nou?",
    "Millimeters! {s} bekijkt de paal alsof die iets persoonlijks heeft gedaan.",
  ],
  wide: [
    "Naast! {s} kijkt naar zijn schoen. Die kan er niets aan doen.",
    "Rakelings naast de paal!",
    "Voorlangs! Daar zat meer in.",
    "Naast. De ballenjongen heeft het druk vandaag.",
    "Naast! Het halve stadion juichte al.",
    "Hij mist het doel, maar raakt wel een reclamebord. Ook mooi voor de sponsor.",
    "Naast. {s} wijst naar een graspol. Die stond er net nog niet, zegt hij.",
    "Oei, dat scheelde een schoenveter!",
    "Naast! {a} had ook vrij gestaan, en laat dat weten ook.",
    "Het zijnet! Aan één kant van het stadion wordt er gejuicht.",
    "Naast. Volgende keer open ogen, {n}.",
  ],
  over: [
    "Hoog over! Die komt nooit meer terug.",
    "Over! Op de parkeerplaats gaat een autoalarm af.",
    "De tribune in. Vak F mag de bal houden.",
    "Huizenhoog over. {s} speelde vroeger zeker rugby.",
    "Over! Een meeuw ontsnapt ternauwernood.",
    "Hij schiet de bal naar de buurgemeente.",
    "Over. De luchtverkeersleiding is gewaarschuwd.",
    "Ver over! Iemand op de bovenste rij heeft een cadeautje.",
    "Over het doel. {s} inspecteert het gras, want daar ligt het altijd aan.",
    "Over! De materiaalman telt zuchtend zijn ballen.",
  ],
  block: [
    "{v} gooit zich ervoor! Geblokt!",
    "{v} met een perfecte sliding. Weg is de kans.",
    "Via het been van {v} weg. Dat been is morgen blauw.",
    "{v} staat in de weg! Daar wordt hij ook voor betaald.",
    "Geblokt! {v} voelt even of alles er nog aan zit.",
    "{v} redt de boel op de valreep!",
    "Tegen {v} aan. Hij deed het expres, zegt hij.",
    "Daar is het lange been van {v}! Opgeruimd staat netjes.",
  ],
  offside: [
    "De vlag gaat omhoog. Buitenspel!",
    "Buitenspel! {s} gelooft er niets van.",
    "{o} stapt keurig uit. Buitenspel.",
    "Gevlagd! Het publiek heeft een andere mening over de grensrechter.",
    "Buitenspel. Een teenlengte, meer was het niet.",
    "Te vroeg vertrokken! {s} moet nog even wachten met juichen.",
    "De vlag! {s} wijst naar {v}, {v} wijst naar de vlag.",
    "Buitenspel. Thuis gaat iemand dit straks uitleggen met peper- en zoutvaatjes.",
  ],
};
/** Aflopen die alleen bij één soort kans passen. */
export const KIND_END: Partial<Record<SceneKind, Partial<Record<Outcome, string[]>>>> = {
  penalty: {
    goal: ["Keeper de ene hoek, bal de andere. DOELPUNT!", "Snoeihard binnen! Geen houden aan!", "DOELPUNT! {s} blijft ijskoud vanaf elf meter!", "Raak! {s} haalt opgelucht adem, en het hele vak met hem!", "Zonder blikken of blozen! {s} doet dit zeker elke ochtend voor het ontbijt!"],
    save: ["GESTOPT! {k} is de held!", "{k} ruikt de goede hoek en heeft hem!", "{k} PAKT HEM! Zijn ploeggenoten bedelven hem!", "Gered! {s} blijft staan waar hij staat. Voorlopig wil hij nergens heen."],
    over: ["Over! Vanaf elf meter! Dat wordt een lange busreis naar huis.", "Over het doel! {s} wil door de grond zakken.", "Ver over! Deze strafschop draaien ze met kerst nog eens."],
    post: ["OP DE PAAL! Wat een drama voor {s}!", "PAAL! Elf meter, en dan dit!"],
  },
  cross: {
    goal: ["Met het hoofd! {s} kopt hem snoeihard binnen! DOELPUNT!", "DOELPUNT! Voorzet {a}, kopbal {s}. Zo staat het in het boekje!", "Hij kopt hem erin! {v} stond erbij en keek ernaar!"],
    over: ["Over gekopt! {s} raakte hem met zijn kruin.", "Te ver eronder. De kopbal gaat over."],
    wide: ["Naast gekopt! De kapper krijgt de schuld.", "Zijn kopbal schampt langs de paal."],
  },
  corner: {
    goal: ["Uit de hoekschop! {s} kopt raak! DOELPUNT!", "DOELPUNT! Daar hebben ze de hele week op geoefend, en nu klopt het!"],
    over: ["Over gekopt. Alle verdedigers sjokken weer naar huis."],
  },
  long: {
    goal: ["VAN VIJFENTWINTIG METER! {s}! Onhoudbaar! DOELPUNT!", "Wat een pegel! {k} hoorde hem alleen voorbijkomen! DOELPUNT!", "DOELPUNT! Als een raket in de kruising! {s}!"],
    save: ["{k} zag hem laat, maar heeft hem toch!"],
  },
  freekick: {
    goal: ["OVER DE MUUR EN ERIN! {s}! Om in te lijsten!", "DOELPUNT! De muur staat er nog, {k} ook, en de bal ligt erin!", "Wat een vrije trap! {s} krult hem erin alsof het niets is! DOELPUNT!"],
    block: ["In de muur! Daar gaat iemand morgen heel voorzichtig zitten.", "De muur houdt stand!"],
  },
  one: {
    goal: ["{s} blijft kalm, legt hem langs {k} en DOELPUNT!", "Langs {k}! Alsof hij een brief op de post deed! DOELPUNT!"],
    save: ["{k} wint het duel! {s} weet niet waar hij kijken moet!", "Met de voet! {k} redt zijn ploeg!"],
    wide: ["Naast! Helemaal alleen, en dan naast!", "Hoe kan hij die missen? Mijn oma had hem erin gelegd!"],
  },
};

/* ---------- Wat een doelpunt betekent ---------- */
export const GOAL: Record<string, string[]> = {
  hattrick: ["HATTRICK! {n} mag de bal mee naar huis nemen!", "Drie stuks! {n} heeft vandaag zijn eigen wedstrijd gespeeld!", "Nummer drie van {n}! Iemand moet die man dopen in champagne!"],
  brace: ["Zijn tweede van vandaag! {n} heeft het op zijn heupen!", "Alweer {n}! Kan iemand die man dekken?", "Twee keer {n}. Zijn moeder zit vast te glimmen op de tribune."],
  lastEq: ["GELIJK! In minuut {m}! Dit geloof je toch niet?", "Op de valreep gelijk! De mensen die al naar buiten liepen, rennen terug!", "{e} in minuut {m}! Bij {o} zakken ze door de grond!"],
  lastWin: ["In minuut {m}! Is dit de winnende?", "{e}, en er is bijna geen tijd meer! Het stadion trilt!", "Zo laat nog! De trainer van {t} ligt op zijn buik op het gras!"],
  eq: ["Gelijke stand: {e}. We beginnen opnieuw.", "{e}! Alles ligt weer open.", "Het staat weer gelijk. {o} kijkt elkaar vragend aan."],
  lead: ["{e}! {t} staat voor.", "{t} op voorsprong: {e}. Dat geeft de burger moed.", "{e} voor {t}. Nu niet inzakken."],
  first: ["{t} breekt de ban!", "Het eerste doelpunt van de middag is voor {t}!", "De score is geopend, en hoe!"],
  early: ["Na {m} minuten al! Sommigen staan nog in de rij voor koffie!", "Minuut {m}! Wie zijn jas nog ophing, heeft het gemist!"],
  back: ["De aansluitingstreffer: {e}! Het kan nog!", "{e}! {t} ruikt weer kansen!", "Daar is het vonkje hoop. {e}."],
  pride: ["{e}. Het is voor de eer, maar eer is ook wat.", "Een beetje troost voor {t}: {e}.", "Er wordt voorzichtig gejuicht. {e}."],
  rout: ["{e}! Dit is geen wedstrijd meer, dit is een les.", "{e}. Het scorebord raakt oververhit.", "{e}! Iemand moet {o} een deken geven.", "{e}. De eerste supporters van {o} zoeken hun autosleutels."],
  comfy: ["{e}. {t} zit op rozen.", "Dat geeft lucht: {e}.", "{e}! Daar komt {o} zo maar niet meer overheen."],
  season1: ["Zijn eerste van het seizoen! Dat heeft even geduurd.", "Eindelijk, {n}! De eerste is binnen!"],
  seasonN: ["Alweer nummer {g} dit seizoen voor {n}!", "{n} staat nu op {g}. De topscorerslijst kan worden bijgewerkt.", "Dat is zijn {g}e. Wat eet die man 's ochtends?"],
  young: ["Pas {l} jaar, en dan dit! Onthoud die naam: {n}!", "{l} jaar! Moet die jongen morgen niet gewoon naar school?"],
  old: ["{l} jaar oud, en nog altijd goud! {n}!", "Oude bomen geven ook fruit. {n}, {l} jaar!"],
  defender: ["Een verdediger nog wel! {n} weet zelf niet hoe hij moet juichen!"],
};

/* ---------- Liedjes ---------- */
// Het publiek zingt over wie er op het veld staat. Elk liedje heeft twee regels.
type Song = [string, string];
export const SONGS: Record<Pos | Character | "scorer" | "club" | "sub", Song[]> = {
  K: [
    ["{n}, {n}, niemand komt erlangs!", "{n}, {n}, jij bent onze kans!"],
    ["Wie staat er in het doel? {n}!", "Wie geeft ons een goed gevoel? {n}!"],
    ["Zet een muur, zet een hek, zet een poort,", "zet {n} maar neer, dan is het goed, akkoord!"],
  ],
  V: [
    ["{n} staat pal, {n} wijkt niet,", "wie erlangs wil, krijgt verdriet!"],
    ["Daar komt de spits, daar gaat de spits,", "{n} pakt hem af in één flits!"],
    ["{s}, {s}, sterker dan beton,", "ik zou je kopen als ik kon!"],
  ],
  M: [
    ["{s}, {s}, langs de zijlijn vliegt hij heen,", "{s}, {s}, en ze pakken hem geeneen!"],
    ["{n} links, {n} rechts,", "{n} wint elk gevecht!"],
    ["Geef de bal aan {n}, dan komt het goed,", "niemand die het doet zoals hij het doet!"],
    ["{n} hier, {n} daar,", "{n} krijgt het altijd weer voor elkaar!"],
  ],
  A: [
    ["{s}, {s}, kijk hem toch eens gaan,", "{s}, {s}, houd hem maar eens aan!"],
    ["{n}, {n}, schiet hem in de hoek,", "{o} heeft het in zijn broek!"],
    ["Eén voor de pot, twee voor de kan,", "{n} maakt ze allemaal, dat is onze man!"],
    ["Wie rent daar zo hard dat het gras ervan krult?", "{n}! En {o} krijgt de schuld!"],
  ],
  scorer: [
    ["{n} heeft gescoord, {n} heeft gescoord,", "heel de stad heeft het gehoord!"],
    ["O, {n}, doe het nog een keer,", "wij zijn schor, maar wij willen meer!"],
    ["En nu allemaal: {n}, {n}!", "Wie hem niet kent, die is er geen fan!"],
    ["{s}, {s}, zet hem in de krant,", "{s}, {s}, de beste van het land!"],
  ],
  leider: [["{n}, {n}, onze kapitein,", "waar hij loopt, daar moet de bal ook zijn!"]],
  heethoofd: [["Maak {n} niet boos, maak {n} niet kwaad,", "want dan wordt het voor {o} te laat!"]],
  gevoelig: [["{n}, kop op, je doet het goed,", "wij staan achter je, houd moed!"]],
  werker: [["{n} rent en {n} zwoegt,", "{n} heeft nooit genoeg geploegd!"]],
  diva: [["{n}, {n}, wat zit je haar weer goed,", "bijna net zo mooi als wat je met die bal daar doet!"]],
  grapjas: [["{n} maakt een grapje, {n} maakt een goal,", "wij worden van {n} compleet dol!"]],
  koel: [["{n}, {n}, kouder dan ijs,", "{n} wint vandaag de hoofdprijs!"]],
  sub: [["Daar is {n}, daar is {n}, fris als een hoentje,", "geef hem de bal en hij geeft {o} een zoentje!"]],
  club: [
    ["{t}, {t}, wij gaan nooit naar huis,", "want hier bij {t} zijn wij thuis!"],
    ["Wij hebben geen stem meer, wij hebben geen geld,", "maar wij hebben {t}, en dat is wat telt!"],
    ["Regen of zon, het maakt ons niet uit,", "wij zingen voor {t}, keihard en luid!"],
  ],
};
export type SongKind = keyof typeof SONGS;

/** Kiest een liedje voor deze speler: over zijn plek op het veld, of over hoe hij is. */
export function song(d: Voice, p: LivePlayer, team: string, opp: string, kind?: SongKind): string[] {
  const k: SongKind = kind ?? (p.goals > 0 && chance(d, 0.6) ? "scorer" : chance(d, 0.14) ? "club" : chance(d, 0.35) ? p.char : p.slot);
  const v = { s: p.name, n: surname(p.name), t: team, o: opp };
  return fresh(d, SONGS[k]).map((l) => `♪ ${fill(l, v)} ♪`);
}

/* ---------- Tussendoor ---------- */
export const INFO = {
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
    "{s}... naar achteren. Terug. En weer naar {s}.",
    "De bal is uit. De ballenjongen neemt er de tijd voor.",
    "{s} wijst waar de bal heen moet. Hij gaat ergens anders heen.",
    "Balletje breed, balletje terug. De trainer krabt op zijn hoofd.",
    "Er klinkt een toeter. Niemand weet waarom, maar hij stopt niet meer.",
    "{s} vraagt om een vrije trap. De scheidsrechter vraagt om gewoon door te spelen.",
    "Op de perstribune valt een beker koffie om. Drukke minuten.",
    "Een kluwen van zes spelers, en ergens daarin de bal.",
    "Duel op het middenveld. {s} wint het, en kijkt er zelf van op.",
    "De mascotte van {t} zit op een emmer. Zijn hoofd ligt ernaast.",
    "Het publiek telt de passes hardop. Ze komen tot drie.",
    "{s} spuugt, trekt zijn kousen op en is er weer klaar voor.",
    "Vak H doet een wave. Vak I heeft er geen zin in.",
    "De reserves van {o} lopen warm. Eén ervan eet een banaan.",
    "Lange bal naar voren. Korte kopbal terug. Zo kun je de dag ook doorkomen.",
    "{s} krijgt een compliment van de trainer. Denk ik. Het was vooral hard.",
    "Een supporter legt zijn buurman de opstelling uit. Die is er niet blij mee.",
  ],
  press: [
    "{t} zet {o} nu onder druk.",
    "{t} is duidelijk de baas op het middenveld.",
    "{o} komt er niet meer aan te pas.",
    "{s} is werkelijk overal te vinden.",
    "Het publiek gaat er eens goed voor staan.",
    "{o} verdedigt met man en macht. En met de keeper van de junioren, als dat mocht.",
    "De aanvallen van {t} komen in golven.",
    "{o} ramt de bal weg. Twee tellen later is hij weer terug.",
    "{t} kampeert op de helft van {o}. De tenten staan al.",
    "{s} eist de bal op. Geef hem eens ongelijk.",
    "De trainer van {o} wappert met beide armen. Hij stijgt nog net niet op.",
    "{t} draait de duimschroeven aan.",
    "Dit kan niet lang meer goed gaan voor {o}.",
  ],
  late: [
    "De supporters fluiten al om het eindsignaal.",
    "De scheidsrechter kijkt op zijn horloge. Het publiek ook.",
    "De eerste mensen gaan weg om de file voor te zijn.",
    "Kramp bij {s}. De verzorger komt met het waterzakje.",
    "Nog even! De nagels zijn inmiddels op.",
    "{s} loopt op zijn tandvlees.",
    "De trainers staan nu allebei langs de lijn. De vierde man staat ertussen.",
    "Iedereen staat. Zelfs de zitplaatsen.",
    "Elke inworp duurt nu een kwartier.",
  ],
  ahead: [
    "{t} heeft alle tijd. {s} loopt heel langzaam naar de bal.",
    "{t} speelt de bal rond, en het publiek roept bij elke pass mee.",
    "{s} neemt de bal mee naar de hoekvlag. Daar is het gezellig.",
    "Bij {t} wordt weer gelachen op de bank.",
    "{o} zoekt naar een antwoord. Het ligt niet op het veld.",
  ],
  behind: [
    "{t} moet komen, maar hoe?",
    "\"Vechten!\" klinkt het uit het vak van {t}.",
    "{s} haalt zijn bal zelf maar op. Elke seconde telt.",
    "De trainer van {t} schuift met flesjes water. Het lijkt op een opstelling.",
    "{s} moedigt zijn ploeg aan. Er wordt geknikt, en dat is een begin.",
    "Bij {t} hangen de schouders laag.",
  ],
  tired: ["{s} heeft de handen op zijn knieën. De tank is leeg.", "{s} hapt naar adem. De bank kijkt bezorgd.", "Zware benen bij {s}. Een wissel zou geen luxe zijn."],
  star: ["{s} speelt de sterren van de hemel.", "Elke keer als {s} de bal krijgt, gaan er mensen staan.", "{s} is vandaag niet af te stoppen.", "Een hakje van {s}! Nergens voor nodig, maar mooi."],
  poor: ["{s} loopt te zoeken naar zijn vorm. Hij ligt vast nog thuis.", "Er klinkt gemor bij elk balcontact van {s}.", "{s} raakt de bal kwijt. En daarna zijn humeur.", "Niet de dag van {s}."],
  young: ["{s}, pas {l} jaar, speelt alsof hij nooit anders heeft gedaan.", "Zijn ouders zitten op de tribune: {s}, {l} jaar jong."],
  old: ["{s}, {l} jaar, hoeft niet te rennen. Hij stond er al.", "{s} wijst, stuurt en moppert. Na al die jaren mag dat."],
  derby: ["Een derby! Hier praten ze op de markt nog weken over.", "In deze stad is vandaag iedereen familie, behalve deze twee.", "Buren vandaag. Vrienden morgen misschien weer.", "De stad is verdeeld. Sommige huwelijken ook."],
  wind: ["De wind neemt de bal mee. Waarheen weet niemand.", "Een doeltrap waait bijna weer terug bij de keeper.", "De hoekvlaggen liggen plat. Ergens vliegt een pet over het veld."],
  kou: ["Het is zo koud dat de grensrechter zijn vlag met wanten vasthoudt.", "Wolkjes adem boven het middenveld. Het lijkt wel een stoomtrein.", "Op de tribune gaat de erwtensoep van hand tot hand."],
} satisfies Record<string, string[]>;
export type Tone = keyof typeof INFO;
export const infoLine = (d: Voice, tone: Tone, v: Vars) => fill(fresh(d, INFO[tone]), v);

/* ---------- Kaarten, overtredingen, blessures, begin en einde ---------- */
export const OTHER = {
  yellow: [
    "{v} maait {s} omver. Geel!",
    "{v} trekt {s} aan zijn shirt. Dat kost geel.",
    "Geel voor {v}. Hij zwaait nog vriendelijk naar de arbiter.",
    "{v} heeft iets te zeggen over het gezichtsvermogen van de scheidsrechter. Geel.",
    "{v} komt een uur te laat. {s} ligt, en de kaart is geel.",
    "Geel voor {v}! \"Ik raakte hem niet eens\", gebaart hij. {s} denkt daar anders over.",
    "{v} houdt {s} vast alsof hij hem in jaren niet heeft gezien. Geel.",
    "De scheidsrechter zoekt zijn zakken af. Daar is hij: geel voor {v}.",
    "{v} trapt de bal weg na het fluitsignaal. Geel, en dat is dom.",
    "Een harde charge van {v}. Geel, en hij mag niet klagen.",
  ],
  red: ["ROOD! {v} mag onder de douche!", "{v} gaat er met twee benen in. Rood, en terecht!", "ROOD voor {v}! {o} moet met een man minder verder.", "De scheidsrechter aarzelt geen moment: ROOD! {v} gooit zijn aanvoerdersblik in de struiken.", "Wat bezielt {v}? ROOD! Het bad loopt al vol."],
  red2: ["Tweede geel voor {v}. En dus ROOD!", "{v} had al geel. Nu heeft hij rood, en een lange wandeling voor de boeg.", "Alweer {v}! Geel, en nog eens geel, en dat is ROOD!"],
  foul: [
    "Overtreding van {v} op {s}. De arbiter houdt het bij een praatje.", "{v} raakt alles behalve de bal. Vrije trap op het middenveld.",
    "{v} duwt, {s} valt. De scheidsrechter fluit, het leven gaat door.", "{s} rolt drie keer om zijn as. Wonder boven wonder kan hij verder.",
    "Vrije trap. {v} helpt {s} overeind en fluistert iets. Het was geen excuus.", "Tik op de enkel van {s}. {v} kijkt naar de wolken.",
  ],
  injury: ["{s} blijft liggen. Dit ziet er niet goed uit...", "{s} grijpt naar zijn been. Hij kan niet verder!", "Het wordt stil. {s} staat niet meer op...", "{s} gebaart meteen naar de bank. Dit is mis.", "De verzorger schudt zijn hoofd. Voor {s} is het voorbij."],
  sub: ["Wissel bij {t}: {s} komt erin voor {a}.", "{t} wisselt. {a} eraf, {s} erin.", "Verse benen bij {t}: {s} vervangt {a}.", "{a} krijgt applaus en maakt plaats voor {s}. Wissel bij {t}."],
  start: ["Scheidsrechter {a} fluit. We zijn begonnen!", "De bal rolt! Scheidsrechter {a} heeft gefloten.", "Daar gaan we! {t} tegen {o}, onder leiding van scheidsrechter {a}."],
  second: ["De tweede helft is begonnen.", "Daar zijn ze weer. De thee is op, de bal rolt.", "We gaan verder. Nog vijfenveertig minuten."],
  half0: ["Nog geen doelpunten. De koffie is wel warm.", "Nul-nul. Het kan alleen maar beter worden.", "Geen goals, wel een lange rij bij de kantine."],
  halfClose: ["Alles kan nog.", "De trainers hebben een kwartier om iets te verzinnen.", "Spannend genoeg. Nu eerst een gehaktbal."],
  halfBig: ["In één van de kleedkamers wordt het nu luidruchtig.", "{o} heeft een wonder nodig, of een heel goede toespraak.", "Er wordt al gerekend aan de einduitslag."],
  endDraw: ["De punten worden gedeeld. Niemand weet of hij blij moet zijn.", "Gelijk. Daar kun je mee thuiskomen, maar niet mee opscheppen."],
  endClose: ["{t} sleept het eruit, met de hakken over de sloot.", "Een kleine zege voor {t}, maar ze tellen allemaal even zwaar.", "{o} stond er dichtbij. Dat wordt een stille bus."],
  endBig: ["{t} veegt de vloer aan met {o}.", "Een afstraffing. {o} wil snel naar huis.", "{t} laat er geen misverstand over bestaan."],
} satisfies Record<string, string[]>;
export const say = (d: Voice, k: keyof typeof OTHER, v: Vars) => fill(fresh(d, OTHER[k]), v);

/** Drie regels aanloop en één regel afloop. */
export function chanceLines(d: Voice, kind: SceneKind, out: Outcome, v: Vars): string[] {
  const own = KIND_END[kind]?.[out];
  const end = own && (kind === "penalty" || chance(d, 0.55)) ? own : END[out];
  const all = { ...v, n: surname(String(v.s)) };
  return [...fresh(d, BUILD[kind]), fresh(d, end)].map((l) => fill(l, all));
}

export interface GoalFacts { own: number; other: number; minute: number; mine: number; season: number; apps: number; age: number; slot: Pos }
/** Zegt wat dit doelpunt betekent: voor de stand, of voor de maker. Niet altijd, dan blijft het bijzonder. */
export function goalLine(d: Voice, f: GoalFacts, v: Vars): string | undefined {
  const k: string[] = [], diff = f.own - f.other, late = f.minute >= 85;
  if (f.mine === 3) k.push("hattrick");
  else if (late && diff === 0) k.push("lastEq");
  else if (late && diff === 1) k.push("lastWin");
  else {
    if (f.mine === 2) k.push("brace", "brace");
    if (f.own + f.other === 1) k.push(f.minute <= 6 ? "early" : "first");
    else if (diff === 0) k.push("eq", "eq");
    else if (diff === 1) k.push("lead");
    else if (diff === -1) k.push("back", "back");
    else if (diff < -1) k.push("pride");
    else k.push(diff >= 4 ? "rout" : "comfy");
    if (f.season === 1 && f.apps >= 8) k.push("season1", "season1");
    if (f.season >= 5) k.push("seasonN");
    if (f.age && f.age <= 19) k.push("young", "young");
    if (f.age >= 33) k.push("old");
    if (f.slot === "V") k.push("defender");
    if (chance(d, 0.15)) return undefined;
  }
  return fill(fresh(d, GOAL[pick(d, k)]), { ...v, n: surname(String(v.s)), g: f.season, l: f.age, m: f.minute });
}

export const WEATHER: Record<Weather, string> = { mooi: "Prima weer om te voetballen", regen: "Regen, het veld wordt zwaar", wind: "Harde wind, lastig voor hoge ballen", kou: "Vrieskou, het veld is hard" };

/** Het aantal verschillende zinnen, voor de nieuwsgierigen en voor de test. */
export const countLines = () => [BUILD, END, KIND_END, GOAL, SONGS, INFO, OTHER].reduce((n, x) => n + (JSON.stringify(x).match(/"[^"\\]*(?:\\.[^"\\]*)*"(?!:)/g)?.length ?? 0), 0);
