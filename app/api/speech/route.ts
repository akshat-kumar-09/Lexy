import { assertSameOrigin, rateLimit, readJsonBody } from "@/lib/apiGuard";
import { getSql } from "@/lib/db";
import { currentUserId } from "@/lib/serverAuth";
import { mergeProgress, normalizeProgress } from "@/lib/speech/sync";
import { NextRequest, NextResponse } from "next/server";

/**
 * /api/speech: Play progress on the signed-in account.
 *
 * GET returns the account's copy. PUT merges the device's copy into it (lib/speech/sync.ts) and
 * returns the result, so two devices playing on the same day never undo each other.
 */

type Sql = NonNullable<ReturnType<typeof getSql>>;

/** Play progress is small: a few hundred games, a few months of days, some fresh rounds. */
const MAX_BODY_BYTES = 1_000_000;

const noStore = { "Cache-Control": "no-store" };

function fail(status: number, message: string) {
  return NextResponse.json({ error: { message } }, { status, headers: noStore });
}

let tableReady: Promise<void> | null = null;
function ensureTable(sql: Sql): Promise<void> {
  tableReady ??= (async () => {
    await sql`
      CREATE TABLE IF NOT EXISTS speech_progress (
        user_id TEXT PRIMARY KEY,
        payload JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
  })().catch((e: unknown) => {
    tableReady = null;
    throw e;
  });
  return tableReady;
}

async function load(sql: Sql, userId: string) {
  await ensureTable(sql);
  const rows = await sql`SELECT payload, updated_at FROM speech_progress WHERE user_id = ${userId}`;
  const row = rows[0] as { payload: unknown; updated_at: string } | undefined;
  return row ? { progress: normalizeProgress(row.payload), updatedAt: row.updated_at } : null;
}

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return fail(401, "Unauthorized");
  const sql = getSql();
  if (!sql) return fail(503, "Database not configured");
  try {
    const saved = await load(sql, userId);
    return NextResponse.json({ progress: saved?.progress ?? null, updated_at: saved?.updatedAt ?? null }, { headers: noStore });
  } catch (e) {
    console.error("speech_progress read failed", e);
    return fail(500, "Couldn't read Play progress");
  }
}

export async function PUT(req: NextRequest) {
  const originErr = assertSameOrigin(req);
  if (originErr) return originErr;

  const userId = await currentUserId();
  if (!userId) return fail(401, "Unauthorized");

  const rateErr = rateLimit(req, "speech", 40, 60_000);
  if (rateErr) return rateErr;

  const sql = getSql();
  if (!sql) return fail(503, "Database not configured");

  const parsed = await readJsonBody(req, MAX_BODY_BYTES);
  if ("error" in parsed) return parsed.error;
  if (!parsed.data.progress || typeof parsed.data.progress !== "object") return fail(400, "Expected { progress }");
  const incoming = normalizeProgress(parsed.data.progress);

  try {
    const saved = await load(sql, userId);
    const merged = saved ? mergeProgress(saved.progress, incoming) : incoming;
    await sql`
      INSERT INTO speech_progress (user_id, payload, updated_at)
      VALUES (${userId}, ${JSON.stringify(merged)}::jsonb, NOW())
      ON CONFLICT (user_id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
    `;
    return NextResponse.json({ progress: merged }, { headers: noStore });
  } catch (e) {
    console.error("speech_progress write failed", e);
    return fail(500, "Couldn't save Play progress");
  }
}
