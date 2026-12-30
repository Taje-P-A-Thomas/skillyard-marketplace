import { HttpError, type User } from "./auth";
import { one, q, runner } from "./db";
import { checkDemoRoom } from "./demo";
import { adminScope, assertMayModerate } from "./scope";

// ---------- conversations ----------

export async function openConversation(u: User, listingId: number) {
  const l = await one<{ seller_id: number }>("SELECT seller_id FROM listings WHERE id = $1", [listingId]);
  if (!l) throw new HttpError(404, "Listing not found.");
  if (l.seller_id === u.id) throw new HttpError(400, "You can't message yourself.");
  const [c] = await q<{ id: number }>(
    "INSERT INTO conversations (listing_id, buyer_id, seller_id) VALUES ($1,$2,$3) ON CONFLICT (listing_id, buyer_id) DO UPDATE SET listing_id = EXCLUDED.listing_id RETURNING id",
    [listingId, u.id, l.seller_id],
  );
  return c.id;
}

/** The conversation, if `u` is in it (or is an admin allowed to read it), else 403/404. */
async function convFor(u: User, id: number) {
  const c = await one<{
    id: number;
    buyer_id: number;
    seller_id: number;
    listing_id: number;
    buyer_email: string;
    seller_email: string;
  }>(
    `SELECT c.id, c.buyer_id, c.seller_id, c.listing_id, b.email AS buyer_email, s.email AS seller_email
     FROM conversations c JOIN users b ON b.id = c.buyer_id JOIN users s ON s.id = c.seller_id WHERE c.id = $1`,
    [id],
  );
  if (!c) throw new HttpError(404, "Conversation not found.");
  if (c.buyer_id === u.id || c.seller_id === u.id) return c;
  const scope = adminScope(u);
  if (!scope) throw new HttpError(403, "That conversation isn't yours.");
  assertMayModerate(scope, [{ email: c.buyer_email }, { email: c.seller_email }]);
  return c;
}

export async function listConversations(u: User) {
  return q(
    `
    SELECT c.id, c.updated_at, l.id AS listing_id, l.title AS listing_title, l.category,
           other.id AS other_id, other.name AS other_name, other.color AS other_color,
           m.body AS last_body, m.sender_id AS last_sender, m.created_at AS last_at
    FROM conversations c
    JOIN listings l ON l.id = c.listing_id
    JOIN users other ON other.id = CASE WHEN c.buyer_id = $1 THEN c.seller_id ELSE c.buyer_id END
    LEFT JOIN LATERAL (SELECT body, sender_id, created_at FROM messages WHERE conversation_id = c.id ORDER BY id DESC LIMIT 1) m ON TRUE
    WHERE c.buyer_id = $1 OR c.seller_id = $1
    ORDER BY COALESCE(m.created_at, c.updated_at) DESC`,
    [u.id],
  );
}

export async function getMessages(u: User, convId: number, after = 0) {
  if (!Number.isFinite(after) || after < 0) after = 0;
  const c = await convFor(u, convId);
  const msgs = await q(
    "SELECT m.id, m.sender_id, m.body, m.kind, m.created_at, s.name AS sender_name, s.color AS sender_color FROM messages m JOIN users s ON s.id = m.sender_id WHERE m.conversation_id = $1 AND m.id > $2 ORDER BY m.id ASC",
    [convId, after],
  );
  const info = await one(
    `SELECT l.id AS listing_id, l.title AS listing_title, l.category, b.id AS buyer_id, b.name AS buyer_name, b.color AS buyer_color, s.id AS seller_id, s.name AS seller_name, s.color AS seller_color
    FROM conversations c JOIN listings l ON l.id = c.listing_id JOIN users b ON b.id = c.buyer_id JOIN users s ON s.id = c.seller_id WHERE c.id = $1`,
    [c.id],
  );
  const orders = await q("SELECT id, status, package, price FROM orders WHERE conversation_id = $1 ORDER BY id DESC", [
    c.id,
  ]);
  return { info, messages: msgs, orders };
}

export async function sendMessage(u: User, convId: number, body: string, kind = "text") {
  await convFor(u, convId);
  const text = body.trim().slice(0, 2000);
  if (!text) throw new HttpError(400, "Write a message first.");
  await checkDemoRoom(await runner(), u, "messages");
  const [m] = await q<{ id: number }>(
    "INSERT INTO messages (conversation_id, sender_id, body, kind) VALUES ($1,$2,$3,$4) RETURNING id",
    [convId, u.id, text, kind],
  );
  await q("UPDATE conversations SET updated_at = now() WHERE id = $1", [convId]);
  return m.id;
}
