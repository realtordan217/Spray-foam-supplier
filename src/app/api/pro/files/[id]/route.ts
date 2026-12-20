import { readSessionUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { json } from "@/lib/http";
import { asBytes } from "@/lib/pro-store";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await readSessionUser(request);
  if (!user) return json({ error: "Sign in to view this file." }, 401);
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "File not found." }, 404);
  const rows = await sql<{ mime: string; filename: string; bytes: unknown; user_id: string }>(
    "select mime, filename, bytes, user_id from contractor_files where id = $1",
    [id],
  );
  const file = rows[0];
  if (!file || file.user_id !== user.id) return json({ error: "File not found." }, 404);
  const bytes = asBytes(file.bytes);
  return new Response(Buffer.from(bytes), {
    headers: {
      "content-type": file.mime,
      "content-disposition": `inline; filename="${file.filename.replace(/"/g, "")}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
