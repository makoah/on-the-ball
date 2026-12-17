"use client";
import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import type { Club, GameState, Manager, Player } from "../engine";
import { sfx } from "../client/audio";
import { ART } from "../client/art";

export type Screen = "kantoor" | "selectie" | "opstelling" | "training" | "transfers" | "financien" | "stadion" | "teletekst" | "post" | "krant" | "programma" | "erelijst" | "instellingen";
export interface Game {
  g: GameState; m: Manager; c: Club;
  /** Voert een wijziging uit, tekent opnieuw en bewaart het spel. */
  act: <T>(fn: () => T) => T;
  go: (s: Screen) => void;
  say: (text: string) => void;
}
export const GameCtx = createContext<Game>(null as unknown as Game);
export const useGame = () => useContext(GameCtx);

export const fl = (n: number) => `${n < 0 ? "-" : ""}f ${Math.abs(Math.round(n)).toLocaleString("nl-NL")}`;
export const dt = (d: Date) => d.toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function Win({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return <section className="win"><header><h2>{title}</h2>{right}</header><div className="in">{children}</div></section>;
}
/** Een vel papier op een klembord. */
export function Board({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return <section className="clip"><img className="klem" src={`${ART}clip.webp`} alt="" /><div className="sheetp"><header><h2>{title}</h2>{right}</header>{children}</div></section>;
}
/** Witte cijfers op een donkere foto van het bureau. */
export function Dark({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return <section className="dark"><header><h2>{title}</h2>{right}</header>{children}</section>;
}
export function Btn({ onClick, children, className = "", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`btn ${className}`} onClick={(e) => { sfx.click(); onClick?.(e); }} {...p}>{children}</button>;
}
export function Bar({ v, label }: { v: number; label: string }) {
  const x = Math.round(Math.max(0, Math.min(100, v)));
  return <span className="bar" role="img" aria-label={`${label} ${x} van 100`} title={`${label} ${x}`}><i className={x < 40 ? "lo" : x < 65 ? "mid" : ""} style={{ width: `${x}%` }} /></span>;
}
export const Tag = ({ p }: { p: string }) => <span className={`tag ${p}`} title={{ K: "Keeper", V: "Verdediger", M: "Middenvelder", A: "Aanvaller" }[p]}>{p}</span>;

export function Shirt({ colors, size = 34 }: { colors: [string, string]; size?: number }) {
  const [a, b] = colors;
  return (
    <svg className="shirt" style={{ width: size, height: size * 0.88 }} viewBox="0 0 17 15" shapeRendering="crispEdges" aria-hidden>
      <path d="M0 3h1V2h2V1h3v1h1v1h3V2h1V1h3v1h2v1h1v4h-1v1h-2V7h-1v8H4V7H3v1H1V7H0z" fill="#000" />
      <path d="M1 4h1V3h2V2h1v1h2v1h3V3h2V2h1v1h2v1h1v2h-2V5h-2v9H5V5H3v1H1z" fill={a} />
      <path d="M7 4h3v10H7z" fill={b} />
    </svg>
  );
}

export function status(p: Player): string {
  if (p.inj) return `${p.injName ?? "Geblesseerd"} (${p.inj} wk)`;
  if (p.sus) return `Geschorst (${p.sus})`;
  if (p.con < 45) return "Doodmoe";
  return "";
}
const last = (n: string) => n.split(" ").slice(1).join(" ") || n;
export const shortName = (n: string) => last(n);

/** Een gezicht van blokjes dat meekijkt met de stemming tijdens onderhandelingen. */
export function Face({ mood, seed }: { mood: number; seed: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current?.getContext("2d"); if (!c) return;
    const R = (x: number, y: number, w: number, h: number, k: string) => { c.fillStyle = k; c.fillRect(x, y, w, h); };
    const skin = ["#f0c39a", "#e3ad82", "#c98a5b", "#8a5a3a"][seed % 4], hair = ["#2b1a10", "#6b4423", "#a9a9a9", "#111"][(seed >> 2) % 4], tie = ["#b5231f", "#1c3f8f", "#17703a"][seed % 3];
    R(0, 0, 28, 28, "#9fb7a6"); R(4, 23, 20, 5, "#2b3140"); R(12, 22, 4, 6, "#fff"); R(13, 23, 2, 5, tie);
    R(8, 6, 12, 15, skin); R(12, 20, 4, 3, skin); R(7, 11, 1, 4, skin); R(20, 11, 1, 4, skin);
    R(7, 3, 14, 4, hair); R(7, 6, 2, 5, hair); R(19, 6, 2, 5, hair); if (seed % 5 < 2) R(10, 16, 8, 1, hair);
    const angry = mood < 37, glad = mood > 66;
    R(10, 11, 2, 2, "#fff"); R(16, 11, 2, 2, "#fff"); R(11, 11, 1, 2, "#111"); R(16, 11, 1, 2, "#111");
    if (angry) { R(10, 9, 1, 1, hair); R(11, 10, 1, 1, hair); R(17, 9, 1, 1, hair); R(16, 10, 1, 1, hair); R(8, 13, 2, 3, "rgba(200,30,20,.45)"); R(18, 13, 2, 3, "rgba(200,30,20,.45)"); } else { R(10, 9, 2, 1, hair); R(16, 9, 2, 1, hair); }
    R(13, 13, 2, 3, "rgba(0,0,0,.18)");
    if (glad) { R(11, 17, 6, 1, "#7c1f1a"); R(12, 18, 4, 1, "#fff"); R(10, 16, 1, 1, "#7c1f1a"); R(17, 16, 1, 1, "#7c1f1a"); } else if (angry) { R(12, 17, 4, 1, "#7c1f1a"); R(11, 18, 1, 1, "#7c1f1a"); R(16, 18, 1, 1, "#7c1f1a"); } else R(11, 18, 6, 1, "#7c1f1a");
  }, [mood, seed]);
  return <canvas ref={ref} className="face" width={28} height={28} role="img" aria-label={mood > 66 ? "Kijkt vriendelijk" : mood > 36 ? "Kijkt afwachtend" : "Kijkt geïrriteerd"} />;
}
