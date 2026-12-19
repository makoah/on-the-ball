import { currentUser } from "@/lib/auth";
import { hasDb } from "@/lib/db";
import { hasMail } from "@/lib/mail";

export const dynamic = "force-dynamic";

export async function GET() {
  const codeNeeded = !!process.env.INVITE_CODE;
  try { const u = await currentUser(); return Response.json({ accounts: hasDb, codeNeeded, mail: hasMail, user: u?.name ?? null, email: u?.email ?? null }); }
  catch (e) { console.error(e); return Response.json({ accounts: false, codeNeeded, user: null, down: true }); }
}
