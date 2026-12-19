import { FULFILLMENT } from "./calc";

export const GOOGLE_FORM_ACTION =
  "https://docs.google.com/forms/d/e/1FAIpQLSe_lnddgkXLpT3l9eB_70uMhpxO1LPvwe_yIGKu0G7geuCryQ/formResponse";

export type FormLead = {
  fullName: string;
  companyName: string;
  email: string;
  phone: string;
  fulfillment: string;
  jobAddress: string;
  primaryMaterial: string;
  primaryQuantity: string;
  secondaryMaterial: string | null;
  secondaryQuantity: string | null;
  extraMaterials: { name: string; quantity: string }[];
  notes: string;
};

export function googleFormLive(): boolean {
  if (process.env.GOOGLE_FORM_LIVE === "0") return false;
  if (process.env.GOOGLE_FORM_LIVE === "1") return true;
  if (process.env.NODE_ENV === "test") return false;
  return true;
}

export function buildFormBody(lead: FormLead): URLSearchParams {
  const body = new URLSearchParams();
  body.set("fvv", "1");
  body.set("pageHistory", "0");
  body.set("entry.1184543220", lead.fullName);
  body.set("entry.192119223", lead.companyName);
  body.set("entry.592440164", lead.email);
  body.set("entry.762688716", lead.phone);
  body.set("entry.556536520", lead.primaryMaterial);
  body.set("entry.1741025214", lead.primaryQuantity);
  if (lead.secondaryMaterial) body.set("entry.519278151", lead.secondaryMaterial);
  if (lead.secondaryQuantity) body.set("entry.1069029486", lead.secondaryQuantity);
  const extras = [...lead.extraMaterials];
  if (extras[0]) {
    body.set("entry.936725625", extras[0].name);
    body.set("entry.2035752717", extras[0].quantity);
  }
  if (extras[1]) {
    body.set("entry.667998936", extras[1].name);
    body.set("entry.1939995487", extras[1].quantity);
  }
  if (extras.length > 2 || lead.extraMaterials.some((item) => item.name.includes("Polyurea"))) {
    body.set(
      "entry.1158259002",
      lead.extraMaterials.map((item) => `${item.name}: ${item.quantity}`).join("; "),
    );
  }
  if (!lead.secondaryMaterial && lead.notes.includes("GreenTuff Polyurea")) {
    body.set("entry.1158259002", lead.notes);
  }
  const fulfillment =
    lead.fulfillment === FULFILLMENT.pickup ? FULFILLMENT.pickup : FULFILLMENT.delivery;
  body.set("entry.1853193105", fulfillment);
  body.set("entry.902374729", lead.jobAddress);
  body.set("entry.1475385050", lead.notes);
  return body;
}

export async function submitGoogleForm(lead: FormLead): Promise<{ ok: boolean; detail: string }> {
  if (!googleFormLive()) {
    return { ok: true, detail: "mocked" };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(GOOGLE_FORM_ACTION, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: buildFormBody(lead),
      redirect: "manual",
      signal: controller.signal,
    });
    const ok = response.status === 200 || response.status === 302 || response.status === 303;
    return { ok, detail: `status ${response.status}` };
  } catch (error) {
    const message = error instanceof Error ? error.message : "submit failed";
    return { ok: false, detail: message.slice(0, 180) };
  } finally {
    clearTimeout(timer);
  }
}
