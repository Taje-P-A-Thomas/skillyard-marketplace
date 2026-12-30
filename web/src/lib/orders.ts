import { HttpError, type User } from "./auth";
import { openConversation } from "./conversations";
import { one, q, runner } from "./db";
import { checkDemoRoom } from "./demo";
import { fundEscrow, moveOrder, refund, release, type OrderMoney } from "./escrow";
import { logAdmin } from "./audit";
import { getListing, type PackageName } from "./market";
import { DEMO_RATE_TEXT, isPaypalOrderId, usdCentsForJmd, usdValue } from "./paypal";
import { paypalReady, verifyPaypalOrder } from "./paypalVerify";
import { adminScope, assertMayModerate, shownName } from "./scope";

// Orders and their life cycle. The money moves live in escrow.ts.

export const BUYER_FEE = 0.05; // service fee the buyer pays on top
export const COMMISSION = 0.1; // platform's cut from the seller on release

export async function createOrder(u: User, listingId: number, pkgName: PackageName, requirements: string) {
  if (u.role === "admin") throw new HttpError(400, "Admins can't place orders.");
  const l = await getListing(listingId);
  if (!l || l.status !== "active") throw new HttpError(404, "This service isn't available right now.");
  if (l.seller_id === u.id) throw new HttpError(400, "You can't order your own service.");
  const pkg = l.packages[pkgName];
  if (!pkg) throw new HttpError(400, "Pick a package.");
  await checkDemoRoom(await runner(), u, "orders");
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

type OrderRow = OrderMoney & {
  status: string;
  conversation_id: number | null;
  listing_id: number;
  paypal_order_id: string | null;
  buyer_email: string;
  seller_email: string;
};

/** The order's parties and money, or 404. */
async function loadOrder(id: number) {
  const o = await one<OrderRow>(
    `SELECT o.id, o.buyer_id, o.seller_id, o.status, o.price, o.buyer_fee, o.commission, o.conversation_id,
            o.listing_id, o.paypal_order_id, b.email AS buyer_email, s.email AS seller_email
     FROM orders o JOIN users b ON b.id = o.buyer_id JOIN users s ON s.id = o.seller_id WHERE o.id = $1`,
    [id],
  );
  if (!o) throw new HttpError(404, "Order not found.");
  return o;
}

/** Throws unless `u` is the order's buyer or seller, or an admin allowed to see it. */
function assertParty(u: User, o: Pick<OrderRow, "buyer_id" | "seller_id" | "buyer_email" | "seller_email">) {
  if (o.buyer_id === u.id || o.seller_id === u.id) return;
  const scope = adminScope(u);
  if (!scope) throw new HttpError(403, "That order isn't yours.");
  assertMayModerate(scope, [{ email: o.buyer_email }, { email: o.seller_email }]);
}

export async function getOrder(u: User, id: number) {
  assertParty(u, await loadOrder(id));
  const o = await one<OrderRow & Record<string, unknown>>(
    `
    SELECT o.*, l.title AS listing_title, l.category, b.name AS buyer_name, b.color AS buyer_color, s.name AS seller_name, s.color AS seller_color,
           (SELECT row_to_json(r) FROM (SELECT rating, body FROM reviews WHERE order_id = o.id) r) AS review
    FROM orders o JOIN listings l ON l.id = o.listing_id JOIN users b ON b.id = o.buyer_id JOIN users s ON s.id = o.seller_id WHERE o.id = $1`,
    [id],
  );
  const ledger = await q("SELECT kind, amount, note, created_at FROM ledger WHERE order_id = $1 ORDER BY id", [id]);
  return {
    ...o!,
    review: typeof o!.review === "string" ? JSON.parse(o!.review as string) : o!.review,
    ledger,
    // What the PayPal test checkout charges for this order, in US dollars at the demo rate.
    usd_total: usdValue(usdCentsForJmd(o!.price + o!.buyer_fee)),
  };
}

export async function listOrders(u: User, as: "buyer" | "seller" | "all") {
  const scope = as === "all" ? adminScope(u) : null;
  const where = scope
    ? "o.status <> 'awaiting_payment'"
    : as === "seller"
      ? "o.seller_id = $1 AND o.status <> 'awaiting_payment'"
      : "o.buyer_id = $1";
  const rows = await q<Record<string, unknown> & { buyer_id: number; seller_id: number }>(
    `
    SELECT o.id, o.status, o.package, o.price, o.buyer_fee, o.days, o.created_at, o.paid_at, o.delivered_at, l.id AS listing_id, l.title AS listing_title, l.category,
           o.buyer_id, o.seller_id, b.name AS buyer_name, b.email AS buyer_email, b.color AS buyer_color,
           s.name AS seller_name, s.email AS seller_email, s.color AS seller_color
    FROM orders o JOIN listings l ON l.id = o.listing_id JOIN users b ON b.id = o.buyer_id JOIN users s ON s.id = o.seller_id
    WHERE ${where}
    ORDER BY o.created_at DESC LIMIT 100`,
    scope ? [] : [u.id],
  );
  return rows.map(({ buyer_email, seller_email, ...r }) => ({
    ...r,
    buyer_name: scope
      ? shownName(scope, { id: r.buyer_id, name: String(r.buyer_name), email: String(buyer_email) })
      : r.buyer_name,
    seller_name: scope
      ? shownName(scope, { id: r.seller_id, name: String(r.seller_name), email: String(seller_email) })
      : r.seller_name,
  }));
}

/** Writes an event line into the order's chat, so both sides see what happened. */
async function note(o: Pick<OrderRow, "conversation_id">, sender: number, text: string) {
  if (!o.conversation_id) return;
  await q("INSERT INTO messages (conversation_id, sender_id, body, kind) VALUES ($1,$2,$3,'event')", [
    o.conversation_id,
    sender,
    text,
  ]);
  await q("UPDATE conversations SET updated_at = now() WHERE id = $1", [o.conversation_id]);
}

export type ActionPayload = {
  note?: string;
  reason?: string;
  rating?: number;
  body?: string;
  resolution?: "refund" | "release";
  method?: string;
  paypalOrderId?: string;
};

const jmd = (n: number) => `J$${n.toLocaleString("en-US")}`;

/** Every change to an order goes through here, so the escrow rules live in one place. */
export async function orderAction(u: User, id: number, action: string, payload: ActionPayload = {}) {
  const o = await loadOrder(id);
  const isBuyer = o.buyer_id === u.id;
  const isSeller = o.seller_id === u.id;
  const scope = adminScope(u);
  const need = (ok: boolean, msg: string) => {
    if (!ok) throw new HttpError(409, msg);
  };

  switch (action) {
    case "pay":
      return pay(u, o, payload);
    case "deliver": {
      need(isSeller, "Only the seller can deliver.");
      need(o.status === "in_progress", "This order isn't in progress.");
      const text = (payload.note || "").trim().slice(0, 2000);
      if (text.length < 5) throw new HttpError(400, "Add a short delivery note for the buyer.");
      await moveOrder(id, ["in_progress"], "delivered", "delivery_note = $4, delivered_at = now()", [text]);
      return note(o, u.id, `Delivered: ${text}`);
    }
    case "revision": {
      need(isBuyer, "Only the buyer can ask for changes.");
      need(o.status === "delivered", "You can ask for changes once it's delivered.");
      const text = (payload.note || "").trim().slice(0, 2000);
      if (text.length < 5) throw new HttpError(400, "Say what you'd like changed.");
      await moveOrder(id, ["delivered"], "in_progress");
      return note(o, u.id, `Asked for changes: ${text}`);
    }
    case "approve": {
      need(isBuyer, "Only the buyer can approve the work.");
      need(o.status === "delivered", "You can approve once it's delivered.");
      const net = await release(o, ["delivered"], "Buyer approved the delivery");
      return note(o, u.id, `Approved. ${jmd(net)} released to the seller.`);
    }
    case "cancel": {
      if (!isBuyer && !isSeller) {
        need(Boolean(scope), "That order isn't yours.");
        assertMayModerate(scope!, [{ email: o.buyer_email }, { email: o.seller_email }]);
      }
      need(
        o.status === "awaiting_payment" || o.status === "in_progress",
        "Delivered orders can't be cancelled. Open a dispute instead.",
      );
      if (o.status === "awaiting_payment") {
        await moveOrder(id, ["awaiting_payment"], "cancelled", "closed_at = now()");
        return note(o, u.id, "Order cancelled before payment.");
      }
      const held = await refund(
        o,
        ["in_progress"],
        "cancelled",
        isSeller ? "Seller cancelled" : "Buyer cancelled before delivery",
      );
      if (!isBuyer && !isSeller) await logAdmin(u, "Cancelled and refunded order", "order", id);
      return note(o, u.id, `Order cancelled. ${jmd(held)} refunded to the buyer.`);
    }
    case "dispute": {
      need(isBuyer || isSeller, "Only the buyer or seller can open a dispute.");
      need(o.status === "in_progress" || o.status === "delivered", "This order can't be disputed now.");
      const reason = (payload.reason || "").trim().slice(0, 1000);
      if (reason.length < 10) throw new HttpError(400, "Explain the problem in a sentence or two.");
      await moveOrder(id, ["in_progress", "delivered"], "disputed", "dispute_reason = $4", [reason]);
      return note(o, u.id, `Dispute opened: ${reason}. Skillyard will review it and the money stays held.`);
    }
    case "resolve":
      return resolve(u, o, payload);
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
      return;
    }
    default:
      throw new HttpError(400, "Unknown action.");
  }
}

/**
 * Pays an order into escrow with a demo card, or with a PayPal sandbox order that the server
 * checks with PayPal first. Idempotent for PayPal: sending the same PayPal payment again for
 * the order it already paid is answered as done, not as an error.
 */
async function pay(u: User, o: OrderRow, payload: ActionPayload) {
  if (o.buyer_id !== u.id) throw new HttpError(409, "Only the buyer can pay.");
  const paypal = payload.method === "paypal";
  const paypalId = paypal ? (payload.paypalOrderId ?? "") : null;
  if (paypal && !isPaypalOrderId(paypalId!)) throw new HttpError(400, "That isn't a PayPal order.");
  if (paypal && o.paypal_order_id === paypalId && o.status !== "awaiting_payment") return; // a repeat
  if (o.status !== "awaiting_payment") throw new HttpError(409, "This order is already paid.");
  let how = "demo card";
  if (paypal) {
    if (!paypalReady()) throw new HttpError(409, "PayPal test checkout isn't set up on this server.");
    const used = await one("SELECT id FROM orders WHERE paypal_order_id = $1", [paypalId]);
    if (used) throw new HttpError(409, "That PayPal payment has already been used for an order.");
    const cents = usdCentsForJmd(o.price + o.buyer_fee);
    const check = await verifyPaypalOrder(paypalId!, cents);
    if (!check.ok) {
      console.error(`PayPal check for order ${o.id} could not pass (${check.status}): ${check.reason}`);
      if (check.status === "unverified")
        throw new HttpError(503, "We couldn't confirm the PayPal payment yet. Try again in a minute.");
      throw new HttpError(402, "PayPal didn't confirm a payment for this order's total.");
    }
    how = `PayPal sandbox order ${paypalId}, US$${usdValue(cents)} at ${DEMO_RATE_TEXT.toLowerCase()}`;
  }
  const funded = await fundEscrow(o, u.id, `Buyer paid into escrow (${how})`, paypalId);
  if (!funded) {
    // A simultaneous request paid it first; fine if it was this same PayPal payment.
    const now = await loadOrder(o.id);
    if (paypal && now.paypal_order_id === paypalId) return;
    throw new HttpError(409, "This order is already paid.");
  }
  await note(
    o,
    u.id,
    `Order #${o.id} placed. ${jmd(o.price + o.buyer_fee)} is held safely until the work is approved.`,
  );
}

/** An admin settles a dispute: refund the buyer, or release the money to the seller. */
async function resolve(u: User, o: OrderRow, payload: ActionPayload) {
  const scope = adminScope(u);
  if (!scope) throw new HttpError(409, "Only Skillyard admins resolve disputes.");
  assertMayModerate(scope, [{ email: o.buyer_email }, { email: o.seller_email }]);
  if (o.status !== "disputed") throw new HttpError(409, "This order isn't in dispute.");
  if (payload.resolution !== "refund" && payload.resolution !== "release")
    throw new HttpError(400, "Choose refund or release.");
  const text =
    (payload.note || "").trim().slice(0, 1000) ||
    (payload.resolution === "refund" ? "Refunded after review." : "Released after review.");
  if (payload.resolution === "refund") await refund(o, ["disputed"], "refunded", `Dispute resolved: ${text}`);
  else await release(o, ["disputed"], `Dispute resolved: ${text}`);
  await q("UPDATE orders SET resolution = $2 WHERE id = $1", [o.id, `${payload.resolution}: ${text}`]);
  await logAdmin(u, payload.resolution === "refund" ? "Refunded a dispute" : "Released a dispute", "order", o.id, text);
  await note(
    o,
    u.id,
    `Skillyard resolved the dispute: ${payload.resolution === "refund" ? "buyer refunded" : "payment released to the seller"}. ${text}`,
  );
}
