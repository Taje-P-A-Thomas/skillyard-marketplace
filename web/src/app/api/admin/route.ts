import { handle, requireUser } from "@/lib/auth";
import { listAdminLog } from "@/lib/audit";
import { adminLedger, adminOverview, adminUsers, listOrders, payoutsOverview, searchListings } from "@/lib/market";
import { requireScope } from "@/lib/admin";

/** Everything on the admin panel. The demo admin gets the sandboxed view (see lib/scope.ts). */
export const GET = handle(async (req: Request) => {
  const user = await requireUser(req, "admin");
  const scope = requireScope(user);
  const [overview, users, ledger, listings, orders, payouts, audit] = await Promise.all([
    adminOverview(scope),
    adminUsers(scope),
    adminLedger(scope),
    searchListings({ includeHidden: true, sort: "new" }),
    listOrders(user, "all"),
    payoutsOverview(scope),
    listAdminLog(user),
  ]);
  const manageable = new Set(users.filter((u) => u.manageable).map((u) => u.id));
  return Response.json({
    ...overview,
    scope,
    users,
    ledger,
    listings: listings.map((l) => ({ ...l, manageable: manageable.has(l.seller_id) })),
    orders,
    payouts,
    audit,
  });
});
