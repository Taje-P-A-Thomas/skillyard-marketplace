import { HttpError } from "./auth";
import { one, q } from "./db";

// The money moves of the mock escrow. Each one changes the order's status and writes the
// ledger (and the seller's wallet) in a single statement, guarded by the status it expects,
// so a double click or two requests at once can never pay, release or refund twice.

export type OrderMoney = {
  id: number;
  buyer_id: number;
  seller_id: number;
  price: number;
  buyer_fee: number;
  commission: number;
};

/** Said when the order moved on (another tab or person got there first). */
export const MOVED_ON = "This order has already moved on. Refresh to see where it is.";

/** Moves an order between statuses with no money involved. Throws 409 if it was not in `from`. */
export async function moveOrder(id: number, from: string[], to: string, extra = "", params: unknown[] = []) {
  const row = await one(
    `UPDATE orders SET status = $2${extra ? `, ${extra}` : ""} WHERE id = $1 AND status = ANY($3::text[]) RETURNING id`,
    [id, to, from, ...params],
  );
  if (!row) throw new HttpError(409, MOVED_ON);
}

/**
 * Funds the escrow: awaiting_payment -> in_progress, plus the "hold" ledger line.
 * A PayPal order id is stored on the order (unique), so one PayPal payment funds one order.
 *
 * @returns false when the order was not awaiting payment any more.
 */
export async function fundEscrow(o: OrderMoney, payerId: number, note: string, paypalOrderId: string | null) {
  try {
    const rows = await q(
      `WITH paid AS (
         UPDATE orders SET status = 'in_progress', paid_at = now(), paypal_order_id = $2
         WHERE id = $1 AND status = 'awaiting_payment' RETURNING id
       )
       INSERT INTO ledger (order_id, user_id, kind, amount, note)
       SELECT id, $3, 'hold', $4, $5 FROM paid RETURNING id`,
      [o.id, paypalOrderId, payerId, o.price + o.buyer_fee, note],
    );
    return rows.length > 0;
  } catch (e) {
    // Another order already holds this PayPal order id (the unique index said no).
    if ((e as { code?: string }).code === "23505")
      throw new HttpError(409, "That PayPal payment has already been used for an order.");
    throw e;
  }
}

/** Pays the seller (price minus commission) and books Skillyard's fees, from one of `from`. */
export async function release(o: OrderMoney, from: string[], why: string) {
  const net = o.price - o.commission;
  const rows = await q(
    `WITH done AS (
       UPDATE orders SET status = 'completed', closed_at = now() WHERE id = $1 AND status = ANY($2::text[])
       RETURNING id, seller_id
     ), wallet AS (
       UPDATE users SET wallet = wallet + $3 WHERE id = (SELECT seller_id FROM done) RETURNING id
     ), fee AS (
       INSERT INTO ledger (order_id, user_id, kind, amount, note) SELECT id, NULL, 'fee', $5, 'Platform fees' FROM done
       RETURNING id
     )
     INSERT INTO ledger (order_id, user_id, kind, amount, note) SELECT id, seller_id, 'release', $3, $4 FROM done
     RETURNING id`,
    [o.id, from, net, why, o.buyer_fee + o.commission],
  );
  if (!rows.length) throw new HttpError(409, MOVED_ON);
  return net;
}

/** Gives the buyer back everything they paid, from one of `from`. */
export async function refund(o: OrderMoney, from: string[], to: "cancelled" | "refunded", why: string) {
  const held = o.price + o.buyer_fee;
  const rows = await q(
    `WITH back AS (
       UPDATE orders SET status = $3, closed_at = now() WHERE id = $1 AND status = ANY($2::text[])
       RETURNING id, buyer_id
     )
     INSERT INTO ledger (order_id, user_id, kind, amount, note) SELECT id, buyer_id, 'refund', $4, $5 FROM back
     RETURNING id`,
    [o.id, from, to, held, why],
  );
  if (!rows.length) throw new HttpError(409, MOVED_ON);
  return held;
}

/**
 * Pays out a seller's whole wallet (demo payout, no real money). Reads and empties the wallet in
 * one statement, so two taps can't pay the same money out twice.
 *
 * @returns the amount paid out, or 0 when there was nothing to pay.
 */
export async function payOutWallet(userId: number) {
  const [row] = await q<{ amount: number }>(
    `WITH old AS (SELECT id, wallet FROM users WHERE id = $1 AND wallet > 0 FOR UPDATE),
     emptied AS (UPDATE users u SET wallet = 0 FROM old WHERE u.id = old.id RETURNING old.wallet AS amount)
     INSERT INTO ledger (user_id, kind, amount, note)
     SELECT $1, 'payout', amount, 'Withdrawn to bank (demo)' FROM emptied RETURNING amount`,
    [userId],
  );
  return row?.amount ?? 0;
}
