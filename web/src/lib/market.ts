import { HttpError, type User } from "./auth";
import { one, q } from "./db";

export const BUYER_FEE = 0.05; // service fee the buyer pays on top
export const COMMISSION = 0.1; // platform's cut from the seller on release

export type Pkg = { price: number; days: number; features: string[] };
export type Packages = { basic: Pkg; standard: Pkg; premium: Pkg };
export type PackageName = keyof Packages;

export const CATEGORIES = [
  { id: "design", name: "Design", icon: "Palette" },
  { id: "photography", name: "Photography", icon: "Camera" },
  { id: "home", name: "Home repairs", icon: "Wrench" },
  { id: "tutoring", name: "Tutoring", icon: "GraduationCap" },
  { id: "beauty", name: "Beauty", icon: "Sparkles" },
  { id: "tech", name: "Tech help", icon: "Laptop" },
  { id: "events", name: "Events and catering", icon: "UtensilsCrossed" },
  { id: "writing", name: "Writing", icon: "PenLine" },
] as const;

const parsePk = (p: unknown): Packages => (typeof p === "string" ? JSON.parse(p) : (p as Packages));

const LISTING_SELECT = `
  SELECT l.id, l.title, l.category, l.description, l.packages, l.status, l.created_at,
         u.id AS seller_id, u.name AS seller_name, u.headline AS seller_headline, u.location AS seller_location, u.color AS seller_color,
         COALESCE(r.avg, 0)::float AS rating, COALESCE(r.n, 0)::int AS review_count,
         COALESCE(o.n, 0)::int AS orders_count
  FROM listings l
  JOIN users u ON u.id = l.seller_id
  LEFT JOIN (SELECT listing_id, AVG(rating) AS avg, COUNT(*) AS n FROM reviews GROUP BY listing_id) r ON r.listing_id = l.id
  LEFT JOIN (SELECT listing_id, COUNT(*) AS n FROM orders WHERE status <> 'awaiting_payment' GROUP BY listing_id) o ON o.listing_id = l.id`;

type ListingRow = Record<string, unknown> & { packages: unknown };
export type Listing = {
  id: number;
  title: string;
  category: string;
  description: string;
  packages: Packages;
  status: string;
  created_at: string;
  seller_id: number;
  seller_name: string;
  seller_headline: string;
  seller_location: string;
  seller_color: string;
  rating: number;
  review_count: number;
  orders_count: number;
};
const shapeListing = (r: ListingRow): Listing => ({ ...(r as unknown as Listing), packages: parsePk(r.packages) });

export async function searchListings(opts: {
  q?: string;
  category?: string;
  sort?: string;
  sellerId?: number;
  includeHidden?: boolean;
}) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (!opts.includeHidden) where.push("l.status = 'active' AND u.suspended = FALSE");
  if (opts.category) {
    params.push(opts.category);
    where.push(`l.category = $${params.length}`);
  }
  if (opts.sellerId) {
    params.push(opts.sellerId);
    where.push(`l.seller_id = $${params.length}`);
  }
  if (opts.q) {
    params.push(`%${opts.q}%`);
    where.push(
      `(l.title ILIKE $${params.length} OR l.description ILIKE $${params.length} OR u.name ILIKE $${params.length})`,
    );
  }
  const order =
    opts.sort === "price"
      ? "(l.packages->'basic'->>'price')::int ASC"
      : opts.sort === "rating"
        ? "rating DESC, review_count DESC"
        : opts.sort === "new"
          ? "l.created_at DESC"
          : "orders_count DESC, rating DESC";
  const rows = await q<ListingRow>(
    `${LISTING_SELECT} ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY ${order} LIMIT 60`,
    params,
  );
  return rows.map(shapeListing);
}

export async function getListing(id: number) {
  const row = await one<ListingRow>(`${LISTING_SELECT} WHERE l.id = $1`, [id]);
  if (!row) return null;
  const reviews = await q(
    `SELECT r.rating, r.body, r.created_at, u.name, u.color FROM reviews r JOIN users u ON u.id = r.buyer_id WHERE r.listing_id = $1 ORDER BY r.created_at DESC LIMIT 20`,
    [id],
  );
  const more = await q<ListingRow>(`${LISTING_SELECT} WHERE l.seller_id = $1 AND l.id <> $2 AND l.status = 'active'`, [
    row.seller_id,
    id,
  ]);
  return { ...shapeListing(row), reviews, more: more.map(shapeListing) };
}

export async function createListing(
  u: User,
  body: { title?: string; category?: string; description?: string; packages?: Packages },
) {
  if (u.role !== "seller" && u.role !== "admin") throw new HttpError(403, "Only sellers can create listings.");
  const title = (body.title || "").trim();
  const description = (body.description || "").trim();
  if (title.length < 10) throw new HttpError(400, "Give the listing a title of at least 10 characters.");
  if (description.length < 30) throw new HttpError(400, "Describe the service in at least 30 characters.");
  if (!CATEGORIES.some((c) => c.id === body.category)) throw new HttpError(400, "Pick a category.");
  const p = body.packages;
  for (const k of ["basic", "standard", "premium"] as const) {
    const x = p?.[k];
    if (!x || !(x.price >= 500) || !(x.days >= 1))
      throw new HttpError(400, `Set a price of at least J$500 and a delivery time for ${k}.`);
    x.features = (x.features || [])
      .map((f) => String(f).trim())
      .filter(Boolean)
      .slice(0, 6);
  }
  const [r] = await q<{ id: number }>(
    "INSERT INTO listings (seller_id, title, category, description, packages) VALUES ($1,$2,$3,$4,$5) RETURNING id",
    [u.id, title, body.category, description, JSON.stringify(p)],
  );
  return r.id;
}

export async function setListingStatus(u: User, id: number, status: string) {
  if (!["active", "paused", "removed"].includes(status)) throw new HttpError(400, "Unknown status.");
  const l = await one<{ seller_id: number }>("SELECT seller_id FROM listings WHERE id = $1", [id]);
  if (!l) throw new HttpError(404, "Listing not found.");
  if (u.role !== "admin" && l.seller_id !== u.id) throw new HttpError(403, "That isn't your listing.");
  if (status === "removed" && u.role !== "admin") throw new HttpError(403, "Only admins can remove listings.");
  await q("UPDATE listings SET status = $1 WHERE id = $2", [status, id]);
}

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

async function convFor(u: User, id: number) {
  const c = await one<{ id: number; buyer_id: number; seller_id: number; listing_id: number }>(
    "SELECT * FROM conversations WHERE id = $1",
    [id],
  );
  if (!c) throw new HttpError(404, "Conversation not found.");
  if (u.role !== "admin" && c.buyer_id !== u.id && c.seller_id !== u.id)
    throw new HttpError(403, "That conversation isn't yours.");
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
  const [m] = await q<{ id: number }>(
    "INSERT INTO messages (conversation_id, sender_id, body, kind) VALUES ($1,$2,$3,$4) RETURNING id",
    [convId, u.id, text, kind],
  );
  await q("UPDATE conversations SET updated_at = now() WHERE id = $1", [convId]);
  return m.id;
}

// ---------- orders and escrow ----------

export async function createOrder(u: User, listingId: number, pkgName: PackageName, requirements: string) {
  if (u.role === "admin") throw new HttpError(400, "Admins can't place orders.");
  const l = await getListing(listingId);
  if (!l || l.status !== "active") throw new HttpError(404, "This service isn't available right now.");
  if (l.seller_id === u.id) throw new HttpError(400, "You can't order your own service.");
  const pkg = l.packages[pkgName];
  if (!pkg) throw new HttpError(400, "Pick a package.");
  const convId = await openConversation(u, listingId);
  const [o] = await q<{ id: number }>(
    `INSERT INTO orders (listing_id, buyer_id, seller_id, conversation_id, package, price, buyer_fee, commission, days, requirements)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
    [
      listingId,
      u.id,
      l.seller_id,
      convId,
      pkgName,
      pkg.price,
      Math.round(pkg.price * BUYER_FEE),
      Math.round(pkg.price * COMMISSION),
      pkg.days,
      requirements.trim().slice(0, 2000),
    ],
  );
  return o.id;
}

type OrderRow = {
  id: number;
  buyer_id: number;
  seller_id: number;
  status: string;
  price: number;
  buyer_fee: number;
  commission: number;
  conversation_id: number | null;
  listing_id: number;
};

export async function getOrder(u: User, id: number) {
  const o = await one<OrderRow & Record<string, unknown>>(
    `
    SELECT o.*, l.title AS listing_title, l.category, b.name AS buyer_name, b.color AS buyer_color, s.name AS seller_name, s.color AS seller_color,
           (SELECT row_to_json(r) FROM (SELECT rating, body FROM reviews WHERE order_id = o.id) r) AS review
    FROM orders o JOIN listings l ON l.id = o.listing_id JOIN users b ON b.id = o.buyer_id JOIN users s ON s.id = o.seller_id WHERE o.id = $1`,
    [id],
  );
  if (!o) throw new HttpError(404, "Order not found.");
  if (u.role !== "admin" && o.buyer_id !== u.id && o.seller_id !== u.id)
    throw new HttpError(403, "That order isn't yours.");
  const ledger = await q("SELECT kind, amount, note, created_at FROM ledger WHERE order_id = $1 ORDER BY id", [id]);
  return { ...o, review: typeof o.review === "string" ? JSON.parse(o.review as string) : o.review, ledger };
}

export async function listOrders(u: User, as: "buyer" | "seller" | "all") {
  const all = as === "all" && u.role === "admin";
  const where = all
    ? "o.status <> 'awaiting_payment'"
    : as === "seller"
      ? "o.seller_id = $1 AND o.status <> 'awaiting_payment'"
      : "o.buyer_id = $1";
  return q(
    `
    SELECT o.id, o.status, o.package, o.price, o.buyer_fee, o.days, o.created_at, o.paid_at, o.delivered_at, l.id AS listing_id, l.title AS listing_title, l.category,
           b.name AS buyer_name, b.color AS buyer_color, s.name AS seller_name, s.color AS seller_color
    FROM orders o JOIN listings l ON l.id = o.listing_id JOIN users b ON b.id = o.buyer_id JOIN users s ON s.id = o.seller_id
    WHERE ${where}
    ORDER BY o.created_at DESC LIMIT 100`,
    all ? [] : [u.id],
  );
}

async function note(o: OrderRow, sender: number, text: string) {
  if (o.conversation_id) {
    await q("INSERT INTO messages (conversation_id, sender_id, body, kind) VALUES ($1,$2,$3,'event')", [
      o.conversation_id,
      sender,
      text,
    ]);
    await q("UPDATE conversations SET updated_at = now() WHERE id = $1", [o.conversation_id]);
  }
}

/** Every change to an order goes through here, so the escrow rules live in one place. */
export async function orderAction(
  u: User,
  id: number,
  action: string,
  payload: { note?: string; reason?: string; rating?: number; body?: string; resolution?: "refund" | "release" } = {},
) {
  const o = await one<OrderRow>(
    "SELECT id, buyer_id, seller_id, status, price, buyer_fee, commission, conversation_id, listing_id FROM orders WHERE id = $1",
    [id],
  );
  if (!o) throw new HttpError(404, "Order not found.");
  const isBuyer = o.buyer_id === u.id;
  const isSeller = o.seller_id === u.id;
  const isAdmin = u.role === "admin";
  const need = (ok: boolean, msg: string) => {
    if (!ok) throw new HttpError(409, msg);
  };
  const held = o.price + o.buyer_fee;
  const net = o.price - o.commission;

  switch (action) {
    case "pay": {
      need(isBuyer, "Only the buyer can pay.");
      need(o.status === "awaiting_payment", "This order is already paid.");
      await q("UPDATE orders SET status = 'in_progress', paid_at = now() WHERE id = $1", [id]);
      await q(
        "INSERT INTO ledger (order_id, user_id, kind, amount, note) VALUES ($1,$2,'hold',$3,'Buyer paid into escrow (demo card)')",
        [id, u.id, held],
      );
      await note(
        o,
        u.id,
        `Order #${id} placed. J$${held.toLocaleString("en-US")} is held safely until the work is approved.`,
      );
      break;
    }
    case "deliver": {
      need(isSeller, "Only the seller can deliver.");
      need(o.status === "in_progress", "This order isn't in progress.");
      const text = (payload.note || "").trim();
      if (text.length < 5) throw new HttpError(400, "Add a short delivery note for the buyer.");
      await q("UPDATE orders SET status = 'delivered', delivery_note = $2, delivered_at = now() WHERE id = $1", [
        id,
        text,
      ]);
      await note(o, u.id, `Delivered: ${text}`);
      break;
    }
    case "revision": {
      need(isBuyer, "Only the buyer can ask for changes.");
      need(o.status === "delivered", "You can ask for changes once it's delivered.");
      const text = (payload.note || "").trim();
      if (text.length < 5) throw new HttpError(400, "Say what you'd like changed.");
      await q("UPDATE orders SET status = 'in_progress' WHERE id = $1", [id]);
      await note(o, u.id, `Asked for changes: ${text}`);
      break;
    }
    case "approve": {
      need(isBuyer, "Only the buyer can approve the work.");
      need(o.status === "delivered", "You can approve once it's delivered.");
      await release(o, net, "Buyer approved the delivery");
      await note(o, u.id, `Approved. J$${net.toLocaleString("en-US")} released to the seller.`);
      break;
    }
    case "cancel": {
      need(isBuyer || isSeller || isAdmin, "That order isn't yours.");
      need(
        o.status === "awaiting_payment" || o.status === "in_progress",
        "Delivered orders can't be cancelled. Open a dispute instead.",
      );
      if (o.status === "in_progress")
        await refund(o, held, isSeller ? "Seller cancelled" : "Buyer cancelled before delivery");
      else await q("UPDATE orders SET status = 'cancelled', closed_at = now() WHERE id = $1", [id]);
      await note(
        o,
        u.id,
        o.status === "in_progress"
          ? `Order cancelled. J$${held.toLocaleString("en-US")} refunded to the buyer.`
          : "Order cancelled before payment.",
      );
      break;
    }
    case "dispute": {
      need(isBuyer || isSeller, "Only the buyer or seller can open a dispute.");
      need(o.status === "in_progress" || o.status === "delivered", "This order can't be disputed now.");
      const reason = (payload.reason || "").trim();
      if (reason.length < 10) throw new HttpError(400, "Explain the problem in a sentence or two.");
      await q("UPDATE orders SET status = 'disputed', dispute_reason = $2 WHERE id = $1", [id, reason]);
      await note(o, u.id, `Dispute opened: ${reason}. Skillyard will review it and the money stays held.`);
      break;
    }
    case "resolve": {
      need(isAdmin, "Only Skillyard admins resolve disputes.");
      need(o.status === "disputed", "This order isn't in dispute.");
      const text =
        (payload.note || "").trim() ||
        (payload.resolution === "refund" ? "Refunded after review." : "Released after review.");
      if (payload.resolution === "refund") await refund(o, held, `Dispute resolved: ${text}`);
      else if (payload.resolution === "release") await release(o, net, `Dispute resolved: ${text}`);
      else throw new HttpError(400, "Choose refund or release.");
      await q("UPDATE orders SET resolution = $2 WHERE id = $1", [id, `${payload.resolution}: ${text}`]);
      await note(
        o,
        u.id,
        `Skillyard resolved the dispute: ${payload.resolution === "refund" ? "buyer refunded" : "payment released to the seller"}. ${text}`,
      );
      break;
    }
    case "review": {
      need(isBuyer, "Only the buyer can review.");
      need(o.status === "completed", "You can review once the order is complete.");
      const rating = Math.round(Number(payload.rating));
      if (!(rating >= 1 && rating <= 5)) throw new HttpError(400, "Pick 1 to 5 stars.");
      const text = (payload.body || "").trim();
      if (text.length < 5) throw new HttpError(400, "Write a few words about it.");
      await q(
        "INSERT INTO reviews (order_id, listing_id, buyer_id, rating, body) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (order_id) DO UPDATE SET rating = EXCLUDED.rating, body = EXCLUDED.body",
        [id, o.listing_id, u.id, rating, text.slice(0, 1000)],
      );
      break;
    }
    default:
      throw new HttpError(400, "Unknown action.");
  }
}

async function release(o: OrderRow, net: number, why: string) {
  await q("UPDATE orders SET status = 'completed', closed_at = now() WHERE id = $1", [o.id]);
  await q("UPDATE users SET wallet = wallet + $2 WHERE id = $1", [o.seller_id, net]);
  await q("INSERT INTO ledger (order_id, user_id, kind, amount, note) VALUES ($1,$2,'release',$3,$4)", [
    o.id,
    o.seller_id,
    net,
    why,
  ]);
  await q("INSERT INTO ledger (order_id, user_id, kind, amount, note) VALUES ($1,NULL,'fee',$2,'Platform fees')", [
    o.id,
    o.buyer_fee + o.commission,
  ]);
}

async function refund(o: OrderRow, held: number, why: string) {
  await q("UPDATE orders SET status = $2, closed_at = now() WHERE id = $1", [
    o.id,
    why.startsWith("Dispute") ? "refunded" : "cancelled",
  ]);
  await q("INSERT INTO ledger (order_id, user_id, kind, amount, note) VALUES ($1,$2,'refund',$3,$4)", [
    o.id,
    o.buyer_id,
    held,
    why,
  ]);
}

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
