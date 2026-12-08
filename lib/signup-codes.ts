import "server-only";

import { createHash, randomInt } from "node:crypto";

import { ApiError } from "./errors";
import { getSupabaseAdmin } from "./supabase";

// Sign-up codes are single-use and valid for 30 seconds. They are stored as
// SHA-256 hashes (see database/admin_signup_codes.sql). The code space is large
// enough and /api/auth/signup is rate limited, so brute force inside the
// 30-second window is impractical.

export const SIGNUP_CODE_TTL_SECONDS = 30;

const TABLE = "admin_signup_codes";

function hashCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

function isMissingTable(code: string | undefined): boolean {
  return code === "42P01" || code === "PGRST205";
}

const MISSING_TABLE_MESSAGE =
  "The admin_signup_codes table is missing. Run database/admin_signup_codes.sql in Supabase.";

/** Create a fresh random code for a logged-in admin to hand to a receptionist. */
export async function createSignupCode(
  createdBy: string
): Promise<{ code: string; expiresAt: string; ttlSeconds: number }> {
  const db = getSupabaseAdmin();
  const now = Date.now();

  // Opportunistic cleanup of codes that can no longer be used.
  await db.from(TABLE).delete().lt("expires_at", new Date(now - 60_000).toISOString());

  const code = String(randomInt(0, 100_000_000)).padStart(8, "0");
  const expiresAt = new Date(now + SIGNUP_CODE_TTL_SECONDS * 1000).toISOString();

  const { error } = await db
    .from(TABLE)
    .insert({ code_hash: hashCode(code), created_by: createdBy, expires_at: expiresAt });

  if (error) {
    if (isMissingTable(error.code)) throw new ApiError(503, MISSING_TABLE_MESSAGE);
    throw error;
  }

  return { code, expiresAt, ttlSeconds: SIGNUP_CODE_TTL_SECONDS };
}

/** Atomically burn a code. Throws 403 if it is wrong, expired, or already used. */
export async function consumeSignupCode(code: string): Promise<void> {
  const { data, error } = await getSupabaseAdmin()
    .from(TABLE)
    .update({ used_at: new Date().toISOString() })
    .eq("code_hash", hashCode(code.trim()))
    .is("used_at", null)
    .gt("expires_at", new Date().toISOString())
    .select("id");

  if (error) {
    if (isMissingTable(error.code)) throw new ApiError(503, MISSING_TABLE_MESSAGE);
    throw error;
  }

  if (!data || data.length === 0) {
    throw new ApiError(403, "Invalid or expired sign-up code.");
  }
}
