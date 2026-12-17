import type { Scene } from "../engine";
import { ART } from "./art";
import { drawScene, H, Pitch, sceneLength, TIMES, W, type Kit, type View } from "./scenes";

/** Wat het wedstrijdscherm nodig heeft om beeld te maken. */
export interface Picture {
  canvas: HTMLCanvasElement;
  times(s: Scene): { build: number; flight: number; total: number };
  idle(dt: number, t: number, press: number, dim: number): void;
  scene(s: Scene, ms: number): void;
  dispose(): void;
}

/** Eenvoudig 2D-beeld, voor apparaten zonder bruikbare 3D. */
export function flatPicture(kh: Kit, ka: Kit, view: View, forms: [string, string]): Picture {
  const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
  const c = canvas.getContext("2d")!, pitch = new Pitch(...forms);
  return {
    canvas, dispose() {},
    times: (s) => ({ build: TIMES.build, flight: TIMES.flight, total: sceneLength(s) }),
    idle(dt, t, press) { pitch.update(dt, press); pitch.draw(c, kh, ka, view, t); },
    scene(s, ms) { drawScene(c, s, ms, s.side ? ka : kh, s.side ? kh : ka, view); },
  };
}

/** Het 3D-beeld. Wordt pas opgehaald als er een wedstrijd begint. */
export async function richPicture(kh: Kit, ka: Kit, view: View, forms: [string, string]): Promise<Picture> {
  const { Stage, timing } = await import("./three/stage");
  const canvas = document.createElement("canvas");
  const st = await Stage.create(canvas, ART, kh, ka, view, forms);
  // Eén beeld vooraf, zodat het opstarten niet midden in de wedstrijd hapert.
  st.idle(16, 0, 0, 0);
  return { canvas, times: timing, idle: (...a) => st.idle(...a), scene: (s, ms) => st.scene(s, ms), dispose: () => st.dispose() };
}
