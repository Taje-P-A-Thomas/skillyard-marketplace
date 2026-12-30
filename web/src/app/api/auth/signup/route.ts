import { handle, HttpError, newToken, sessionCookie } from "@/lib/auth";
import { one } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { checkAttempts, recordAttempt } from "@/lib/ratelimit";
import { isDemoEmail } from "@/lib/scope";

const COLORS = ["#0F766E", "#B45309", "#1D4ED8", "#7C3AED", "#DB2777", "#0369A1", "#C2410C", "#15803D"];

export const POST = handle(async (req: Request) => {
  const b = await req.json().catch(() => ({}));
  const name = String(b.name || "")
    .trim()
    .slice(0, 80);
  const email = String(b.email || "")
    .trim()
    .toLowerCase();
  const password = String(b.password || "");
  const role = b.role === "seller" ? "seller" : "buyer";
  if (name.length < 2) throw new HttpError(400, "Add your name.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 120)
    throw new HttpError(400, "That email doesn't look right.");
  if (isDemoEmail(email)) throw new HttpError(400, "That address is kept for the demo accounts. Use your own email.");
  if (password.length < 8) throw new HttpError(400, "Use at least 8 characters for the password.");
  if (password.length > 200) throw new HttpError(400, "Use a password of 200 characters or fewer.");
  await checkAttempts(req, "signup");
  await recordAttempt(req, "signup");
  const u = await one<{ id: number }>(
    `INSERT INTO users (name, email, password_hash, role, headline, color) VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (email) DO NOTHING RETURNING id`,
    [
      name,
      email,
      hashPassword(password),
      role,
      role === "seller" ? "New on Skillyard" : "",
      COLORS[email.length % COLORS.length],
    ],
  );
  if (!u) throw new HttpError(409, "There's already an account with that email. Sign in instead.");
  const token = newToken(u.id);
  return Response.json({ token }, { headers: { "Set-Cookie": sessionCookie(token) } });
});
