import type { User } from "./auth";
import { q } from "./db";

// "Download my data": everything Skillyard keeps about the signed-in member, as one JSON file.
// Only their own rows: their profile (never the password hash), listings, orders on both
// sides with each order's ledger lines, their chats, reviews they wrote and received, and
// their wallet movements.

const MAX_ROWS = 2000;

export async function exportMine(u: User) {
  const [profile] = await q(
    "SELECT name, email, role, headline, location, wallet, created_at FROM users WHERE id = $1",
    [u.id],
  );
  const listings = await q(
    `SELECT id, title, category, description, packages, status, created_at FROM listings
     WHERE seller_id = $1 ORDER BY id LIMIT ${MAX_ROWS}`,
    [u.id],
  );
  const orders = await q(
    `SELECT o.id, CASE WHEN o.buyer_id = $1 THEN 'buyer' ELSE 'seller' END AS my_side, l.title AS listing,
            o.package, o.price, o.buyer_fee, o.commission, o.status, o.requirements, o.delivery_note,
            o.dispute_reason, o.resolution, o.created_at, o.paid_at, o.delivered_at, o.closed_at,
            COALESCE((SELECT json_agg(json_build_object('kind', g.kind, 'amount', g.amount, 'note', g.note, 'at', g.created_at) ORDER BY g.id)
                      FROM ledger g WHERE g.order_id = o.id), '[]'::json) AS ledger
     FROM orders o JOIN listings l ON l.id = o.listing_id
     WHERE o.buyer_id = $1 OR o.seller_id = $1 ORDER BY o.id LIMIT ${MAX_ROWS}`,
    [u.id],
  );
  const messages = await q(
    `SELECT m.conversation_id, l.title AS listing, s.name AS sender, m.kind, m.body, m.created_at
     FROM messages m JOIN conversations c ON c.id = m.conversation_id JOIN listings l ON l.id = c.listing_id
     JOIN users s ON s.id = m.sender_id
     WHERE c.buyer_id = $1 OR c.seller_id = $1 ORDER BY m.id LIMIT ${MAX_ROWS * 5}`,
    [u.id],
  );
  const reviewsWritten = await q(
    `SELECT l.title AS listing, r.rating, r.body, r.created_at FROM reviews r JOIN listings l ON l.id = r.listing_id
     WHERE r.buyer_id = $1 ORDER BY r.id LIMIT ${MAX_ROWS}`,
    [u.id],
  );
  const reviewsReceived = await q(
    `SELECT l.title AS listing, r.rating, r.body, r.created_at FROM reviews r JOIN listings l ON l.id = r.listing_id
     WHERE l.seller_id = $1 ORDER BY r.id LIMIT ${MAX_ROWS}`,
    [u.id],
  );
  const wallet = await q(
    `SELECT kind, amount, note, order_id, created_at FROM ledger WHERE user_id = $1 ORDER BY id LIMIT ${MAX_ROWS}`,
    [u.id],
  );
  return {
    exported_at: new Date().toISOString(),
    profile,
    listings,
    orders,
    messages,
    reviews_written: reviewsWritten,
    reviews_received: reviewsReceived,
    wallet,
  };
}
