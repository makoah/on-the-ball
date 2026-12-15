import { currentUser, fail, foreignOrigin } from "@/lib/auth";
import { q } from "@/lib/db";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ slot: string }> };
const MAX = 2_000_000;
const slotOf = async (c: Ctx) => { const s = Number((await c.params).slot); return s === 1 || s === 2 || s === 3 ? s : null; };

export async function GET(_: Request, ctx: Ctx) {
  const u = await currentUser(), slot = await slotOf(ctx);
  if (!u) return fail(401, "Log eerst in.");
  if (!slot) return fail(404, "Dat spel bestaat niet.");
  const [r] = await q("select rev, label, data from saves where user_id = $1 and slot = $2", [u.id, slot]);
  return r ? Response.json(r) : fail(404, "Dat spel bestaat niet.");
}

/** Bewaart een spel. `rev` is het nummer dat de browser voor het laatst zag, 0 voor een nieuw spel. */
export async function PUT(req: Request, ctx: Ctx) {
  if (foreignOrigin(req)) return fail(403, "Dit verzoek komt van een andere website.");
  const u = await currentUser(), slot = await slotOf(ctx);
  if (!u) return fail(401, "Log eerst in.");
  if (!slot) return fail(404, "Dat spel bestaat niet.");
  const raw = await req.text();
  if (raw.length > MAX) return fail(413, "Dit spel is te groot om te bewaren.");
  let b: { rev?: unknown; label?: unknown; data?: unknown };
  try { b = JSON.parse(raw); } catch { return fail(400, "Onleesbaar spel."); }
  if (!Number.isInteger(b.rev) || typeof b.label !== "string" || b.label.length > 400 || typeof b.data !== "string" || !/^[A-Za-z0-9+/=]+$/.test(b.data)) return fail(400, "Onleesbaar spel.");
  const rows = b.rev === 0
    ? await q<{ rev: number }>("insert into saves (user_id, slot, rev, label, data) values ($1, $2, 1, $3, $4) on conflict do nothing returning rev", [u.id, slot, b.label, b.data])
    : await q<{ rev: number }>("update saves set rev = rev + 1, label = $3, data = $4, updated_at = now() where user_id = $1 and slot = $2 and rev = $5 returning rev", [u.id, slot, b.label, b.data, b.rev]);
  return rows[0] ? Response.json(rows[0]) : fail(409, "Dit spel is intussen op een ander apparaat verder gespeeld.");
}

export async function DELETE(req: Request, ctx: Ctx) {
  if (foreignOrigin(req)) return fail(403, "Dit verzoek komt van een andere website.");
  const u = await currentUser(), slot = await slotOf(ctx);
  if (!u) return fail(401, "Log eerst in.");
  if (!slot) return fail(404, "Dat spel bestaat niet.");
  await q("delete from saves where user_id = $1 and slot = $2", [u.id, slot]);
  return Response.json({ ok: true });
}
