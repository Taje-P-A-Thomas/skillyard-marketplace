import { handle, HttpError, newToken, sessionCookie } from "@/lib/auth";
import { one } from "@/lib/db";
import { hashPassword } from "@/lib/password";

const COLORS = ["#0F766E", "#B45309", "#1D4ED8", "#7C3AED", "#DB2777", "#0369A1", "#C2410C", "#15803D"];

export const POST = handle(async (req: Request) => {
  const b = await req.json().catch(() => ({}));
  const name = String(b.name || "").trim();
  const email = String(b.email || "")
    .trim()
    .toLowerCase();
  const password = String(b.password || "");
  const role = b.role === "seller" ? "seller" : "buyer";
  if (name.length < 2) throw new HttpError(400, "Add your name.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, "That email doesn't look right.");
  if (password.length < 8) throw new HttpError(400, "Use at least 8 characters for the password.");
  const exists = await one("SELECT 1 FROM users WHERE lower(email) = $1", [email]);
  if (exists) throw new HttpError(409, "There's already an account with that email.");
  const u = await one<{ id: number }>(
    "INSERT INTO users (name, email, password_hash, role, headline, color) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id",
    [
      name,
      email,
      hashPassword(password),
      role,
      role === "seller" ? "New on Skillyard" : "",
      COLORS[email.length % COLORS.length],
    ],
  );
  const token = newToken(u!.id);
  return Response.json({ token }, { headers: { "Set-Cookie": sessionCookie(token) } });
});
