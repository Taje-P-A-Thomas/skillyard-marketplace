import { hashPassword } from "./password";
import { LISTINGS, REVIEWS, SELLERS } from "./seed-data";

export { SCHEMA, SCHEMA_VERSION } from "./schema";

type Runner = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

const HOUR = 3600000;
const DAY = 24 * HOUR;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

/** Multi-row insert with explicit ids, so the whole seed runs in a handful of queries (fast on a cold start). */
async function insertMany(run: Runner, table: string, cols: string[], rows: unknown[][]) {
  if (!rows.length) return;
  const params: unknown[] = [];
  const values = rows
    .map(
      (r) =>
        "(" +
        r
          .map((v) => {
            params.push(v);
            return "$" + params.length;
          })
          .join(",") +
        ")",
    )
    .join(",");
  await run(`INSERT INTO ${table} (${cols.join(",")}) VALUES ${values}`, params);
}

export async function seed(run: Runner) {
  // Only one cold start gets to seed, even if two start at the same moment.
  const claimed = await run(
    "INSERT INTO meta (key, value) VALUES ('seeded', now()::text) ON CONFLICT DO NOTHING RETURNING key",
  );
  if (!claimed.length) return;

  const pw = hashPassword("demo1234");
  const users: unknown[][] = [];
  let uid = 0;
  const addUser = (u: {
    name: string;
    email: string;
    role: string;
    headline?: string;
    location?: string;
    color?: string;
    wallet?: number;
  }) => {
    uid++;
    users.push([
      uid,
      u.name,
      u.email,
      pw,
      u.role,
      u.headline || "",
      u.location || "Kingston",
      u.color || "#0F766E",
      u.wallet || 0,
      ago((30 + ((uid * 37) % 380)) * DAY),
    ]);
    return uid;
  };

  const sellerIds = SELLERS.map((s, i) => addUser({ ...s, role: "seller", wallet: 18000 + ((i * 7919) % 60000) }));
  const maya = addUser({
    name: "Maya Johnson",
    email: "maya@skillyard.demo",
    role: "buyer",
    location: "Kingston",
    color: "#9333EA",
  });
  const jordan = addUser({
    name: "Jordan Lewis",
    email: "jordan@skillyard.demo",
    role: "buyer",
    location: "Montego Bay",
    color: "#0891B2",
  });
  const buyers = [maya, jordan];
  for (const [name, color] of [
    ["Chris Morgan", "#EA580C"],
    ["Alicia Grant", "#16A34A"],
    ["Omar Bailey", "#4F46E5"],
    ["Simone Hall", "#BE185D"],
  ]) {
    buyers.push(addUser({ name, email: name.split(" ")[0].toLowerCase() + "@buyers.demo", role: "buyer", color }));
  }
  addUser({
    name: "Skillyard Admin",
    email: "admin@skillyard.demo",
    role: "admin",
    headline: "Trust and safety",
    color: "#111827",
  });

  const listings = LISTINGS.map((l, i) => [
    i + 1,
    sellerIds[l.seller],
    l.title,
    l.category,
    l.description,
    JSON.stringify(l.packages),
    ago((20 + i * 11) * DAY),
  ]);
  const listingId = (i: number) => i + 1;

  const orders: unknown[][] = [];
  const reviews: unknown[][] = [];
  const ledger: unknown[][] = [];
  const convs: unknown[][] = [];
  const msgs: unknown[][] = [];
  let oid = 0;
  let k = 0;

  // Past, completed orders with reviews give every listing a track record.
  LISTINGS.forEach((l, i) => {
    const count = 2 + (i % 3);
    for (let j = 0; j < count; j++) {
      const pkgName = (["basic", "standard", "premium"] as const)[(i + j) % 3];
      const pkg = l.packages[pkgName];
      const buyer = buyers[(i + j) % buyers.length];
      const d = 10 + ((i * 7 + j * 13) % 120);
      oid++;
      orders.push([
        oid,
        listingId(i),
        buyer,
        sellerIds[l.seller],
        null,
        pkgName,
        pkg.price,
        Math.round(pkg.price * 0.05),
        Math.round(pkg.price * 0.1),
        pkg.days,
        "See chat for details",
        "All done, files attached.",
        "completed",
        "",
        ago(d * DAY),
        ago(d * DAY),
        ago((d - 2) * DAY),
        ago((d - 3) * DAY),
      ]);
      reviews.push([
        listingId(i) * 100 + j,
        oid,
        listingId(i),
        buyer,
        (k + j) % 6 === 4 ? 4 : 5,
        REVIEWS[k % REVIEWS.length],
        ago((d - 4) * DAY),
      ]);
      ledger.push([oid, buyer, "hold", Math.round(pkg.price * 1.05), "Buyer paid into escrow", ago(d * DAY)]);
      ledger.push([
        oid,
        sellerIds[l.seller],
        "release",
        Math.round(pkg.price * 0.9),
        "Released to seller",
        ago((d - 3) * DAY),
      ]);
      ledger.push([oid, null, "fee", Math.round(pkg.price * 0.15), "Platform fees", ago((d - 3) * DAY)]);
      k++;
    }
  });

  // Live orders for the demo accounts: one delivered waiting on Maya, one in progress, one disputed for the admin.
  let cid = 0;
  const live = (
    listing: number,
    buyer: number,
    pkgName: "basic" | "standard" | "premium",
    status: string,
    hours: number,
    req: string,
    note = "",
    reason = "",
  ) => {
    const l = LISTINGS[listing];
    const pkg = l.packages[pkgName];
    cid++;
    oid++;
    convs.push([cid, listingId(listing), buyer, sellerIds[l.seller], ago(3 * HOUR)]);
    orders.push([
      oid,
      listingId(listing),
      buyer,
      sellerIds[l.seller],
      cid,
      pkgName,
      pkg.price,
      Math.round(pkg.price * 0.05),
      Math.round(pkg.price * 0.1),
      pkg.days,
      req,
      note,
      status,
      reason,
      ago(hours * HOUR),
      ago(hours * HOUR),
      status === "delivered" || status === "disputed" ? ago(3 * HOUR) : null,
      null,
    ]);
    ledger.push([oid, buyer, "hold", Math.round(pkg.price * 1.05), "Buyer paid into escrow", ago(hours * HOUR)]);
    return cid;
  };
  const say = (conv: number, who: number, body: string, hours: number) =>
    msgs.push([conv, who, body, ago(hours * HOUR)]);

  const a = live(
    0,
    maya,
    "standard",
    "delivered",
    70,
    "Business name is Blue Lagoon Smoothies. I like teal and coral, fun but clean.",
    "Here are your 3 logo concepts, the colour palette and all files. Let me know which one you love!",
  );
  say(a, maya, "Hi Dwayne! Can you do a smoothie bar logo, teal and coral?", 72);
  say(a, sellerIds[0], "Definitely! Sounds fun. What's the business called?", 71);
  say(a, maya, "Blue Lagoon Smoothies. I just placed the order for the Standard package.", 70);
  say(a, sellerIds[0], "Got it, starting today. You'll see sketches tomorrow.", 69);
  say(a, sellerIds[0], "Delivered! Three concepts are in the order. Tell me which one you like best.", 3);

  const b = live(
    5,
    maya,
    "standard",
    "in_progress",
    30,
    "My son is in fifth form and struggling with algebra and graphs. Weekday evenings work best.",
  );
  say(b, sellerIds[3], "Hi Maya, first session Tuesday at 6 PM on Zoom?", 28);
  say(b, maya, "Perfect, thank you!", 27);

  const c = live(
    7,
    jordan,
    "basic",
    "disputed",
    200,
    "One-page site for my car rental business, with a contact form.",
    "Site is live, link sent in chat.",
    "The contact form doesn't send emails and the site isn't mobile friendly as promised.",
  );
  say(c, jordan, "The form is broken and it looks off on my phone.", 20);
  say(c, sellerIds[5], "The form works on my side, maybe check spam?", 19);

  // An open inquiry with no order yet, for Dwayne's inbox.
  cid++;
  convs.push([cid, listingId(1), jordan, sellerIds[0], ago(2 * HOUR)]);
  say(cid, jordan, "Hey! Do you do church anniversary flyers? Need it by Friday.", 2);

  await insertMany(
    run,
    "users",
    ["id", "name", "email", "password_hash", "role", "headline", "location", "color", "wallet", "created_at"],
    users,
  );
  await insertMany(
    run,
    "listings",
    ["id", "seller_id", "title", "category", "description", "packages", "created_at"],
    listings,
  );
  await insertMany(run, "conversations", ["id", "listing_id", "buyer_id", "seller_id", "updated_at"], convs);
  await insertMany(
    run,
    "orders",
    [
      "id",
      "listing_id",
      "buyer_id",
      "seller_id",
      "conversation_id",
      "package",
      "price",
      "buyer_fee",
      "commission",
      "days",
      "requirements",
      "delivery_note",
      "status",
      "dispute_reason",
      "created_at",
      "paid_at",
      "delivered_at",
      "closed_at",
    ],
    orders,
  );
  await insertMany(
    run,
    "reviews",
    ["id", "order_id", "listing_id", "buyer_id", "rating", "body", "created_at"],
    reviews,
  );
  await insertMany(run, "ledger", ["order_id", "user_id", "kind", "amount", "note", "created_at"], ledger);
  await insertMany(run, "messages", ["conversation_id", "sender_id", "body", "created_at"], msgs);
  for (const t of ["users", "listings", "conversations", "orders", "reviews"]) {
    await run(`SELECT setval(pg_get_serial_sequence('${t}', 'id'), (SELECT MAX(id) FROM ${t}))`);
  }
}
