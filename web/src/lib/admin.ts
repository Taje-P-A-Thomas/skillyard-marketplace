import { HttpError, type User } from "./auth";
import { one, q } from "./db";

// ---------- seller and admin ----------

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

export async function withdraw(u: User) {
  if (u.wallet <= 0) throw new HttpError(400, "There's nothing to withdraw yet.");
  await q("UPDATE users SET wallet = 0 WHERE id = $1", [u.id]);
  await q("INSERT INTO ledger (user_id, kind, amount, note) VALUES ($1,'payout',$2,'Withdrawn to bank (demo)')", [
    u.id,
    u.wallet,
  ]);
  return u.wallet;
}

export async function adminOverview() {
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
  const disputes = await q(
    `SELECT o.id, o.dispute_reason, o.price, o.buyer_fee, o.created_at, l.title AS listing_title, b.name AS buyer_name, s.name AS seller_name FROM orders o JOIN listings l ON l.id = o.listing_id JOIN users b ON b.id = o.buyer_id JOIN users s ON s.id = o.seller_id WHERE o.status = 'disputed' ORDER BY o.created_at`,
  );
  return { totals, byMonth, byCategory, disputes };
}

export async function adminUsers() {
  return q(`SELECT u.id, u.name, u.email, u.role, u.location, u.color, u.wallet, u.suspended, u.created_at,
    (SELECT COUNT(*) FROM listings WHERE seller_id = u.id)::int AS listings,
    (SELECT COUNT(*) FROM orders WHERE buyer_id = u.id OR seller_id = u.id)::int AS orders
    FROM users u ORDER BY u.role, u.name`);
}

export async function setSuspended(admin: User, id: number, suspended: boolean) {
  if (admin.id === id) throw new HttpError(400, "You can't suspend yourself.");
  await q("UPDATE users SET suspended = $2 WHERE id = $1 AND role <> 'admin'", [id, suspended]);
}

export async function adminLedger() {
  return q(
    `SELECT g.id, g.order_id, g.kind, g.amount, g.note, g.created_at, u.name AS user_name FROM ledger g LEFT JOIN users u ON u.id = g.user_id ORDER BY g.created_at DESC LIMIT 80`,
  );
}
