import { checkPassword, credentials, DUMMY, endSession, fail, foreignOrigin, hashPassword, ipOf, startSession, tooMany } from "@/lib/auth";
import { hasDb, q } from "@/lib/db";

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (foreignOrigin(req)) return fail(403, "Dit verzoek komt van een andere website.");
  if (!hasDb) return fail(503, "Er is nog geen database gekoppeld. Speel voorlopig als gast.");

  if (action === "logout") { await endSession(); return Response.json({ ok: true }); }
  if (action !== "login" && action !== "register") return fail(404, "Onbekend.");

  const c = await credentials(req);
  if (!c) return fail(400, "Vul een naam en een wachtwoord in.");
  if (await tooMany(`ip:${ipOf(req)}`, 30) || await tooMany(`naam:${c.name.toLowerCase().slice(0, 40)}`, 10)) return fail(429, "Te veel pogingen. Wacht een kwartier en probeer het dan opnieuw.");

  if (action === "register") {
    if (process.env.INVITE_CODE && c.code !== process.env.INVITE_CODE) return fail(403, "Die uitnodigingscode klopt niet.");
    if (!/^[\p{L}\p{N} ._-]{2,24}$/u.test(c.name)) return fail(400, "Kies een naam van 2 tot 24 letters of cijfers.");
    if (c.password.length < 8 || c.password.length > 200) return fail(400, "Kies een wachtwoord van minstens 8 tekens.");
    const [u] = await q<{ id: string }>("insert into users (name, name_key, pass) values ($1, $2, $3) on conflict (name_key) do nothing returning id::text as id", [c.name, c.name.toLowerCase(), await hashPassword(c.password)]);
    if (!u) return fail(409, "Die naam is al bezet.");
    await startSession(u.id);
    return Response.json({ user: c.name });
  }
  const [u] = await q<{ id: string; name: string; pass: string }>("select id::text as id, name, pass from users where name_key = $1", [c.name.toLowerCase()]);
  const ok = await checkPassword(c.password.slice(0, 200), u?.pass ?? DUMMY);
  if (!u || !ok) return fail(401, "Naam of wachtwoord klopt niet.");
  await startSession(u.id);
  return Response.json({ user: u.name });
}
