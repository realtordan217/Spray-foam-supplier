import { randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import { clientIp, json, readJson, sameOriginOk } from "@/lib/http";
import { cleanText, isEmail, normalizeEmail, normalizePhone } from "@/lib/normalize";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sameOriginOk(request)) return json({ error: "Request blocked." }, 403);
  const body = await readJson(request);
  if (!body) return json({ error: "Invalid request." }, 400);
  if (cleanText(body.website, 80)) return json({ ok: true });

  const fullName = cleanText(body.fullName, 80);
  const companyName = cleanText(body.companyName, 80);
  const email = cleanText(body.email, 120);
  const phone = cleanText(body.phone, 30);
  const note = cleanText(body.note, 400);
  const phoneNorm = normalizePhone(phone);
  if (fullName.length < 2 || !isEmail(email) || !phoneNorm) {
    return json({ error: "Enter your name, email, and phone so The Spray Foam Supplier can set up Pro access." }, 400);
  }

  const recent = await sql<{ n: number }>(
    "select count(*)::int as n from pro_requests where email_norm = $1 and created_at > now() - interval '1 day'",
    [normalizeEmail(email)],
  );
  if ((recent[0]?.n ?? 0) >= 3) {
    return json({ ok: true, message: "Your Pro request is already with The Spray Foam Supplier." });
  }

  await sql(
    `insert into pro_requests (id, full_name, company_name, email, phone, email_norm, phone_norm, note)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      randomUUID(),
      fullName,
      companyName || null,
      email,
      phone,
      normalizeEmail(email),
      phoneNorm,
      note || `Pro request from ${clientIp(request)}`,
    ],
  );

  return json({
    ok: true,
    message: "Pro request saved. The Spray Foam Supplier will follow up. Call (877) 362-6552 for priority help.",
  });
}
