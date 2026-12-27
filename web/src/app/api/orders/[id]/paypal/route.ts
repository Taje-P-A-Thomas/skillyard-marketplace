import { handle, payingUser } from "@/lib/auth";
import { getOrder, orderAction } from "@/lib/market";

type Ctx = { params: Promise<{ id: string }> };

// The web PayPal test checkout page for one order (/pay/[id]). It works for the signed-in buyer,
// or with the short pay-link token the phone app opens it with.

export const GET = handle(async (req: Request, ctx: Ctx) => {
  const id = Number((await ctx.params).id);
  const user = await payingUser(req, id, new URL(req.url).searchParams.get("t"));
  return Response.json({ order: await getOrder(user, id), buyer: user.id });
});

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const id = Number((await ctx.params).id);
  const b = await req.json().catch(() => ({}));
  const user = await payingUser(req, id, typeof b.t === "string" ? b.t : null);
  await orderAction(user, id, "pay", { method: "paypal", paypalOrderId: String(b.paypalOrderId || "") });
  return Response.json({ order: await getOrder(user, id) });
});
