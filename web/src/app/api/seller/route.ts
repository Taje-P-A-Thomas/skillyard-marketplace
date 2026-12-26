import { handle, requireUser } from "@/lib/auth";
import { listOrders, searchListings, sellerStats } from "@/lib/market";

export const GET = handle(async (req: Request) => {
  const user = await requireUser(req, "seller");
  const [stats, listings, orders] = await Promise.all([
    sellerStats(user),
    searchListings({ sellerId: user.id, includeHidden: true, sort: "new" }),
    listOrders(user, "seller"),
  ]);
  return Response.json({ stats, listings: listings.filter((l) => l.status !== "removed"), orders });
});
