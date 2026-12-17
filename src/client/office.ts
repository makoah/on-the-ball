export type Spot = [x: number, y: number, w: number, h: number];
// Plaatsen in procenten van het beeld, berekend uit het 3D-model van het kantoor.
export const ROOM: Record<string, Spot> = {"stadion": [13.7, 12.7, 25.2, 30.5], "programma": [40.7, 20.3, 4.6, 10.3], "opstelling": [47.7, 15.8, 18.2, 20.7], "erelijst": [68.7, 11.7, 23.8, 30.9], "selectie": [1.7, 47.3, 7.5, 25.9], "training": [16.4, 62.0, 17.2, 12.4], "krant": [0, 73.2, 24.5, 14.0], "transfers": [19.9, 63.6, 9.7, 10.9], "post": [63.5, 63.6, 12.6, 12.2], "financien": [74.1, 72.8, 20.8, 14.1], "teletekst": [86.3, 50.3, 13.7, 20.7]};
export const CUPS: Spot[] = [[69.7, 14.5, 5.7, 14.5], [74.7, 14.5, 5.9, 14.5], [79.7, 14.5, 6.1, 14.5], [84.7, 14.5, 6.2, 14.5], [69.1, 30.4, 5.5, 11.1], [74.0, 30.4, 5.6, 11.1], [78.9, 30.4, 5.7, 11.1], [83.8, 30.4, 5.8, 11.1]];
/** Het stuk van de prijzenkast dat apart is gemaakt, met alle bekers erin. */
export const CASE: Spot = [66, 8, 28, 36];
export const LABELS: Record<string, string> = { stadion: "Stadion", programma: "Programma", opstelling: "Opstelling en tactiek", erelijst: "Prijzenkast", selectie: "Selectie", training: "Training", krant: "Krant", transfers: "Transfers", post: "Postvak", financien: "Financiën", teletekst: "Teletekst: standen" };
