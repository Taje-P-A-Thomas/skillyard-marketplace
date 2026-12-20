import { handle, requireUser } from "@/lib/auth";
import { createOrder, listOrders, type PackageName } from "@/lib/market";

export const GET = handle(async (req: Request) => {
  const user = await requireUser(req);
  const as = new URL(req.url).searchParams.get("as");
  return Response.json({ orders: await listOrders(user, as === "seller" ? "seller" : as === "all" ? "all" : "buyer") });
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser(req);
  const b = await req.json().catch(() => ({}));
  const id = await createOrder(user, Number(b.listingId), b.package as PackageName, String(b.requirements || ""));
  return Response.json({ id });
});
