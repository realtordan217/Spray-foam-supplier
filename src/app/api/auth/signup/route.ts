import { randomUUID } from "node:crypto";
import { createSessionCookie, hashPassword, publicContractor, type Contractor } from "@/lib/auth";
import { sql } from "@/lib/db";
import { clientIp, json, readJson, sameOriginOk } from "@/lib/http";
import { cleanText, isEmail, normalizeEmail, normalizePhone } from "@/lib/normalize";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sameOriginOk(request)) return json({ error: "Request blocked." }, 403);
  const body = await readJson(request);
  if (!body) return json({ error: "Invalid request." }, 400);

  const fullName = cleanText(body.fullName, 80);
  const companyName = cleanText(body.companyName, 80);
  const email = cleanText(body.email, 120);
  const phone = cleanText(body.phone, 30);
  const password = typeof body.password === "string" ? body.password : "";
  const phoneNorm = normalizePhone(phone);
  if (fullName.length < 2) return json({ error: "Enter your full name." }, 400);
  if (!isEmail(email)) return json({ error: "Enter a valid email address." }, 400);
  if (!phoneNorm) return json({ error: "Enter a 10-digit phone number." }, 400);
  if (password.length < 8) return json({ error: "Use a password with at least 8 characters." }, 400);

  const ip = clientIp(request);
  const recent = await sql<{ n: number }>(
    "select count(*)::int as n from rate_events where bucket = $1 and created_at > now() - interval '1 hour'",
    [`signup:${ip}`],
  );
  if ((recent[0]?.n ?? 0) >= 10) {
    return json({ error: "Too many account attempts. Call (877) 362-6552." }, 429);
  }
  await sql("insert into rate_events (id, bucket) values ($1, $2)", [randomUUID(), `signup:${ip}`]);

  const emailNorm = normalizeEmail(email);
  const existing = await sql<{ id: string }>("select id from contractors where email_norm = $1", [emailNorm]);
  if (existing[0]) return json({ error: "An account with that email already exists. Sign in instead." }, 409);

  const { salt, hash } = hashPassword(password);
  const id = randomUUID();
  await sql(
    `insert into contractors (id, full_name, company_name, email, email_norm, phone, phone_norm, password_salt, password_hash)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [id, fullName, companyName || null, email, emailNorm, phone, phoneNorm, salt, hash],
  );
  const user: Contractor = {
    id,
    full_name: fullName,
    company_name: companyName || null,
    email,
    phone,
    email_norm: emailNorm,
    phone_norm: phoneNorm,
    session_version: 1,
    pro_plan: "free",
    pro_status: "free",
    pro_paid_through: null,
  };
  return json(
    { ok: true, user: publicContractor(user) },
    200,
    { "set-cookie": await createSessionCookie(id, 1) },
  );
}
