import { currentUser, handle } from "@/lib/auth";
import { adminScope } from "@/lib/scope";

/** The signed-in member (or null), with their admin scope: "full", "demo" (sandboxed) or null. */
export const GET = handle(async (req: Request) => {
  const user = await currentUser(req);
  return Response.json({ user: user ? { ...user, admin_scope: adminScope(user) } : null });
});
