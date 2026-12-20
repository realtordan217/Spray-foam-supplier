import { randomUUID } from "node:crypto";
import { readSessionUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { clientIp, json, readJson, sameOriginOk } from "@/lib/http";
import { cleanText } from "@/lib/normalize";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sameOriginOk(request)) return json({ error: "Request blocked." }, 403);
  const user = await readSessionUser(request);
  if (!user) return json({ error: "Sign in to request Pro access." }, 401);
  const body = await readJson(request);
  if (!body) return json({ error: "Invalid request." }, 400);
  if (cleanText(body.website, 80)) return json({ ok: true });

  const note = cleanText(body.note, 400);
  const plan = body.plan === "monthly" ? "monthly" : "annual";
  const ip = clientIp(request);
  const recentIp = await sql<{ n: number }>(
    "select count(*)::int as n from rate_events where bucket = $1 and created_at > now() - interval '1 hour'",
    [`pro:${ip}`],
  );
  if ((recentIp[0]?.n ?? 0) >= 5) {
    return json({ error: "Too many Pro requests from this connection. Call (877) 362-6552." }, 429);
  }
  await sql("insert into rate_events (id, bucket) values ($1, $2)", [randomUUID(), `pro:${ip}`]);

  const recent = await sql<{ n: number }>(
    "select count(*)::int as n from pro_requests where user_id = $1 and created_at > now() - interval '1 day'",
    [user.id],
  );
  if ((recent[0]?.n ?? 0) >= 3) {
    return json({
      ok: true,
      plan,
      message: "Your Pro request is already with The Spray Foam Supplier.",
    });
  }

  await sql(
    `insert into pro_requests (id, full_name, company_name, email, phone, email_norm, phone_norm, note, user_id, plan)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [
      randomUUID(),
      user.full_name,
      user.company_name,
      user.email,
      user.phone,
      user.email_norm,
      user.phone_norm,
      note || `Pro ${plan} request from ${ip}`,
      user.id,
      plan,
    ],
  );

  return json({
    ok: true,
    plan,
    message: "Pro request saved. The Spray Foam Supplier will follow up. Call (877) 362-6552 for priority help.",
  });
}
