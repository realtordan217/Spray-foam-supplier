import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { sql } from "./db";

export const SESSION_COOKIE = "sfs_session";
const SESSION_DAYS = 30;

export type Contractor = {
  id: string;
  full_name: string;
  company_name: string | null;
  email: string;
  phone: string;
  email_norm: string;
  phone_norm: string;
};

export function hashPassword(password: string, salt = randomBytes(16).toString("hex")): { salt: string; hash: string } {
  const hash = scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, "hex");
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

async function sessionSecret(): Promise<string> {
  const existing = await sql<{ value: string }>("select value from app_secrets where name = $1", ["session_hmac"]);
  if (existing[0]?.value) return existing[0].value;
  const value = randomBytes(32).toString("hex");
  await sql("insert into app_secrets (name, value) values ($1, $2) on conflict (name) do nothing", ["session_hmac", value]);
  const stored = await sql<{ value: string }>("select value from app_secrets where name = $1", ["session_hmac"]);
  return stored[0]?.value || value;
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

export async function createSessionCookie(userId: string): Promise<string> {
  const exp = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  const payload = `${userId}.${exp}`;
  const token = `${payload}.${sign(payload, await sessionSecret())}`;
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 24 * 60 * 60}${secure}`;
}

export function clearSessionCookie(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

function readCookie(request: Request, name: string): string {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return "";
}

export async function readSessionUser(request: Request): Promise<Contractor | null> {
  const token = readCookie(request, SESSION_COOKIE);
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [userId, expRaw, signature] = parts;
  const exp = Number(expRaw);
  if (!userId || !Number.isFinite(exp) || exp < Date.now()) return null;
  const payload = `${userId}.${expRaw}`;
  const expected = sign(payload, await sessionSecret());
  const actualBuf = Buffer.from(signature, "hex");
  const expectedBuf = Buffer.from(expected, "hex");
  if (actualBuf.length !== expectedBuf.length || !timingSafeEqual(actualBuf, expectedBuf)) return null;
  const rows = await sql<Contractor>(
    "select id, full_name, company_name, email, phone, email_norm, phone_norm from contractors where id = $1",
    [userId],
  );
  return rows[0] ?? null;
}

export function publicContractor(user: Contractor) {
  return {
    id: user.id,
    fullName: user.full_name,
    companyName: user.company_name || "",
    email: user.email,
    phone: user.phone,
  };
}
