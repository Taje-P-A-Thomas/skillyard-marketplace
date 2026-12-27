import { HttpError, type User } from "./auth";
import { openConversation } from "./conversations";
import { one, q } from "./db";
import { DEMO_RATE_TEXT, isPaypalOrderId, usdCentsForJmd, usdValue } from "./paypal";
import { paypalReady, verifyPaypalOrder } from "./paypalVerify";

// Listings, orders and escrow. Conversations and the seller/admin views live in their own
// modules and are re-exported here so routes keep importing from "@/lib/market".
export { getMessages, listConversations, openConversation, sendMessage } from "./conversations";
export { adminLedger, adminOverview, adminUsers, sellerStats, setSuspended, withdraw } from "./admin";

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
  return {
    ...o,
    review: typeof o.review === "string" ? JSON.parse(o.review as string) : o.review,
    ledger,
    // What the PayPal test checkout charges for this order, in US dollars at the demo rate.
    usd_total: usdValue(usdCentsForJmd(o.price + o.buyer_fee)),
  };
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
  payload: {
    note?: string;
    reason?: string;
    rating?: number;
    body?: string;
    resolution?: "refund" | "release";
    method?: string;
    paypalOrderId?: string;
  } = {},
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
      let how = "demo card";
      let paypalId: string | null = null;
      if (payload.method === "paypal") {
        // PayPal test checkout (sandbox): fund the escrow only once PayPal itself confirms
        // a completed payment of exactly this order's total in US dollars.
        if (!paypalReady()) throw new HttpError(409, "PayPal test checkout isn't set up on this server.");
        paypalId = payload.paypalOrderId ?? "";
        if (!isPaypalOrderId(paypalId)) throw new HttpError(400, "That isn't a PayPal order.");
        const used = await one("SELECT id FROM orders WHERE paypal_order_id = $1", [paypalId]);
        if (used) throw new HttpError(409, "That PayPal payment has already been used for an order.");
        const cents = usdCentsForJmd(held);
        const check = await verifyPaypalOrder(paypalId, cents);
        if (!check.ok && check.status === "unverified") {
          console.error(`PayPal check for order ${id} could not run: ${check.reason}`);
          throw new HttpError(503, "We couldn't confirm the PayPal payment yet. Try again in a minute.");
        }
        if (!check.ok) {
          console.error(`PayPal check for order ${id} failed: ${check.reason}`);
          throw new HttpError(402, "PayPal didn't confirm a payment for this order's total.");
        }
        how = `PayPal sandbox order ${paypalId}, US$${usdValue(cents)} at ${DEMO_RATE_TEXT.toLowerCase()}`;
      }
      // Only one request can move the order out of awaiting_payment, and each PayPal order id
      // is stored once (unique index), so the escrow can't be funded twice.
      let paid: { id: number } | null;
      try {
        paid = await one<{ id: number }>(
          "UPDATE orders SET status = 'in_progress', paid_at = now(), paypal_order_id = $2 WHERE id = $1 AND status = 'awaiting_payment' RETURNING id",
          [id, paypalId],
        );
      } catch (e) {
        if ((e as { code?: string }).code === "23505")
          throw new HttpError(409, "That PayPal payment has already been used for an order.");
        throw e;
      }
      need(paid !== null, "This order is already paid.");
      await q("INSERT INTO ledger (order_id, user_id, kind, amount, note) VALUES ($1,$2,'hold',$3,$4)", [
        id,
        u.id,
        held,
        `Buyer paid into escrow (${how})`,
      ]);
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
