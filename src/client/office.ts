import { rnd } from "../engine";

type C = CanvasRenderingContext2D;
export interface OfficeView { colors: [string, string]; week: number; trophies: number; unread: boolean; lights: boolean }
const R = (c: C, x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
const bevel = (c: C, x: number, y: number, w: number, h: number, m: string, l: string, d: string) => { R(c, x, y, w, h, m); R(c, x, y, w, 1, l); R(c, x, y, 1, h, l); R(c, x, y + h - 1, w, 1, d); R(c, x + w - 1, y, 1, h, d); };
const dither = (c: C, x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; for (let j = 0; j < h; j++) for (let i = (j % 2); i < w; i += 2) c.fillRect(x + i, y + j, 1, 1); };

/** Tekent het kantoor op 320 x 200 beeldpunten. */
export function drawOffice(c: C, v: OfficeView, t: number) {
  const d = { rng: 5 };
  // Muur en lambrisering
  R(c, 0, 0, 320, 200, "#5f8f78"); dither(c, 0, 0, 320, 16, "#4d7a66");
  for (let x = 0; x < 320; x += 16) R(c, x, 0, 1, 112, "#588671");
  R(c, 0, 112, 320, 4, "#8a5a33"); R(c, 0, 112, 320, 1, "#b57c4a"); R(c, 0, 116, 320, 34, "#6f4526");
  for (let x = 4; x < 320; x += 24) { bevel(c, x, 120, 20, 26, "#7a4d2b", "#5a3619", "#93623a"); }
  // Vloer
  R(c, 0, 150, 320, 50, "#3f5670"); for (let y = 151; y < 200; y += 3) for (let x = (y % 2) * 3; x < 320; x += 6) R(c, x, y, 1, 1, rnd(d) < 0.5 ? "#4d6682" : "#354a62");

  // Raam met uitzicht op het stadion
  R(c, 10, 12, 92, 66, "#e9e2cf"); R(c, 12, 14, 88, 62, "#b8ae94");
  const winter = v.week >= 20 && v.week <= 33, sky = v.lights ? "#141c45" : winter ? "#b9c7d6" : "#7db7ea";
  R(c, 14, 16, 84, 58, sky);
  if (!v.lights) { const cx = 14 + ((t / 260) % 100); for (const [o, y] of [[0, 22], [46, 28]]) { const x = 14 + ((cx + o) % 84); c.save(); c.beginPath(); c.rect(14, 16, 84, 58); c.clip(); R(c, x, y, 16, 3, "#fff"); R(c, x + 3, y - 2, 8, 2, "#fff"); c.restore(); } }
  else for (let i = 0; i < 16; i++) R(c, 15 + Math.floor(rnd(d) * 82), 17 + Math.floor(rnd(d) * 18), 1, 1, "#fff");
  R(c, 14, 46, 84, 4, "#8a919c"); R(c, 18, 40, 76, 7, "#59606b");
  for (let x = 19; x < 93; x += 2) for (let y = 48; y < 57; y += 2) R(c, x, y, 1, 1, [v.colors[0], v.colors[1], "#4a5260", "#4a5260"][Math.floor(rnd(d) * 4)]);
  R(c, 14, 57, 84, 17, winter ? "#e7eef2" : "#3f9a48"); if (!winter) for (let x = 14; x < 98; x += 12) R(c, x, 57, 6, 17, "#379040");
  R(c, 55, 57, 1, 17, "#fff"); R(c, 26, 60, 1, 8, "#fff"); R(c, 85, 60, 1, 8, "#fff");
  for (const x of [20, 90]) { R(c, x, 24, 2, 34, "#6b7280"); R(c, x - 4, 20, 10, 5, v.lights ? "#fff6c8" : "#9aa3ae"); }
  if (winter) for (let i = 0; i < 18; i++) { const x = 14 + ((i * 37 + t / 60) % 84), y = 16 + ((i * 23 + t / 34) % 58); R(c, Math.floor(x), Math.floor(y), 1, 1, "#fff"); }
  R(c, 55, 14, 2, 62, "#e9e2cf"); R(c, 10, 77, 94, 4, "#f7f1e0"); R(c, 10, 81, 94, 1, "#a89d82");

  // Wandkalender
  bevel(c, 112, 18, 24, 30, "#f7f3e6", "#fff", "#b3ab95"); R(c, 112, 18, 24, 7, v.colors[0]);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) R(c, 115 + x * 3, 29 + y * 4, 2, 2, (y * 6 + x) === v.week % 24 ? "#d7261e" : "#9b9482");

  // Tactiekbord
  bevel(c, 146, 12, 70, 50, "#8a5a33", "#b57c4a", "#5a3619"); R(c, 149, 15, 64, 44, "#1f6b3a");
  c.fillStyle = "#cfe8d2"; R(c, 152, 18, 58, 1, "#cfe8d2"); R(c, 152, 55, 58, 1, "#cfe8d2"); R(c, 152, 18, 1, 38, "#cfe8d2"); R(c, 209, 18, 1, 38, "#cfe8d2"); R(c, 180, 18, 1, 38, "#cfe8d2"); R(c, 152, 29, 8, 1, "#cfe8d2"); R(c, 152, 44, 8, 1, "#cfe8d2"); R(c, 160, 29, 1, 16, "#cfe8d2");
  for (const [x, y] of [[155, 36], [165, 23], [165, 33], [165, 41], [165, 50], [177, 27], [177, 46], [188, 36], [199, 24], [201, 37], [199, 49]]) { R(c, x - 1, y, 4, 2, v.colors[0]); R(c, x, y - 1, 2, 4, v.colors[0]); }
  for (let i = 0; i < 9; i++) R(c, 186 + i, 32 - Math.floor(i / 2), 1, 1, "#fff");

  // Prijzenkast
  bevel(c, 232, 10, 80, 76, "#6f4526", "#a06a3c", "#3e2412"); R(c, 236, 14, 72, 32, "#2a1a0e"); R(c, 236, 49, 72, 33, "#2a1a0e"); R(c, 236, 46, 72, 3, "#8a5a33");
  for (let i = 0; i < 8; i++) {
    const x = 241 + (i % 4) * 17, y = i < 4 ? 45 : 81;
    if (i < v.trophies) { R(c, x, y - 4, 9, 4, "#2b2b2b"); R(c, x + 3, y - 9, 3, 5, "#c99a1e"); R(c, x, y - 20, 9, 9, "#f2c230"); R(c, x + 1, y - 11, 7, 2, "#c99a1e"); R(c, x - 2, y - 18, 2, 5, "#c99a1e"); R(c, x + 9, y - 18, 2, 5, "#c99a1e"); R(c, x + 2, y - 19, 2, 6, "#fff3b0"); }
    else R(c, x, y - 1, 9, 1, "#4a311d");
  }
  if (!v.trophies) { R(c, 262, 73, 8, 8, "#7c6a52"); R(c, 264, 70, 4, 3, "#7c6a52"); } // een oud bloempotje

  // Archiefkast
  bevel(c, 4, 92, 42, 74, "#8b95a1", "#b9c2cc", "#5b646f");
  for (let i = 0; i < 3; i++) { bevel(c, 8, 97 + i * 22, 34, 19, "#9aa5b1", "#c8d0d8", "#69737f"); R(c, 19, 101 + i * 22, 12, 4, "#f7f3e6"); R(c, 20, 109 + i * 22, 10, 2, "#4b545e"); }
  // Trainingstas en bal naast de kast
  R(c, 10, 168, 38, 18, "#1d2b45"); R(c, 10, 168, 38, 3, v.colors[0]); R(c, 18, 163, 2, 6, "#0f172a"); R(c, 38, 163, 2, 6, "#0f172a"); R(c, 18, 163, 22, 2, "#0f172a"); R(c, 24, 174, 10, 6, "#f7f3e6");
  R(c, 54, 176, 8, 12, "#fff"); R(c, 52, 178, 12, 8, "#fff"); R(c, 56, 180, 4, 4, "#1a1a1a"); R(c, 52, 180, 2, 2, "#1a1a1a"); R(c, 62, 184, 2, 2, "#1a1a1a"); R(c, 57, 176, 2, 1, "#1a1a1a");

  // Televisie met teletekst
  bevel(c, 250, 116, 60, 48, "#4a3524", "#7a5a3e", "#241810"); R(c, 254, 120, 42, 34, "#05070c");
  R(c, 256, 122, 38, 4, "#1230c8"); for (let y = 0; y < 6; y++) { R(c, 256, 129 + y * 4, 20 + Math.floor(rnd(d) * 8), 2, ["#ffe94a", "#4ae8ff", "#fff", "#4dff5a", "#fff", "#ff5a5a"][y]); R(c, 288, 129 + y * 4, 5, 2, "#fff"); }
  if (Math.floor(t / 500) % 2) R(c, 257, 123, 4, 2, "#fff");
  for (let i = 0; i < 4; i++) R(c, 301, 122 + i * 7, 5, 3, i ? "#c9b899" : "#ff3b30"); R(c, 252, 164, 8, 16, "#241810"); R(c, 300, 164, 8, 16, "#241810"); R(c, 266, 96, 1, 20, "#a0a7b0"); R(c, 282, 100, 1, 16, "#a0a7b0");

  // Bureau
  bevel(c, 62, 138, 178, 12, "#a56a3a", "#d19256", "#5a3619"); R(c, 64, 140, 174, 2, "#b87a46");
  bevel(c, 68, 150, 166, 46, "#83502a", "#a56a3a", "#4a2c14"); bevel(c, 74, 155, 40, 16, "#915a31", "#b57c4a", "#4a2c14"); bevel(c, 74, 174, 40, 16, "#915a31", "#b57c4a", "#4a2c14"); R(c, 90, 162, 8, 2, "#e6c36a"); R(c, 90, 181, 8, 2, "#e6c36a");
  R(c, 124, 155, 104, 38, "#6f4120");
  // Krant
  R(c, 70, 133, 34, 7, "#efe9d8"); R(c, 70, 133, 34, 1, "#fff"); R(c, 73, 135, 18, 2, "#333"); for (let i = 0; i < 3; i++) R(c, 93, 135 + i, 8, 1, i % 2 ? "#efe9d8" : "#8d8878");
  // Telefoon met draaischijf
  const ring = v.unread && Math.floor(t / 90) % 12 < 4 ? 1 : 0;
  R(c, 114, 128, 24, 11, "#b7202a"); R(c, 117, 125, 18, 4, "#b7202a"); R(c, 121, 129, 10, 8, "#f3eede"); R(c, 124, 131, 4, 4, "#b7202a"); R(c, 111, 121 - ring, 30, 4, "#d8323c"); R(c, 110, 122 - ring, 6, 6, "#d8323c"); R(c, 136, 122 - ring, 6, 6, "#d8323c");
  // Postvak
  bevel(c, 150, 130, 36, 9, "#5b646f", "#8b95a1", "#333a42"); R(c, 153, 127, 29, 4, "#f7f3e6"); R(c, 155, 124, 27, 3, v.unread ? "#ffe27a" : "#e2dcc8");
  if (v.unread) { R(c, 176, 120, 8, 8, "#d7261e"); R(c, 179, 121, 2, 4, "#fff"); R(c, 179, 126, 2, 1, "#fff"); }
  // Rekenmachine en geldkistje
  bevel(c, 194, 126, 24, 13, "#2f6b4a", "#4f9a70", "#17402a"); R(c, 197, 128, 18, 4, "#b9d8a8"); for (let i = 0; i < 5; i++) R(c, 197 + i * 4, 134, 2, 2, "#e8e2cf");
  R(c, 220, 135, 14, 4, "#e6c36a"); R(c, 221, 133, 10, 2, "#f7dc8a"); R(c, 223, 131, 8, 2, "#e6c36a");
  // Bureaulamp
  R(c, 232, 110, 2, 28, "#caa33c"); R(c, 222, 104, 18, 7, "#1f7a4a"); R(c, 225, 101, 12, 3, "#2a9a5e"); R(c, 224, 111, 14, 1, "#fff2b0"); R(c, 228, 137, 10, 2, "#caa33c");
  if (v.lights) { c.fillStyle = "rgba(8,12,40,.28)"; c.fillRect(0, 0, 320, 200); c.fillStyle = "rgba(255,236,160,.16)"; c.beginPath(); c.moveTo(222, 111); c.lineTo(240, 111); c.lineTo(262, 150); c.lineTo(186, 150); c.fill(); }
}

export const HOTSPOTS: { id: string; label: string; x: number; y: number; w: number; h: number }[] = [
  { id: "stadion", label: "Stadion", x: 10, y: 12, w: 94, h: 70 },
  { id: "programma", label: "Programma", x: 110, y: 16, w: 28, h: 34 },
  { id: "opstelling", label: "Opstelling en tactiek", x: 146, y: 12, w: 70, h: 50 },
  { id: "erelijst", label: "Prijzenkast", x: 232, y: 10, w: 80, h: 76 },
  { id: "selectie", label: "Selectie", x: 4, y: 92, w: 42, h: 70 },
  { id: "training", label: "Training", x: 6, y: 163, w: 60, h: 28 },
  { id: "krant", label: "Krant", x: 68, y: 129, w: 38, h: 14 },
  { id: "transfers", label: "Transfers", x: 108, y: 118, w: 36, h: 23 },
  { id: "post", label: "Postvak", x: 148, y: 118, w: 40, h: 23 },
  { id: "financien", label: "Financiën", x: 192, y: 122, w: 44, h: 19 },
  { id: "teletekst", label: "Teletekst: standen", x: 248, y: 96, w: 64, h: 70 },
];
