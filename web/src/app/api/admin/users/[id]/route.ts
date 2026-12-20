import { handle, requireUser } from "@/lib/auth";
import { setSuspended } from "@/lib/market";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const admin = await requireUser(req, "admin");
  const { suspended } = await req.json().catch(() => ({}));
  await setSuspended(admin, Number((await ctx.params).id), !!suspended);
  return Response.json({ ok: true });
});
