// Alle clubs en spelers zijn verzonnen. Via de redactie in het spel zijn alle namen aan te passen.

export const CLUBS: [name: string, short: string, ground: string, str: number, c1: string, c2: string][] = [
  // Eredivisie
  ["Mokum Amsterdam", "MOK", "Stadion De Grachten", 7.8, "#d8232a", "#ffffff"],
  ["Lichtstad Eindhoven", "LIC", "Gloeilamp Park", 7.6, "#c8102e", "#f4f4f4"],
  ["Maasstad Rotterdam", "MAA", "De Havenkuip", 7.4, "#c8102e", "#1a1a1a"],
  ["Textielstad Enschede", "TEX", "Het Weefgetouw", 6.5, "#e2001a", "#ffffff"],
  ["Gelre Arnhem", "GEL", "Rijnpark", 6.5, "#ffd500", "#111111"],
  ["Mijnstreek Kerkrade", "MIJ", "De Schacht", 6.1, "#ffd400", "#1b4fa0"],
  ["Domstad Utrecht", "DOM", "Onder de Toren", 5.9, "#e4002b", "#ffffff"],
  ["Koningsstad Tilburg", "KON", "De Kruik", 5.9, "#1d3f94", "#ffffff"],
  ["Pompeblêd Heerenveen", "POM", "It Sleatpark", 5.8, "#1560bd", "#ffffff"],
  ["Noorderlicht Groningen", "NOO", "Het Diepstadion", 5.7, "#00843d", "#ffffff"],
  ["Nassau Breda", "NAS", "De Spanjaardsgat", 5.6, "#ffcc00", "#111111"],
  ["Schiehaven Rotterdam", "SCH", "Het Kasteelplein", 5.5, "#d71920", "#ffffff"],
  ["De Dijk Volendam", "DIJ", "Palingstadion", 5.3, "#f36c21", "#111111"],
  ["Sint Servaas Maastricht", "SER", "De Vrijthof Arena", 5.2, "#c8102e", "#ffffff"],
  ["Keizerstad Nijmegen", "KEI", "De Waalbocht", 5.1, "#00843d", "#c8102e"],
  ["Schoenstad Waalwijk", "SCO", "De Leest", 5.0, "#1b4fa0", "#ffd400"],
  ["Residentie Den Haag", "RES", "Duinzicht", 4.9, "#006b3f", "#ffd400"],
  ["Veluwe Apeldoorn", "VEL", "De Heide", 4.6, "#1b4fa0", "#ffffff"],
  // Eerste Divisie
  ["Kaasstad Alkmaar", "KAA", "De Waag", 4.7, "#c8102e", "#ffffff"],
  ["Elfsteden Leeuwarden", "ELF", "Stadion Bartlehiem", 4.6, "#ffd400", "#1b4fa0"],
  ["Achterhoek Doetinchem", "ACH", "De Vijvers", 4.6, "#1b6fc0", "#ffffff"],
  ["Hertogstad Den Bosch", "HER", "De Bolle", 4.4, "#1b4fa0", "#ffffff"],
  ["Maasoever Venlo", "VEN", "De Grens", 4.4, "#ffd400", "#111111"],
  ["Merwede Dordrecht", "MER", "Aan de Krom", 4.2, "#006b3f", "#ffffff"],
  ["Zuiderzee Zwolle", "ZUI", "De Peperbus", 4.1, "#1d5fb0", "#ffffff"],
  ["Grasdorp Sittard", "GRA", "De Baandert Zuid", 4.0, "#ffd400", "#006b3f"],
  ["IJsselstad Deventer", "IJS", "De Koekplaats", 4.0, "#c8102e", "#ffd400"],
  ["Ros Almelo", "ROS", "Het Stoplicht", 3.9, "#1a1a1a", "#ffffff"],
  ["Spaarnestad Haarlem", "SPA", "De Bavo", 3.8, "#c8102e", "#1b4fa0"],
  ["Kasteelstad Helmond", "KAS", "De Gracht", 3.6, "#c8102e", "#111111"],
  ["Turfstekers Veendam", "TUR", "De Lange Leegte Oost", 3.6, "#ffd400", "#111111"],
  ["Hunebed Emmen", "HUN", "Het Veen", 3.6, "#c8102e", "#ffffff"],
  ["Gooi Hilversum", "GOO", "Zendmast Park", 3.4, "#1b6fc0", "#ffffff"],
  ["Maasland Oss", "OSS", "De Worst", 3.3, "#c8102e", "#ffffff"],
  ["Zeeuwse Leeuw Middelburg", "ZEE", "De Golfbreker", 3.2, "#1b4fa0", "#c8102e"],
  ["Bollenstreek Lisse", "BOL", "Tulpenveld", 3.1, "#d63384", "#ffffff"],
];

export const FOREIGN: [string, string, string, number, string, string][] = [
  ["Lombardia Milano", "LOM", "Italië", 8.7, "#111111", "#c8102e"],
  ["Piemonte Torino", "PIE", "Italië", 8.4, "#111111", "#ffffff"],
  ["Castilla Madrid", "CAS", "Spanje", 8.3, "#ffffff", "#5b2d8e"],
  ["Ramblas Barcelona", "RAM", "Spanje", 8.5, "#a50044", "#004d98"],
  ["Isar München", "ISA", "Duitsland", 8.1, "#c8102e", "#ffffff"],
  ["Ruhrpott Dortmund", "RUH", "Duitsland", 8.0, "#ffe600", "#111111"],
  ["Mersey United", "MER", "Engeland", 7.9, "#c8102e", "#ffffff"],
  ["Northbank London", "NBL", "Engeland", 7.8, "#e2001a", "#ffffff"],
  ["Canebière Marseille", "CAN", "Frankrijk", 7.8, "#ffffff", "#2faee0"],
  ["Tour Paris", "TOU", "Frankrijk", 7.7, "#12305b", "#c8102e"],
  ["Águia Lisboa", "AGU", "Portugal", 7.5, "#e2001a", "#ffffff"],
  ["Ribeira Porto", "RIB", "Portugal", 7.6, "#1b4fa0", "#ffffff"],
  ["Parc Bruxelles", "PAR", "België", 7.1, "#5b2d8e", "#ffffff"],
  ["Belfort Brugge", "BEL", "België", 6.9, "#1b4fa0", "#111111"],
  ["Clyde Glasgow Rovers", "CLY", "Schotland", 7.0, "#1b4fa0", "#ffffff"],
  ["Praterstern Wien", "PRA", "Oostenrijk", 6.4, "#006b3f", "#ffffff"],
  ["Limmat Zürich", "LIM", "Zwitserland", 6.3, "#1b6fc0", "#ffffff"],
  ["Nyhavn København", "NYH", "Denemarken", 6.4, "#1b4fa0", "#ffffff"],
  ["Göta Göteborg", "GOT", "Zweden", 6.6, "#1b6fc0", "#ffffff"],
  ["Fjord Trondheim", "FJO", "Noorwegen", 6.2, "#ffffff", "#111111"],
  ["Lokomotief Moskva", "LOK", "Rusland", 6.7, "#c8102e", "#ffffff"],
  ["Dnipro Kyiv", "DNI", "Oekraïne", 6.9, "#ffffff", "#1b4fa0"],
  ["Vistula Warszawa", "VIS", "Polen", 6.2, "#006b3f", "#ffffff"],
  ["Moldau Praha", "MOL", "Tsjechië", 6.5, "#7a1f2b", "#ffffff"],
  ["Bosporus Istanbul", "BOS", "Turkije", 6.8, "#a50021", "#ffb81c"],
  ["Pireus Athinai", "PIR", "Griekenland", 6.6, "#c8102e", "#ffffff"],
  ["Vitosha Sofia", "VIT", "Bulgarije", 6.2, "#c8102e", "#ffffff"],
  ["Karpaten Bucuresti", "KAR", "Roemenië", 6.6, "#c8102e", "#1b4fa0"],
];

export const FIRST = (
  "Arjan Barry Bas Ben Bert Bram Chris Danny Dennis Dick Edwin Erik Erwin Frank Fred Geert Gerard Gijs Guus Hans Harm Harry Henk " +
  "Huub Ivo Jaap Jan Jeroen Jochem Joop Joost Jos Jurgen Kees Koen Lars Leo Luuk Maarten Marcel Mario Mark Martin Maurice Michel Mike " +
  "Niels Patrick Paul Peter Piet Raymond Remco Rene Richard Rob Robert Roel Ron Ronnie Ruud Sander Sjaak Stefan Theo Tim Tom Ton Vincent " +
  "Wim Winston Orlando Romeo Stanley Humphrey Glenn Melvin Clyde Errol Rachid Youssef Karim Said Mustafa Orhan Dragan Zoran Igor Tibor " +
  "Jesper Henrik Anders Mikael Kofi Emeka Sunday Luciano Paulo"
).split(" ");

export const LAST = (
  "Aalbers|van Aken|Baksteen|Beekhuis|ten Berge|van den Bosch-Kaag|Brandsma|Breukink|Brink|van Buuren|Dekkers|van Dalsum|Dijkgraaf|Doornbos|Driessen|" +
  "van Eck|Elsinga|Engelhart|van Essen|Fokkema|Geurtsen|de Goede|Groeneveld|de Haas|Hamstra|Harmsen|van der Heide|Heijnen|Hendriksz|Hoekstra|Hofland|" +
  "Hoogland|Huizinga|Jansma|Jorritsma|Kamphuis|Kampman|Ketelaar|Klaassens|Kleinjan|Kloosterboer|Knol|Kooistra|Kramer|Kroon|Kuiper|van Laar|Lammers|" +
  "van der Laan|Leeflang|Lemmens|Linders|Maassen|van der Meij|Meulenbelt|Mulder|Nagtegaal|van Nes|Nieuwenhuis|Nijland|Noordman|Offerman|Olthof|van Oort|" +
  "Oosterhof|Peeters|Pieterse|van de Pol|Postma|Prins|van Raalte|Reinders|Riemersma|Roelofs|Rozema|Ruiter|Schaap|Scholtens|Schoonhoven|Slagter|Smeets|" +
  "Snijder-Vos|Spaan|Spijkerman|Steenstra|Stolk|Terpstra|Tichelaar|Timmer|Tuinman|Veenstra|Veldkamp|van Velzen|Verbeek|Verhagen|Vermaat|Visser|Vlietstra|" +
  "van Vliet|Vonk|de Vries|Wagenaar|Westra|Wiersma|Wijnstok|Wildeboer|Willemse|van Zanten|Zijlstra|Zondervan|Zwart|Accord|Biervliet|Doelwijt|Emanuelson-Riet|" +
  "Fernand|Kartowidjojo|Lieveld|Pinas|Ramdin|Soekhoe|Vreden|Amrani|Bouzidi|El Khattab|Ouali|Yildirim|Demirci|Petrovski|Markovic|Kovacs|Nielsen|Lindqvist|Mensah|Okafor|da Costa"
).split("|");

export const REFS = ["Van Fluiten", "De Strenge", "Kaartman", "Blindeman", "Van der Linie", "Rechtuit", "Twijfel", "De Klok", "Voordeel", "Van Gaatdoor"];

export const SPONSORS = [
  "Bakkerij De Krentenbol", "Verzekeraar Zeker & Vast", "Autohandel Roest", "Krakeling Chips", "Pils van Opa", "Keukenhal Van Nispen",
  "Computerland Turbo 486", "Vloerbedekking Pluis", "Loodgieter Lek & Zn.", "Reisbureau Zonneschijn", "Kwark King", "Tuincentrum De Kabouter",
  "Zuivelfabriek Melkweg", "Telefoonboer Draaischijf", "Matrassenreus Snurk", "Drukkerij Inktvlek",
];

export const INJURIES: [string, number, number][] = [
  ["verrekte hamstring", 2, 4], ["gekneusde enkel", 1, 3], ["liesblessure", 2, 6], ["kniebanden gescheurd", 10, 24], ["zweepslag", 3, 6],
  ["hersenschudding", 1, 2], ["gebroken teen", 3, 6], ["dikke knie", 1, 4], ["gebroken middenvoetsbeentje", 6, 10], ["rugklachten", 1, 3],
];

export const FORMATIONS = ["4-4-2", "4-3-3", "3-5-2", "5-3-2", "4-5-1", "3-4-3"];
export const STYLE_NAMES = ["Muurtje bouwen", "Behoudend", "Evenwichtig", "Aanvallend", "Alles naar voren"];
export const AGGR_NAMES = ["Fluwelen handschoen", "Rustig", "Normaal", "Stevig", "Op het randje"];

export const CHAR_INFO: Record<string, string> = {
  leider: "Leider: trekt de rest mee",
  heethoofd: "Heethoofd: pakt snel een kaart, wordt wakker van een donderpreek",
  gevoelig: "Gevoelig: heeft vertrouwen nodig",
  werker: "Werker: laat zich nooit gek maken",
  diva: "Diva: wil geprezen worden, of betaald",
  grapjas: "Grapjas: houdt de sfeer erin",
  koel: "Koel: ideaal voor strafschoppen",
};

export const TRAIN_INFO: Record<string, { label: string; short: string; info: string }> = {
  conditie: { label: "Conditie", short: "CON", info: "Bouwt uithoudingsvermogen op. Zwaar." },
  techniek: { label: "Techniek", short: "TEC", info: "Spelers worden langzaam beter. Zwaar." },
  corners: { label: "Hoekschoppen", short: "HOE", info: "Meer gevaar uit hoekschoppen." },
  vrijetrap: { label: "Vrije trappen", short: "VRT", info: "Meer gevaar uit vrije trappen." },
  strafschop: { label: "Strafschoppen", short: "STR", info: "Hogere kans vanaf de stip." },
  buitenspel: { label: "Buitenspelval", short: "BUI", info: "Zonder oefening is de val levensgevaarlijk." },
  gymnastiek: { label: "Gymnastiek", short: "GYM", info: "Minder blessures." },
  herstel: { label: "Herstel", short: "HER", info: "Sauna en massage. Conditie omhoog." },
  teamgeest: { label: "Teamgeest", short: "TEA", info: "Bowlen, barbecue, praten. Moraal omhoog." },
  vrij: { label: "Vrij", short: "---", info: "Uitslapen mag ook een keer." },
};
