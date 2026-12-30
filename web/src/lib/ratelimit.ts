import { createHash } from "node:crypto";
import { HttpError } from "./auth";
import { q } from "./db";

// Sign-in and sign-up limits per network address, kept in Postgres so every server instance
// shares them. Only a hash of the address is stored.

export type AttemptKind = "login" | "signup";

/** How many attempts of each kind one address gets, and over how many minutes. */
export const LIMITS: Record<AttemptKind, { max: number; minutes: number; message: string }> = {
  login: {
    max: 10,
    minutes: 10,
    message: "Too many sign-in tries from this network. Wait 10 minutes, then try again.",
  },
  signup: {
    max: 5,
    minutes: 60,
    message: "Too many new accounts from this network. Try again in an hour.",
  },
};

/** The caller's address as Vercel passes it on (first x-forwarded-for entry), or "unknown". */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || req.headers.get("x-real-ip")?.trim() || "unknown";
}

/** A one-way hash of the address, so the table never holds raw IP addresses. */
export const ipHash = (ip: string) => createHash("sha256").update(`skillyard:${ip}`).digest("hex");

/** Throws a 429 when this address has used up its attempts of `kind`. */
export async function checkAttempts(req: Request, kind: AttemptKind) {
  const { max, minutes, message } = LIMITS[kind];
  const [row] = await q<{ n: number }>(
    `SELECT COUNT(*)::int AS n FROM sign_in_attempts
     WHERE ip_hash = $1 AND kind = $2 AND created_at > now() - make_interval(mins => $3)`,
    [ipHash(clientIp(req)), kind, minutes],
  );
  if ((row?.n ?? 0) >= max) throw new HttpError(429, message);
}

/** Counts one attempt (a failed sign-in, or any sign-up) and drops this address's old rows. */
export async function recordAttempt(req: Request, kind: AttemptKind) {
  const hash = ipHash(clientIp(req));
  await q("INSERT INTO sign_in_attempts (ip_hash, kind) VALUES ($1, $2)", [hash, kind]);
  await q("DELETE FROM sign_in_attempts WHERE ip_hash = $1 AND created_at < now() - interval '1 day'", [hash]);
}
