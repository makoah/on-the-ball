import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { hasDb, q } from "./db";

const scrypt = promisify(scryptCb) as (p: string, s: Buffer, n: number) => Promise<Buffer>;
const COOKIE = "aftrap_sessie";
const DAYS = 60;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export interface User { id: string; name: string; email: string | null }

export async function hashPassword(p: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await scrypt(p, salt, 64)).toString("hex")}`;
}
export async function checkPassword(p: string, stored: string) {
  const [s, h] = stored.split(":");
  const a = Buffer.from(h, "hex"), b = await scrypt(p, Buffer.from(s, "hex"), 64);
  return a.length === b.length && timingSafeEqual(a, b);
}
// Wordt vergeleken als de naam niet bestaat, zodat de reactietijd niets verraadt.
export const DUMMY = `${"00".repeat(16)}:${"00".repeat(64)}`;

export async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await q("delete from sessions where expires_at < now()");
  await q(`insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + interval '${DAYS} days')`, [sha(token), userId]);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && !process.env.INSECURE_COOKIES, path: "/", maxAge: DAYS * 86400 });
}
export async function endSession() {
  const jar = await cookies(), token = jar.get(COOKIE)?.value;
  if (token && hasDb) await q("delete from sessions where token_hash = $1", [sha(token)]);
  jar.delete(COOKIE);
}
export async function currentUser(): Promise<User | null> {
  if (!hasDb) return null;
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [u] = await q<User>("select u.id::text as id, u.name, u.email from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()", [sha(token)]);
  return u ?? null;
}

export const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Weigert verzoeken die vanaf een andere website komen. */
export function foreignOrigin(req: Request) {
  const o = req.headers.get("origin");
  if (!o) return req.headers.get("sec-fetch-site") === "cross-site";
  try { return new URL(o).host !== req.headers.get("host"); } catch { return true; }
}
/** Houdt het raden van wachtwoorden tegen: hooguit `max` pogingen per kwartier. */
export async function tooMany(key: string, max: number) {
  await q("delete from attempts where at < now() - interval '1 hour'");
  const [r] = await q<{ n: number }>("select count(*)::int as n from attempts where key = $1 and at > now() - interval '15 minutes'", [key]);
  if (r.n >= max) return true;
  await q("insert into attempts (key) values ($1)", [key]);
  return false;
}
export const ipOf = (req: Request) => req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "lokaal";

export const emailOf = (x: unknown): string | null => {
  const s = typeof x === "string" ? x.trim().toLowerCase() : "";
  return s.length <= 200 && /^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[a-z0-9-]{2,}$/.test(s) ? s : null;
};
export async function credentials(req: Request): Promise<{ name: string; password: string; code: string; email: string } | null> {
  const b = await req.json().catch(() => null);
  if (!b || typeof b.name !== "string" || typeof b.password !== "string") return null;
  return { name: b.name.trim().replace(/\s+/g, " "), password: b.password, code: typeof b.code === "string" ? b.code.trim() : "", email: typeof b.email === "string" ? b.email.trim() : "" };
}
