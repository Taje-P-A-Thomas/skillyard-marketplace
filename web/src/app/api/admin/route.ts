import { handle, requireUser } from "@/lib/auth";
import { adminLedger, adminOverview, adminUsers, listOrders, searchListings } from "@/lib/market";

export const GET = handle(async (req: Request) => {
  const user = await requireUser(req, "admin");
  const [overview, users, ledger, listings, orders] = await Promise.all([
    adminOverview(),
    adminUsers(),
    adminLedger(),
    searchListings({ includeHidden: true, sort: "new" }),
    listOrders(user, "all"),
  ]);
  return Response.json({ ...overview, users, ledger, listings, orders });
});
