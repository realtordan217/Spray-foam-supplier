import { sql } from "@/lib/db";
import { json, readJson } from "@/lib/http";
import { cleanText, isEmail, normalizeEmail } from "@/lib/normalize";
import { extendPaidThrough } from "@/lib/pro";

export const dynamic = "force-dynamic";

function authorized(request: Request): boolean {
  const secret = process.env.PRO_SYNC_SECRET?.trim() ?? "";
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const bearer = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  const direct = request.headers.get("x-pro-sync-secret")?.trim() ?? "";
  return bearer === secret || direct === secret;
}

export async function POST(request: Request) {
  if (!process.env.PRO_SYNC_SECRET?.trim()) {
    return json({ error: "Pro sync is not configured." }, 503);
  }
  if (!authorized(request)) return json({ error: "Unauthorized." }, 401);
  const body = await readJson(request);
  if (!body) return json({ error: "Invalid request." }, 400);

  const email = cleanText(body.email, 120);
  const userId = cleanText(body.userId, 80);
  const action = body.action === "pause" ? "pause" : body.action === "extend" ? "extend" : "";
  const plan = body.plan === "annual" ? "annual" : body.plan === "monthly" ? "monthly" : null;
  if (!action) return json({ error: "Choose extend or pause." }, 400);
  if (!userId && !isEmail(email)) return json({ error: "Provide a contractor email or user id." }, 400);
  if (action === "extend" && !plan) return json({ error: "Choose monthly or annual." }, 400);

  const rows = userId
    ? await sql<{ id: string; pro_paid_through: string | null }>(
        "select id, pro_paid_through from contractors where id = $1",
        [userId],
      )
    : await sql<{ id: string; pro_paid_through: string | null }>(
        "select id, pro_paid_through from contractors where email_norm = $1",
        [normalizeEmail(email)],
      );
  const user = rows[0];
  if (!user) return json({ error: "Contractor account not found." }, 404);

  if (action === "pause") {
    await sql("update contractors set pro_status = 'paused' where id = $1", [user.id]);
    return json({ ok: true, userId: user.id, proStatus: "paused" });
  }

  const paidThrough = extendPaidThrough(user.pro_paid_through, plan ?? "monthly");
  await sql(
    "update contractors set pro_plan = $1, pro_status = 'active', pro_paid_through = $2 where id = $3",
    [plan, paidThrough, user.id],
  );
  return json({ ok: true, userId: user.id, proPlan: plan, proStatus: "active", proPaidThrough: paidThrough });
}
