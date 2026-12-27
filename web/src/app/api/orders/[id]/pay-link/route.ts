import { handle, HttpError, requireUser } from "@/lib/auth";
import { getOrder } from "@/lib/market";
import { signPayToken } from "@/lib/password";
import { paypalReady } from "@/lib/paypalVerify";

type Ctx = { params: Promise<{ id: string }> };

/** The phone app asks for this link, then opens the web PayPal test checkout for the order. */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser(req);
  const id = Number((await ctx.params).id);
  const o = await getOrder(user, id);
  if (o.buyer_id !== user.id) throw new HttpError(403, "Only the buyer can pay.");
  if (o.status !== "awaiting_payment") throw new HttpError(409, "This order is already paid.");
  if (!paypalReady() || !(process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID || "").trim())
    throw new HttpError(409, "PayPal test checkout isn't set up on this server.");
  const url = new URL(`/pay/${id}`, new URL(req.url).origin);
  url.searchParams.set("t", signPayToken(user.id, id));
  return Response.json({ url: url.toString() });
});
