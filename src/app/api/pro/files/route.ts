import { randomUUID } from "node:crypto";
import { readSessionUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { clientIp, json, sameOriginOk } from "@/lib/http";
import { canUseProFeatures } from "@/lib/pro-access";
import { loadProfile, saveProfile } from "@/lib/pro-store";

export const dynamic = "force-dynamic";

const LIMITS = {
  logo: 1_500_000,
  photo: 2_500_000,
  plan: 8_000_000,
} as const;

function sniff(bytes: Uint8Array): { mime: string; ext: string } | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { mime: "image/png", ext: "png" };
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return { mime: "application/pdf", ext: "pdf" };
  }
  return null;
}

function cleanFilename(name: string, ext: string): string {
  const base = name.replace(/[\u0000-\u001F\u007F]/g, "").replace(/[^\w.\- ()]/g, "").trim().slice(0, 80);
  return base || `upload.${ext}`;
}

export async function POST(request: Request) {
  if (!sameOriginOk(request)) return json({ error: "Request blocked." }, 403);
  const user = await readSessionUser(request);
  if (!user) return json({ error: "Sign in to upload files." }, 401);
  if (!canUseProFeatures(user, request)) return json({ error: "File uploads are included with Pro.", paywalled: true }, 402);

  const lengthHeader = request.headers.get("content-length");
  if (lengthHeader && Number(lengthHeader) > 9_000_000) return json({ error: "That file is too large." }, 413);

  const ip = clientIp(request);
  const recent = await sql<{ n: number }>(
    "select count(*)::int as n from rate_events where bucket = $1 and created_at > now() - interval '1 hour'",
    [`upload:${ip}`],
  );
  if ((recent[0]?.n ?? 0) >= 40) return json({ error: "Too many uploads from this connection." }, 429);
  await sql("insert into rate_events (id, bucket) values ($1, $2)", [randomUUID(), `upload:${ip}`]);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "Could not read the upload." }, 400);
  }
  const kindRaw = String(form.get("kind") || "");
  const kind = kindRaw === "logo" || kindRaw === "photo" || kindRaw === "plan" ? kindRaw : null;
  const file = form.get("file");
  if (!kind || !(file instanceof File)) return json({ error: "Choose a file to upload." }, 400);
  if (file.size <= 0 || file.size > LIMITS[kind]) return json({ error: "That file is too large." }, 413);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const sniffed = sniff(bytes);
  if (!sniffed) return json({ error: "Upload a PNG, JPG, or PDF file." }, 400);
  if (kind !== "plan" && sniffed.mime === "application/pdf") {
    return json({ error: "Logo and job photos must be PNG or JPG." }, 400);
  }

  const count = await sql<{ n: number }>("select count(*)::int as n from contractor_files where user_id = $1", [user.id]);
  if ((count[0]?.n ?? 0) >= 60) return json({ error: "Upload limit reached. Remove older files and try again." }, 400);

  const id = randomUUID();
  await sql(
    "insert into contractor_files (id, user_id, kind, filename, mime, bytes) values ($1,$2,$3,$4,$5,$6)",
    [id, user.id, kind, cleanFilename(file.name, sniffed.ext), sniffed.mime, Buffer.from(bytes)],
  );

  if (kind === "logo") {
    const profile = await loadProfile(user.id, {
      companyName: user.company_name,
      phone: user.phone,
      email: user.email,
    });
    profile.logoId = id;
    await saveProfile(user.id, profile);
  }

  return json({
    ok: true,
    file: { id, kind, filename: cleanFilename(file.name, sniffed.ext), mime: sniffed.mime, url: `/api/pro/files/${id}` },
  });
}
