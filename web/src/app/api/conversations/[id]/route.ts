import { handle, requireUser } from "@/lib/auth";
import { getMessages, sendMessage } from "@/lib/market";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser(req);
  const after = Number(new URL(req.url).searchParams.get("after") || 0);
  return Response.json(await getMessages(user, Number((await ctx.params).id), after));
});

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser(req);
  const { body } = await req.json().catch(() => ({}));
  const id = await sendMessage(user, Number((await ctx.params).id), String(body || ""));
  return Response.json({ id });
});
