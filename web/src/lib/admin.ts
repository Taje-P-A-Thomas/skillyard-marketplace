import { HttpError, type User } from "./auth";
import { logAdmin } from "./audit";
import { one, q } from "./db";
import { payOutWallet } from "./escrow";
import { adminScope, assertMayModerate, isDemoEmail, shownName, type AdminScope } from "./scope";

// ---------- seller ----------

export async function sellerStats(u: User) {
  const s = await one<Record<string, number>>(
    `
    SELECT
      COALESCE(SUM(CASE WHEN status = 'completed' THEN price - commission END), 0)::int AS earned,
      COALESCE(SUM(CASE WHEN status IN ('in_progress','delivered','disputed') THEN price - commission END), 0)::int AS pending,
      COUNT(*) FILTER (WHERE status IN ('in_progress','delivered'))::int AS active,
      COUNT(*) FILTER (WHERE status = 'completed')::int AS completed
    FROM orders WHERE seller_id = $1`,
    [u.id],
  );
  const rating = await one<{ avg: number; n: number }>(
    "SELECT COALESCE(AVG(r.rating),0)::float AS avg, COUNT(*)::int AS n FROM reviews r JOIN listings l ON l.id = r.listing_id WHERE l.seller_id = $1",
    [u.id],
  );
  return { ...s, wallet: u.wallet, rating: rating?.avg || 0, reviews: rating?.n || 0 };
}

/** Pays out the seller's wallet (demo payout: no real money moves). */
export async function withdraw(u: User) {
  const amount = await payOutWallet(u.id);
  if (amount <= 0) throw new HttpError(400, "There's nothing to withdraw yet.");
  return amount;
}

// ---------- admin ----------

/** The admin scope of `u`, or 403. */
export function requireScope(u: User): AdminScope {
  const scope = adminScope(u);
  if (!scope) throw new HttpError(403, "You don't have access to that.");
  return scope;
}

type Person = { id: number; name: string; email: string };
const named = (scope: AdminScope, id: number, name: string, email: string) => shownName(scope, { id, name, email });

export async function adminOverview(scope: AdminScope) {
  const totals = await one<Record<string, number>>(`
    SELECT
      (SELECT COALESCE(SUM(price + buyer_fee),0) FROM orders WHERE status <> 'awaiting_payment' AND status <> 'cancelled')::int AS gmv,
      (SELECT COALESCE(SUM(price + buyer_fee),0) FROM orders WHERE status IN ('in_progress','delivered','disputed'))::int AS escrow,
      (SELECT COALESCE(SUM(amount),0) FROM ledger WHERE kind = 'fee')::int AS revenue,
      (SELECT COUNT(*) FROM users)::int AS users,
      (SELECT COUNT(*) FROM users WHERE role = 'seller')::int AS sellers,
      (SELECT COUNT(*) FROM listings WHERE status = 'active')::int AS listings,
      (SELECT COUNT(*) FROM orders WHERE status = 'disputed')::int AS disputes,
      (SELECT COUNT(*) FROM orders WHERE status <> 'awaiting_payment')::int AS orders`);
  const byMonth = await q(`
    SELECT to_char(date_trunc('month', created_at), 'Mon') AS month, date_trunc('month', created_at) AS m, SUM(price + buyer_fee)::int AS gmv, COUNT(*)::int AS n
    FROM orders WHERE status NOT IN ('awaiting_payment','cancelled') AND created_at > now() - interval '6 months'
    GROUP BY 1, 2 ORDER BY 2`);
  const byCategory = await q(
    `SELECT l.category, COUNT(*)::int AS n, SUM(o.price)::int AS gmv FROM orders o JOIN listings l ON l.id = o.listing_id WHERE o.status NOT IN ('awaiting_payment','cancelled') GROUP BY 1 ORDER BY 3 DESC`,
  );
  const disputes = await q<{
    id: number;
    dispute_reason: string;
    buyer_id: number;
    seller_id: number;
    buyer_name: string;
    seller_name: string;
    buyer_email: string;
    seller_email: string;
  }>(
    `SELECT o.id, o.dispute_reason, o.price, o.buyer_fee, o.created_at, l.title AS listing_title,
            b.id AS buyer_id, b.name AS buyer_name, b.email AS buyer_email, s.id AS seller_id, s.name AS seller_name, s.email AS seller_email
     FROM orders o JOIN listings l ON l.id = o.listing_id JOIN users b ON b.id = o.buyer_id JOIN users s ON s.id = o.seller_id
     WHERE o.status = 'disputed' ORDER BY o.created_at`,
  );
  return {
    totals,
    byMonth,
    byCategory,
    disputes: disputes.map(({ buyer_email, seller_email, ...d }) => {
      // The demo admin can open and settle disputes between sample accounts only, and
      // doesn't read what real members wrote.
      const actionable = scope === "full" || (isDemoEmail(buyer_email) && isDemoEmail(seller_email));
      return {
        ...d,
        dispute_reason: actionable ? d.dispute_reason : "",
        buyer_name: named(scope, d.buyer_id, d.buyer_name, buyer_email),
        seller_name: named(scope, d.seller_id, d.seller_name, seller_email),
        actionable,
      };
    }),
  };
}

/** Payouts (sandbox): what sellers have waiting, what has been paid out, and the latest payouts. */
export async function payoutsOverview(scope: AdminScope) {
  const totals = await one<{ waiting: number; sellers_waiting: number; paid_30d: number; paid_all: number }>(`
    SELECT (SELECT COALESCE(SUM(wallet),0) FROM users)::int AS waiting,
           (SELECT COUNT(*) FROM users WHERE wallet > 0)::int AS sellers_waiting,
           (SELECT COALESCE(SUM(amount),0) FROM ledger WHERE kind = 'payout' AND created_at > now() - interval '30 days')::int AS paid_30d,
           (SELECT COALESCE(SUM(amount),0) FROM ledger WHERE kind = 'payout')::int AS paid_all`);
  const top = await q<Person & { wallet: number }>(
    "SELECT id, name, email, wallet FROM users WHERE wallet > 0 ORDER BY wallet DESC LIMIT 10",
  );
  const recent = await q<{
    id: number;
    amount: number;
    created_at: string;
    user_id: number;
    name: string;
    email: string;
  }>(
    `SELECT g.id, g.amount, g.created_at, u.id AS user_id, u.name, u.email FROM ledger g JOIN users u ON u.id = g.user_id
     WHERE g.kind = 'payout' ORDER BY g.created_at DESC, g.id DESC LIMIT 20`,
  );
  return {
    waiting: totals?.waiting ?? 0,
    sellers_waiting: totals?.sellers_waiting ?? 0,
    paid_30d: totals?.paid_30d ?? 0,
    paid_all: totals?.paid_all ?? 0,
    top: top.map((p) => ({ id: p.id, name: named(scope, p.id, p.name, p.email), wallet: p.wallet })),
    recent: recent.map((r) => ({
      id: r.id,
      amount: r.amount,
      created_at: r.created_at,
      name: named(scope, r.user_id, r.name, r.email),
    })),
  };
}

export async function adminUsers(scope: AdminScope) {
  const rows = await q<
    Person & Record<string, unknown>
  >(`SELECT u.id, u.name, u.email, u.role, u.location, u.color, u.wallet, u.suspended, u.created_at,
    (SELECT COUNT(*) FROM listings WHERE seller_id = u.id)::int AS listings,
    (SELECT COUNT(*) FROM orders WHERE buyer_id = u.id OR seller_id = u.id)::int AS orders
    FROM users u ORDER BY u.role, u.name LIMIT 500`);
  return rows.map((u) => {
    const open = scope === "full" || isDemoEmail(u.email);
    return { ...u, name: named(scope, u.id, u.name, u.email), email: open ? u.email : "", manageable: open };
  });
}

/** Suspends or restores a member, with an audit log entry. */
export async function setSuspended(admin: User, id: number, suspended: boolean) {
  const scope = requireScope(admin);
  if (admin.id === id) throw new HttpError(400, "You can't suspend yourself.");
  const target = await one<{ email: string; role: string; name: string }>(
    "SELECT email, role, name FROM users WHERE id = $1",
    [id],
  );
  if (!target) throw new HttpError(404, "That member doesn't exist.");
  if (target.role === "admin") throw new HttpError(400, "Admins can't be suspended here.");
  assertMayModerate(scope, [target]);
  await q("UPDATE users SET suspended = $2, suspended_at = CASE WHEN $2 THEN now() END WHERE id = $1", [id, suspended]);
  await logAdmin(
    admin,
    suspended ? "Suspended a member" : "Restored a member",
    "user",
    id,
    named(scope, id, target.name, target.email),
  );
}

export async function adminLedger(scope: AdminScope) {
  const rows = await q<
    { user_id: number | null; user_name: string | null; user_email: string | null } & Record<string, unknown>
  >(
    `SELECT g.id, g.order_id, g.kind, g.amount, g.note, g.created_at, g.user_id, u.name AS user_name, u.email AS user_email
     FROM ledger g LEFT JOIN users u ON u.id = g.user_id ORDER BY g.created_at DESC LIMIT 80`,
  );
  return rows.map(({ user_email, ...g }) => ({
    ...g,
    user_name: g.user_name && user_email ? named(scope, g.user_id ?? 0, g.user_name, user_email) : null,
  }));
}
