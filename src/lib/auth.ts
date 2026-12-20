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
  session_version: number;
  pro_plan: string;
  pro_status: string;
  pro_paid_through: string | null;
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

export async function createSessionCookie(userId: string, sessionVersion: number): Promise<string> {
  const exp = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  const payload = `${userId}.${sessionVersion}.${exp}`;
  const token = `${payload}.${sign(payload, await sessionSecret())}`;
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 24 * 60 * 60}${secure}`;
}

export async function revokeSessions(userId: string): Promise<void> {
  await sql("update contractors set session_version = session_version + 1 where id = $1", [userId]);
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
  if (parts.length !== 4) return null;
  const [userId, versionRaw, expRaw, signature] = parts;
  const exp = Number(expRaw);
  const version = Number(versionRaw);
  if (!userId || !Number.isInteger(version) || !Number.isFinite(exp) || exp < Date.now()) return null;
  const payload = `${userId}.${versionRaw}.${expRaw}`;
  const expected = sign(payload, await sessionSecret());
  const actualBuf = Buffer.from(signature, "hex");
  const expectedBuf = Buffer.from(expected, "hex");
  if (actualBuf.length !== expectedBuf.length || !timingSafeEqual(actualBuf, expectedBuf)) return null;
  const rows = await sql<Contractor>(
    "select id, full_name, company_name, email, phone, email_norm, phone_norm, session_version, pro_plan, pro_status, pro_paid_through from contractors where id = $1",
    [userId],
  );
  const user = rows[0];
  if (!user || user.session_version !== version) return null;
  return user;
}

export function publicContractor(user: Contractor) {
  return {
    id: user.id,
    fullName: user.full_name,
    companyName: user.company_name || "",
    email: user.email,
    phone: user.phone,
    proPlan: user.pro_plan || "free",
    proStatus: user.pro_status || "free",
    proPaidThrough: user.pro_paid_through,
  };
}
