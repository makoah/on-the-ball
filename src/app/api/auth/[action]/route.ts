import { createHash, randomBytes } from "node:crypto";
import { after } from "next/server";
import { checkPassword, credentials, currentUser, DUMMY, emailOf, endSession, fail, foreignOrigin, hashPassword, ipOf, startSession, tooMany } from "@/lib/auth";
import { hasDb, q } from "@/lib/db";
import { hasMail, sendMail } from "@/lib/mail";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const SLOW = "Te veel pogingen. Wacht een kwartier en probeer het dan opnieuw.";
const passOk = (p: unknown): p is string => typeof p === "string" && p.length >= 8 && p.length <= 200;
const WEAK = "Kies een wachtwoord van minstens 8 tekens.", NOMAIL = "Dat lijkt geen e-mailadres.";

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (foreignOrigin(req)) return fail(403, "Dit verzoek komt van een andere website.");
  if (!hasDb) return fail(503, "Er is nog geen database gekoppeld. Speel voorlopig als gast.");

  if (action === "logout") { await endSession(); return Response.json({ ok: true }); }
  if (action === "forgot") return forgot(req);
  if (action === "reset") return reset(req);
  if (action === "email") return setEmail(req);
  if (action !== "login" && action !== "register") return fail(404, "Onbekend.");

  const c = await credentials(req);
  if (!c) return fail(400, "Vul een naam en een wachtwoord in.");
  if (await tooMany(`ip:${ipOf(req)}`, 30) || await tooMany(`naam:${c.name.toLowerCase().slice(0, 40)}`, 10)) return fail(429, SLOW);

  if (action === "register") {
    if (process.env.INVITE_CODE && c.code !== process.env.INVITE_CODE) return fail(403, "Die uitnodigingscode klopt niet.");
    if (!/^[\p{L}\p{N} ._-]{2,24}$/u.test(c.name)) return fail(400, "Kies een naam van 2 tot 24 letters of cijfers.");
    if (!passOk(c.password)) return fail(400, WEAK);
    const email = emailOf(c.email);
    if (c.email && !email) return fail(400, NOMAIL);
    const [u] = await q<{ id: string }>("insert into users (name, name_key, pass, email) values ($1, $2, $3, $4) on conflict (name_key) do nothing returning id::text as id", [c.name, c.name.toLowerCase(), await hashPassword(c.password), email]);
    if (!u) return fail(409, "Die naam is al bezet.");
    await startSession(u.id);
    return Response.json({ user: c.name, email });
  }
  const [u] = await q<{ id: string; name: string; pass: string; email: string | null }>("select id::text as id, name, pass, email from users where name_key = $1", [c.name.toLowerCase()]);
  const ok = await checkPassword(c.password.slice(0, 200), u?.pass ?? DUMMY);
  if (!u || !ok) return fail(401, "Naam of wachtwoord klopt niet.");
  await startSession(u.id);
  return Response.json({ user: u.name, email: u.email });
}

/** Het eigen adres van deze site. Nooit uit het verzoek alleen, want dat kan iemand vervalsen. */
function site(req: Request) {
  const own = process.env.APP_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  return own ?? new URL(req.url).origin;
}

/** Het antwoord is altijd hetzelfde, zodat niemand kan uitvinden welke adressen een account hebben. */
async function forgot(req: Request) {
  if (!hasMail) return fail(503, "Het versturen van e-mail is nog niet ingesteld.");
  const email = emailOf((await req.json().catch(() => null))?.email);
  if (!email) return fail(400, NOMAIL);
  if (await tooMany(`herstel-ip:${ipOf(req)}`, 8)) return fail(429, SLOW);
  const base = site(req);
  after(async () => {
    try {
      if (await tooMany(`herstel:${email}`, 3)) return;
      const users = await q<{ id: string; name: string }>("select id::text as id, name from users where email = $1 order by id limit 5", [email]);
      if (!users.length) return;
      await q("delete from resets where expires_at < now()");
      const lines: string[] = [];
      for (const u of users) {
        const token = randomBytes(32).toString("base64url");
        await q("insert into resets (token_hash, user_id, expires_at) values ($1, $2, now() + interval '1 hour')", [sha(token), u.id]);
        // Achter een hekje komt de code niet in logboeken terecht.
        lines.push(`Voor ${u.name}:\n${base}/#herstel=${token}`);
      }
      await sendMail(email, "Nieuw wachtwoord voor Aftrap '94", `Hallo trainer,\n\nMet deze link kies je een nieuw wachtwoord. Hij werkt één uur, en één keer.\n\n${lines.join("\n\n")}\n\nHeb je hier niet om gevraagd? Dan hoef je niets te doen. Je oude wachtwoord blijft gewoon werken.\n\nAftrap '94`);
    } catch (e) { console.error("Herstelmail mislukt:", (e as Error).message); }
  });
  return Response.json({ ok: true });
}

async function reset(req: Request) {
  const b = await req.json().catch(() => null);
  if (typeof b?.token !== "string" || !passOk(b.password)) return fail(400, WEAK);
  if (await tooMany(`ip:${ipOf(req)}`, 30)) return fail(429, SLOW);
  const pass = await hashPassword(b.password);
  // In één opdracht, zodat een link nooit twee keer werkt.
  const [u] = await q<{ id: string; name: string; email: string | null }>(
    "with r as (delete from resets where token_hash = $1 and expires_at > now() returning user_id) update users set pass = $2 from r where users.id = r.user_id returning users.id::text as id, users.name, users.email", [sha(b.token), pass]);
  if (!u) return fail(410, "Deze link is verlopen of al gebruikt. Vraag een nieuwe aan.");
  await q("delete from resets where user_id = $1", [u.id]);
  await q("delete from sessions where user_id = $1", [u.id]);
  await startSession(u.id);
  return Response.json({ user: u.name, email: u.email });
}

/** Wie het adres verandert, kan het account overnemen. Daarom is het wachtwoord nodig. */
async function setEmail(req: Request) {
  const me = await currentUser();
  if (!me) return fail(401, "Log eerst in.");
  const b = await req.json().catch(() => null);
  const email = emailOf(b?.email);
  if (!email) return fail(400, NOMAIL);
  if (await tooMany(`naam:${me.name.toLowerCase()}`, 10)) return fail(429, SLOW);
  const [u] = await q<{ pass: string }>("select pass from users where id = $1", [me.id]);
  if (!u || !(await checkPassword(String(b?.password ?? "").slice(0, 200), u.pass))) return fail(403, "Je wachtwoord klopt niet.");
  await q("update users set email = $2 where id = $1", [me.id, email]);
  await q("delete from resets where user_id = $1", [me.id]);
  return Response.json({ email });
}
