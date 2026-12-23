import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { readSessionUser, type Contractor } from "@/lib/auth";
import { CALCULATOR_NAMES, FREE_LIMIT, type CalcResult } from "@/lib/calc";
import { sql, withTransaction } from "@/lib/db";
import { buildFormBody, submitGoogleForm, type FormLead } from "@/lib/google-form";
import { clientIp, json, readJson, sameOriginOk } from "@/lib/http";
import { hasProAccess } from "@/lib/pro";
import { canUseProFeatures } from "@/lib/pro-access";
import { loadProfile } from "@/lib/pro-store";
import { usageLabel } from "@/lib/usage";
import { parseJobSite, runCalculator } from "@/lib/validate";
import type { ContactInput } from "@/lib/validate";

export const dynamic = "force-dynamic";

type StoredRow = {
  request_id: string;
  use_number: number;
  results: CalcResult;
  calculator: string;
  job_address: string;
};

function contactFromAccount(user: Contractor, jobAddress: string, fulfillment: string): ContactInput {
  return {
    fullName: user.full_name,
    companyName: user.company_name || "",
    email: user.email,
    phone: user.phone,
    emailNorm: user.email_norm,
    phoneNorm: user.phone_norm,
    street: jobAddress,
    city: "",
    state: "",
    zip: "",
    jobAddress,
    fulfillment,
  };
}

function lockKey(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return hash;
}

function formLead(
  contact: ContactInput,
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

  const user = await readSessionUser(request);
  if (!user) return json({ error: "Sign in to calculate materials." }, 401);

  const job = parseJobSite(body);
  if (!job.jobAddress || !job.fulfillment) return json({ error: job.error }, 400);
  const contact = contactFromAccount(user, job.jobAddress, job.fulfillment);

  if (body.calculator === "wholeHouse" && !canUseProFeatures(user, request, body)) {
    return json({ error: "Whole House & Commercial Bid is included with Pro.", paywalled: true }, 402);
  }
  const inputs =
    body.inputs && typeof body.inputs === "object" && !Array.isArray(body.inputs)
      ? { ...(body.inputs as Record<string, unknown>) }
      : body.inputs;
  if (
    body.calculator === "poleBarn" &&
    inputs &&
    typeof inputs === "object" &&
    !canUseProFeatures(user, request, body)
  ) {
    (inputs as Record<string, unknown>).deductOpenings = false;
    (inputs as Record<string, unknown>).openings = [];
    (inputs as Record<string, unknown>).openingSqFt = 0;
  }
  const profile = await loadProfile(user.id, {
    companyName: user.company_name,
    phone: user.phone,
    email: user.email,
  });
  const calculated = runCalculator(body.calculator, inputs, profile);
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
    const existing = await sql<StoredRow & { user_id: string | null }>(
      "select request_id, use_number, results, calculator, job_address, user_id from calculations where request_id = $1",
      [requestId],
    );
    if (existing[0] && existing[0].user_id === user.id) {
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
    if (existing[0]) return json({ error: "Missing calculation id." }, 400);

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
      await query("select pg_advisory_xact_lock($1)", [lockKey(`u:${user.id}`)]);

      const replay = await query<StoredRow & { user_id: string | null }>(
        "select request_id, use_number, results, calculator, job_address, user_id from calculations where request_id = $1",
        [requestId],
      );
      if (replay[0] && replay[0].user_id === user.id) {
        replayed = replay[0];
        useNumber = replay[0].use_number;
        return;
      }

      const counted = await query<{ n: number }>(
        "select count(*)::int as n from calculations where user_id = $1",
        [user.id],
      );
      const used = counted[0]?.n ?? 0;
      if (!hasProAccess(user) && used >= FREE_LIMIT) {
        paywalled = true;
        return;
      }
      useNumber = used + 1;
      const lead = formLead(contact, calculated.calculator, calculated.result, useNumber);
      await query(
        `insert into calculations (
          id, request_id, user_id, email_norm, phone_norm, full_name, company_name, email, phone,
          job_address, fulfillment, calculator, use_number, inputs, results, google_status, form_payload
        ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb,$15::jsonb,$16,$17::jsonb)`,
        [
          id,
          requestId,
          user.id,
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
    remaining: hasProAccess(user) ? null : FREE_LIMIT - useNumber,
    label: hasProAccess(user) ? "Pro access active" : usageLabel(useNumber),
    result: calculated.result,
    jobAddress: contact.jobAddress,
    confirmation:
      "Your material list has been sent to The Spray Foam Supplier — expect a full material quote with shipping and tax within 1 hour!",
  });
}
