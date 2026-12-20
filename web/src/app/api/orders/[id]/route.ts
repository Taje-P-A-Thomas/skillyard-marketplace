import { handle, requireUser } from "@/lib/auth";
import { getOrder, orderAction } from "@/lib/market";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser(req);
  return Response.json({ order: await getOrder(user, Number((await ctx.params).id)) });
});

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser(req);
  const id = Number((await ctx.params).id);
  const { action, ...payload } = await req.json().catch(() => ({}));
  await orderAction(user, id, String(action), payload);
  return Response.json({ order: await getOrder(user, id) });
});
