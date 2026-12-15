import { currentUser } from "@/lib/auth";
import { hasDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const codeNeeded = !!process.env.INVITE_CODE;
  try { return Response.json({ accounts: hasDb, codeNeeded, user: (await currentUser())?.name ?? null }); }
  catch (e) { console.error(e); return Response.json({ accounts: false, codeNeeded, user: null, down: true }); }
}
