import { handle, HttpError, newToken, sessionCookie } from "@/lib/auth";
import { one } from "@/lib/db";
import { checkPassword } from "@/lib/password";
import { checkAttempts, recordAttempt } from "@/lib/ratelimit";

/** Email and password sign-in. Ten failed tries per network address in ten minutes, then a pause. */
export const POST = handle(async (req: Request) => {
  const { email, password } = await req.json().catch(() => ({}));
  const address = String(email || "").trim();
  if (!address || !password) throw new HttpError(400, "Enter your email and password.");
  await checkAttempts(req, "login");
  const u = await one<{ id: number; password_hash: string; suspended: boolean }>(
    "SELECT id, password_hash, suspended FROM users WHERE lower(email) = lower($1)",
    [address],
  );
  if (!u || !checkPassword(String(password), u.password_hash)) {
    await recordAttempt(req, "login");
    throw new HttpError(401, "That email and password don't match.");
  }
  if (u.suspended) throw new HttpError(403, "This account is suspended. Contact support.");
  const token = newToken(u.id);
  return Response.json({ token }, { headers: { "Set-Cookie": sessionCookie(token) } });
});
