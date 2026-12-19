import { currentSlot, position, type GameState } from "../engine";

export interface Label { manager: string; club: string; colors: [string, string]; season: number; week: number; pos: number }
export interface SaveInfo { slot: number; rev: number; label: Label; at: string }
export interface Account { accounts: boolean; codeNeeded: boolean; user: string | null; email?: string | null; mail?: boolean; down?: boolean }

export class SaveError extends Error { constructor(m: string, readonly status: number) { super(m); } }

async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  let r: Response;
  try { r = await fetch(path, { method, headers: body ? { "content-type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined, cache: "no-store" }); }
  catch { throw new SaveError("Geen verbinding. Controleer je internet.", 0); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new SaveError(j.error ?? "Er ging iets mis op de server.", r.status);
  return j as T;
}
export const me = () => api<Account>("/api/me").catch(() => ({ accounts: false, codeNeeded: false, user: null, down: true }) as Account);
export interface Who { user: string; email: string | null }
export const auth = (action: "login" | "register", f: { name: string; password: string; code: string; email: string }) => api<Who>(`/api/auth/${action}`, "POST", f);
export const forgot = (email: string) => api("/api/auth/forgot", "POST", { email });
export const resetPassword = (token: string, password: string) => api<Who>("/api/auth/reset", "POST", { token, password });
export const saveEmail = (email: string, password: string) => api<{ email: string }>("/api/auth/email", "POST", { email, password });
export const logout = () => api("/api/auth/logout", "POST", {});

export function labelOf(g: GameState): Label {
  const m = g.managers[0], c = g.clubs[m.club];
  return { manager: m.name, club: c.name, colors: c.colors, season: g.season, week: currentSlot(g).week, pos: position(g, c.id) };
}

async function pack(s: string): Promise<string> {
  const buf = new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
  let out = "";
  for (let i = 0; i < buf.length; i += 8190) out += btoa(String.fromCharCode(...buf.subarray(i, i + 8190)));
  return out;
}
async function unpack(s: string): Promise<string> {
  const bin = Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  return new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
}

/** Bewaart bij het account, of in deze browser als je als gast speelt. */
export interface Store { list(): Promise<SaveInfo[]>; load(slot: number): Promise<{ g: GameState; rev: number }>; save(slot: number, g: GameState, rev: number): Promise<number>; remove(slot: number): Promise<void> }

export const cloud: Store = {
  async list() { return (await api<{ saves: (Omit<SaveInfo, "label"> & { label: string })[] }>("/api/saves")).saves.map((s) => ({ ...s, label: JSON.parse(s.label) })); },
  async load(slot) { const r = await api<{ rev: number; data: string }>(`/api/saves/${slot}`); return { g: JSON.parse(await unpack(r.data)), rev: r.rev }; },
  async save(slot, g, rev) { return (await api<{ rev: number }>(`/api/saves/${slot}`, "PUT", { rev, label: JSON.stringify(labelOf(g)), data: await pack(JSON.stringify(g)) })).rev; },
  async remove(slot) { await api(`/api/saves/${slot}`, "DELETE"); },
};
const key = (s: number) => `aftrap94:spel:${s}`;
export const local: Store = {
  async list() {
    const out: SaveInfo[] = [];
    for (const slot of [1, 2, 3]) try { const s = localStorage.getItem(key(slot)); if (s) { const { label, rev, at } = JSON.parse(s); out.push({ slot, rev, label, at }); } } catch { /* onleesbaar spel overslaan */ }
    return out;
  },
  async load(slot) { const s = localStorage.getItem(key(slot)); if (!s) throw new SaveError("Dat spel bestaat niet.", 404); const { data, rev } = JSON.parse(s); return { g: JSON.parse(await unpack(data)), rev }; },
  async save(slot, g, rev) {
    const data = await pack(JSON.stringify(g));
    try { localStorage.setItem(key(slot), JSON.stringify({ label: labelOf(g), rev: rev + 1, at: new Date().toISOString(), data })); }
    catch { throw new SaveError("Deze browser heeft geen ruimte om het spel te bewaren.", 0); }
    return rev + 1;
  },
  async remove(slot) { localStorage.removeItem(key(slot)); },
};
