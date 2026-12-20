import { randomUUID } from "node:crypto";
import { createSessionCookie, publicContractor, verifyPassword, type Contractor } from "@/lib/auth";
import { sql } from "@/lib/db";
import { clientIp, json, readJson, sameOriginOk } from "@/lib/http";
import { cleanText, isEmail, normalizeEmail } from "@/lib/normalize";

export const dynamic = "force-dynamic";

type LoginRow = Contractor & { password_salt: string; password_hash: string };

export async function POST(request: Request) {
  if (!sameOriginOk(request)) return json({ error: "Request blocked." }, 403);
  const body = await readJson(request);
  if (!body) return json({ error: "Invalid request." }, 400);
  const email = cleanText(body.email, 120);
  const password = typeof body.password === "string" ? body.password : "";
  if (!isEmail(email) || password.length < 8) {
    return json({ error: "Enter your email and password." }, 400);
  }

  const ip = clientIp(request);
  const recent = await sql<{ n: number }>(
    "select count(*)::int as n from rate_events where bucket = $1 and created_at > now() - interval '1 hour'",
    [`login:${ip}`],
  );
  if ((recent[0]?.n ?? 0) >= 20) {
    return json({ error: "Too many sign-in attempts. Call (877) 362-6552." }, 429);
  }
  await sql("insert into rate_events (id, bucket) values ($1, $2)", [randomUUID(), `login:${ip}`]);

  const rows = await sql<LoginRow>(
    "select id, full_name, company_name, email, phone, email_norm, phone_norm, session_version, pro_plan, pro_status, pro_paid_through, password_salt, password_hash from contractors where email_norm = $1",
    [normalizeEmail(email)],
  );
  const user = rows[0];
  if (!user || !verifyPassword(password, user.password_salt, user.password_hash)) {
    return json({ error: "Email or password is incorrect." }, 401);
  }
  return json(
    { ok: true, user: publicContractor(user) },
    200,
    { "set-cookie": await createSessionCookie(user.id, user.session_version) },
  );
}
