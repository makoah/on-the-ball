import { currentUser, fail } from "@/lib/auth";
import { q } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const u = await currentUser();
  if (!u) return fail(401, "Log eerst in.");
  const rows = await q("select slot, rev, label, updated_at as at from saves where user_id = $1 order by slot", [u.id]);
  return Response.json({ saves: rows });
}
