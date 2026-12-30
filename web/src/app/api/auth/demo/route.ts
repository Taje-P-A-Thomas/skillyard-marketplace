import { handle, HttpError, newToken, sessionCookie } from "@/lib/auth";
import { one, runner } from "@/lib/db";
import { DEMO_LOGINS, tidyDemo } from "@/lib/demo";

/** One-tap sign-in to the sample accounts, so visitors can try every side of the marketplace. */
export const POST = handle(async (req: Request) => {
  const { role } = await req.json().catch(() => ({}));
  const email = DEMO_LOGINS[String(role)];
  if (!email) throw new HttpError(400, "Pick buyer, seller or admin.");
  const u = await one<{ id: number }>("SELECT id FROM users WHERE email = $1", [email]);
  if (!u) throw new HttpError(500, "Demo account missing.");
  await one("UPDATE users SET suspended = FALSE, suspended_at = NULL WHERE id = $1", [u.id]);
  // Keep the sample marketplace tidy for the next visitor (at most every ten minutes).
  await tidyDemo(await runner());
  const token = newToken(u.id);
  return Response.json({ token }, { headers: { "Set-Cookie": sessionCookie(token) } });
});
