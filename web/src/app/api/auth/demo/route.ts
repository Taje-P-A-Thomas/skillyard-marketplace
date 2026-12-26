import { handle, HttpError, newToken, sessionCookie } from "@/lib/auth";
import { one } from "@/lib/db";

const DEMO: Record<string, string> = {
  buyer: "maya@skillyard.demo",
  seller: "dwayne@skillyard.demo",
  admin: "admin@skillyard.demo",
};

/** One-tap sign-in to the sample accounts, so visitors can try every side of the marketplace. */
export const POST = handle(async (req: Request) => {
  const { role } = await req.json().catch(() => ({}));
  const email = DEMO[String(role)];
  if (!email) throw new HttpError(400, "Pick buyer, seller or admin.");
  const u = await one<{ id: number }>("SELECT id FROM users WHERE email = $1", [email]);
  if (!u) throw new HttpError(500, "Demo account missing.");
  await one("UPDATE users SET suspended = FALSE WHERE id = $1", [u.id]);
  const token = newToken(u.id);
  return Response.json({ token }, { headers: { "Set-Cookie": sessionCookie(token) } });
});
