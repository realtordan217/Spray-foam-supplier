import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { CALCULATOR_NAMES, FREE_LIMIT, type CalcResult } from "@/lib/calc";
import { sql, withTransaction } from "@/lib/db";
import { buildFormBody, submitGoogleForm, type FormLead } from "@/lib/google-form";
import { clientIp, json, readJson, sameOriginOk } from "@/lib/http";
import { usageLabel } from "@/lib/usage";
import { parseContact, runCalculator } from "@/lib/validate";

export const dynamic = "force-dynamic";

type StoredRow = {
  request_id: string;
  use_number: number;
  results: CalcResult;
  calculator: string;
  job_address: string;
};

function lockKey(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return hash;
}

function formLead(
  contact: NonNullable<ReturnType<typeof parseContact>["contact"]>,
  calculator: keyof typeof CALCULATOR_NAMES,
  result: CalcResult,
  useNumber: number,
): FormLead {
  const secondaryMaterial = "secondaryMaterial" in result ? result.secondaryMaterial : null;
  const secondaryQuantity = "secondaryQuantity" in result ? result.secondaryQuantity : null;
  const extraMaterials = "extraMaterials" in result ? result.extraMaterials : [];
  const notes = `[Calculator App — Free Use ${useNumber}/${FREE_LIMIT}] Calculator: ${CALCULATOR_NAMES[calculator]} | Job Site Address: ${contact.jobAddress} | Dimensions/Specs: ${result.specs} | Calculated Materials: ${result.breakdown}`;
  return {
    fullName: contact.fullName,
    companyName: contact.companyName,
    email: contact.email,
    phone: contact.phone,
    fulfillment: contact.fulfillment,
    jobAddress: contact.jobAddress,
    primaryMaterial: result.primaryMaterial,
    primaryQuantity: result.primaryQuantity,
    secondaryMaterial,
    secondaryQuantity,
    extraMaterials,
    notes,
  };
}

async function finishGoogle(id: string, lead: FormLead) {
  const submitted = await submitGoogleForm(lead);
  await sql("update calculations set google_status = $1, google_detail = $2 where id = $3", [
    submitted.ok ? (submitted.detail === "mocked" ? "mocked" : "sent") : "failed",
    submitted.detail,
    id,
  ]);
}

export async function POST(request: Request) {
  if (!sameOriginOk(request)) return json({ error: "Request blocked." }, 403);
  const body = await readJson(request);
  if (!body) return json({ error: "Invalid request." }, 400);
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return json({ error: "Unable to calculate." }, 400);
  }

  const requestId = typeof body.requestId === "string" ? body.requestId : "";
  if (!/^[0-9a-f-]{36}$/i.test(requestId)) return json({ error: "Missing calculation id." }, 400);

  const contactParsed = parseContact(body);
  if (!contactParsed.contact) return json({ error: contactParsed.error }, 400);
  const contact = contactParsed.contact;

  const calculated = runCalculator(body.calculator, body.inputs);
  if ("error" in calculated) return json({ error: calculated.error }, 400);

  const confirmation =
    "Your material list has been sent to The Spray Foam Supplier — expect a full material quote with shipping and tax within 1 hour!";
  const fallback = {
    ok: true,
    saved: false,
    useNumber: 1,
    remaining: FREE_LIMIT - 1,
    label: usageLabel(1),
    result: calculated.result,
    jobAddress: contact.jobAddress,
    warning:
      "Materials are shown below. The quote could not be saved just now — call (877) 362-6552 if you need The Spray Foam Supplier to follow up.",
    confirmation: "Materials Needed for the Job",
  };

  const id = randomUUID();
  let useNumber = 0;
  let paywalled = false;
  let replayed: StoredRow | null = null;

  try {
    const existing = await sql<StoredRow>(
      "select request_id, use_number, results, calculator, job_address from calculations where request_id = $1",
      [requestId],
    );
    if (existing[0]) {
      return json({
        ok: true,
        replay: true,
        useNumber: existing[0].use_number,
        label: usageLabel(existing[0].use_number),
        result: existing[0].results,
        jobAddress: existing[0].job_address,
        confirmation,
      });
    }

    const ip = clientIp(request);
    const recent = await sql<{ n: number }>(
      "select count(*)::int as n from rate_events where bucket = $1 and created_at > now() - interval '1 hour'",
      [`calc:${ip}`],
    );
    if ((recent[0]?.n ?? 0) >= 20) {
      return json({ error: "Too many calculations from this connection. Call (877) 362-6552." }, 429);
    }
    await sql("insert into rate_events (id, bucket) values ($1, $2)", [randomUUID(), `calc:${ip}`]);

    await withTransaction(async (query) => {
      const keys = [lockKey(`e:${contact.emailNorm}`), lockKey(`p:${contact.phoneNorm}`)].sort((a, b) => a - b);
      await query("select pg_advisory_xact_lock($1)", [keys[0]]);
      if (keys[1] !== keys[0]) await query("select pg_advisory_xact_lock($1)", [keys[1]]);

      const replay = await query<StoredRow>(
        "select request_id, use_number, results, calculator, job_address from calculations where request_id = $1",
        [requestId],
      );
      if (replay[0]) {
        replayed = replay[0];
        useNumber = replay[0].use_number;
        return;
      }

      const counted = await query<{ n: number }>(
        "select count(*)::int as n from calculations where email_norm = $1 or phone_norm = $2",
        [contact.emailNorm, contact.phoneNorm],
      );
      const used = counted[0]?.n ?? 0;
      if (used >= FREE_LIMIT) {
        paywalled = true;
        return;
      }
      useNumber = used + 1;
      const lead = formLead(contact, calculated.calculator, calculated.result, useNumber);
      await query(
        `insert into calculations (
          id, request_id, email_norm, phone_norm, full_name, company_name, email, phone,
          job_address, fulfillment, calculator, use_number, inputs, results, google_status, form_payload
        ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14::jsonb,$15,$16::jsonb)`,
        [
          id,
          requestId,
          contact.emailNorm,
          contact.phoneNorm,
          contact.fullName,
          contact.companyName || null,
          contact.email,
          contact.phone,
          contact.jobAddress,
          contact.fulfillment,
          calculated.calculator,
          useNumber,
          JSON.stringify(calculated.inputs),
          JSON.stringify(calculated.result),
          "pending",
          JSON.stringify(Object.fromEntries(buildFormBody(lead))),
        ],
      );
    });
  } catch (error) {
    console.error("calculate failed", error instanceof Error ? error.message : "unknown");
    return json(fallback);
  }

  const replayRow = replayed as StoredRow | null;
  if (replayRow) {
    return json({
      ok: true,
      replay: true,
      useNumber: replayRow.use_number,
      label: usageLabel(replayRow.use_number),
      result: replayRow.results,
      jobAddress: replayRow.job_address,
      confirmation:
        "Your material list has been sent to The Spray Foam Supplier — expect a full material quote with shipping and tax within 1 hour!",
    });
  }

  if (paywalled) {
    return json(
      {
        ok: false,
        paywalled: true,
        used: FREE_LIMIT,
        label: "Free calculations used",
      },
      402,
    );
  }

  const lead = formLead(contact, calculated.calculator, calculated.result, useNumber);
  after(() => finishGoogle(id, lead));

  return json({
    ok: true,
    useNumber,
    remaining: FREE_LIMIT - useNumber,
    label: usageLabel(useNumber),
    result: calculated.result,
    jobAddress: contact.jobAddress,
    confirmation:
      "Your material list has been sent to The Spray Foam Supplier — expect a full material quote with shipping and tax within 1 hour!",
  });
}
