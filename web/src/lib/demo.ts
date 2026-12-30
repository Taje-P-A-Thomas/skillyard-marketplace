import type { Runner } from "./setup";

// Upkeep of the shared demo accounts. Every visitor signs in as the same buyer, seller and
// admin, so this keeps the sample marketplace usable for the next visitor:
// - unpaid orders expire after a day (for everyone; a real marketplace does the same);
// - a sample member suspended, or a sample listing paused or removed, during a visit is put
//   back an hour later;
// - listings that visitors add as the demo seller are taken down after a day;
// - each demo account can add only so many orders, listings and messages a day.

/** One-tap demo roles and the account each signs in to. */
export const DEMO_LOGINS: Record<string, string> = {
  buyer: "maya@skillyard.demo",
  seller: "dwayne@skillyard.demo",
  admin: "admin@skillyard.demo",
};

/** Most of each kind of row one demo account can add in a day. */
export const DEMO_DAILY_CAP = { orders: 30, listings: 10, messages: 200 } as const;
export type DemoKind = keyof typeof DEMO_DAILY_CAP;

const DEMO_USERS = `SELECT id FROM users WHERE email ~* '@(skillyard|buyers)\\.demo$'`;

/** Schema version 2 data upgrade: remembers when the sample data ends. Safe to repeat. */
export async function upgradeData(run: Runner) {
  await run("INSERT INTO app_jobs (name, ran_at) VALUES ('demo_baseline', now()) ON CONFLICT (name) DO NOTHING");
}

/**
 * Runs the upkeep above, at most once every ten minutes (on a demo sign-in).
 *
 * @returns true when this call did the upkeep.
 */
export async function tidyDemo(run: Runner): Promise<boolean> {
  const claimed = await run(
    `INSERT INTO app_jobs (name, ran_at) VALUES ('demo_tidy', now())
     ON CONFLICT (name) DO UPDATE SET ran_at = now() WHERE app_jobs.ran_at < now() - interval '10 minutes'
     RETURNING name`,
  );
  if (claimed.length === 0) return false;
  await run(
    `UPDATE orders SET status = 'cancelled', closed_at = now(), resolution = 'Expired unpaid after a day'
     WHERE status = 'awaiting_payment' AND created_at < now() - interval '1 day'`,
  );
  await run(
    `UPDATE users SET suspended = false, suspended_at = NULL
     WHERE suspended AND id IN (${DEMO_USERS}) AND COALESCE(suspended_at, 'epoch') < now() - interval '1 hour'`,
  );
  await run(
    `UPDATE listings SET status = 'active', status_changed_at = now()
     WHERE status <> 'active' AND seller_id IN (${DEMO_USERS})
       AND created_at <= (SELECT ran_at FROM app_jobs WHERE name = 'demo_baseline')
       AND COALESCE(status_changed_at, 'epoch') < now() - interval '1 hour'`,
  );
  await run(
    `UPDATE listings l SET status = 'removed', status_changed_at = now()
     WHERE l.status <> 'removed' AND l.seller_id IN (${DEMO_USERS})
       AND l.created_at > (SELECT ran_at FROM app_jobs WHERE name = 'demo_baseline')
       AND l.created_at < now() - interval '1 day'
       AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.listing_id = l.id
                       AND o.status IN ('awaiting_payment', 'in_progress', 'delivered', 'disputed'))`,
  );
  return true;
}

const COUNT_SQL: Record<DemoKind, string> = {
  orders: "SELECT COUNT(*)::int AS n FROM orders WHERE buyer_id = $1 AND created_at > now() - interval '1 day'",
  listings: "SELECT COUNT(*)::int AS n FROM listings WHERE seller_id = $1 AND created_at > now() - interval '1 day'",
  messages: "SELECT COUNT(*)::int AS n FROM messages WHERE sender_id = $1 AND created_at > now() - interval '1 day'",
};

/** The demo account has added its fill of this kind of row for today. */
export class DemoFullError extends Error {
  constructor() {
    super("The demo account has done all it can for today. Sign up free to keep going.");
  }
}

/** Refuses a new row from a demo account once it has added DEMO_DAILY_CAP of that kind today. */
export async function checkDemoRoom(run: Runner, user: { id: number; demo: boolean }, kind: DemoKind) {
  if (!user.demo) return;
  const [row] = (await run(COUNT_SQL[kind], [user.id])) as { n: number }[];
  if ((row?.n ?? 0) >= DEMO_DAILY_CAP[kind]) throw new DemoFullError();
}
