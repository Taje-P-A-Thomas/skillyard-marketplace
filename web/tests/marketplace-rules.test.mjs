// Escrow races, the sandboxed demo admin, search filters, data export, sign-in limits and demo
// upkeep, through the real route handlers and the in-memory database (PGlite).
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

delete process.env.DATABASE_URL;
delete process.env.ADMIN_EMAILS;

const { POST: login } = await import("../src/app/api/auth/login/route.ts");
const { POST: signup } = await import("../src/app/api/auth/signup/route.ts");
const { POST: demo } = await import("../src/app/api/auth/demo/route.ts");
const listings = await import("../src/app/api/listings/route.ts");
const orders = await import("../src/app/api/orders/route.ts");
const order = await import("../src/app/api/orders/[id]/route.ts");
const admin = await import("../src/app/api/admin/route.ts");
const adminUser = await import("../src/app/api/admin/users/[id]/route.ts");
const listing = await import("../src/app/api/listings/[id]/route.ts");
const conversation = await import("../src/app/api/conversations/[id]/route.ts");
const withdraw = await import("../src/app/api/seller/withdraw/route.ts");
const exporter = await import("../src/app/api/export/route.ts");
const { q, runner } = await import("../src/lib/db.ts");
const { tidyDemo, checkDemoRoom, DEMO_DAILY_CAP } = await import("../src/lib/demo.ts");

const req = (path, { token, body, ip, method } = {}) =>
  new Request(`http://localhost${path}`, {
    method: method ?? (body ? "POST" : "GET"),
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(ip ? { "x-forwarded-for": ip } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
const params = (id) => ({ params: Promise.resolve({ id: String(id) }) });
const signIn = async (role) => (await (await demo(req("/api/auth/demo", { body: { role } }))).json()).token;
const act = (id, token, body) => order.POST(req(`/api/orders/${id}`, { token, body }), params(id));

let ipCounter = 0;
const newIp = () => `198.51.100.${++ipCounter}`;

/** A real (non-demo) member with a listing and an order from another real member. */
async function realMembers() {
  const sellerRes = await signup(
    req("/api/auth/signup", {
      body: { name: "Rhea Real", email: "rhea@example.com", password: "longenough", role: "seller" },
      ip: newIp(),
    }),
  );
  const realSeller = (await sellerRes.json()).token;
  const pkg = (price) => ({ price, days: 3, features: ["One thing"] });
  const made = await listings.POST(
    req("/api/listings", {
      token: realSeller,
      body: {
        title: "Real bakery cake decorating",
        category: "events",
        description: "Custom cake decorating for birthdays and weddings in Kingston.",
        packages: { basic: pkg(5000), standard: pkg(8000), premium: pkg(12000) },
      },
    }),
  );
  const listingId = (await made.json()).id;
  const buyerRes = await signup(
    req("/api/auth/signup", {
      body: { name: "Rob Real", email: "rob@example.com", password: "longenough" },
      ip: newIp(),
    }),
  );
  const realBuyer = (await buyerRes.json()).token;
  const placed = await orders.POST(req("/api/orders", { token: realBuyer, body: { listingId, package: "basic" } }));
  const orderId = (await placed.json()).id;
  await act(orderId, realBuyer, { action: "pay" });
  await act(orderId, realBuyer, { action: "dispute", reason: "The cake never arrived at the party." });
  return { realSeller, realBuyer, listingId, orderId };
}

describe("escrow can't move money twice", () => {
  let buyer;
  let seller;
  let orderId;
  before(async () => {
    buyer = await signIn("buyer");
    seller = await signIn("seller");
    const all = await (await listings.GET(req("/api/listings?q=logo"))).json();
    const gig = all.listings.find((l) => l.seller_name === "Dwayne Campbell") ?? all.listings[0];
    const placed = await orders.POST(
      req("/api/orders", { token: buyer, body: { listingId: gig.id, package: "basic" } }),
    );
    orderId = (await placed.json()).id;
  });

  it("pays, delivers and approves once even when the same step is sent twice at once", async () => {
    const pays = await Promise.all([act(orderId, buyer, { action: "pay" }), act(orderId, buyer, { action: "pay" })]);
    assert.deepEqual(pays.map((r) => r.status).sort(), [200, 409]);
    assert.equal((await act(orderId, seller, { action: "deliver", note: "Here are the files." })).status, 200);
    const [{ wallet: before }] = await q(
      "SELECT wallet FROM users WHERE id = (SELECT seller_id FROM orders WHERE id = $1)",
      [orderId],
    );
    const approvals = await Promise.all([
      act(orderId, buyer, { action: "approve" }),
      act(orderId, buyer, { action: "approve" }),
    ]);
    assert.deepEqual(approvals.map((r) => r.status).sort(), [200, 409]);
    const [{ wallet: after }] = await q(
      "SELECT wallet FROM users WHERE id = (SELECT seller_id FROM orders WHERE id = $1)",
      [orderId],
    );
    const [{ net }] = await q("SELECT price - commission AS net FROM orders WHERE id = $1", [orderId]);
    assert.equal(after - before, net, "paid to the seller exactly once");
    const kinds = (await q("SELECT kind FROM ledger WHERE order_id = $1 ORDER BY id", [orderId])).map((r) => r.kind);
    assert.deepEqual(
      kinds,
      ["hold", "release", "fee"].sort((a, b) => kinds.indexOf(a) - kinds.indexOf(b)),
    );
    assert.equal(kinds.length, 3);
  });

  it("pays a wallet out once when withdraw is tapped twice", async () => {
    const both = await Promise.all([
      withdraw.POST(req("/api/seller/withdraw", { token: seller, body: {} })),
      withdraw.POST(req("/api/seller/withdraw", { token: seller, body: {} })),
    ]);
    assert.deepEqual(both.map((r) => r.status).sort(), [200, 400]);
    const [{ n }] = await q(
      "SELECT COUNT(*)::int AS n FROM ledger WHERE kind = 'payout' AND user_id = (SELECT id FROM users WHERE email = 'dwayne@skillyard.demo')",
    );
    assert.equal(n, 1);
  });
});

describe("the demo admin is sandboxed", () => {
  let demoAdmin;
  let real;
  before(async () => {
    demoAdmin = await signIn("admin");
    real = await realMembers();
  });
  after(() => delete process.env.ADMIN_EMAILS);

  it("shows real members without their name or email", async () => {
    const d = await (await admin.GET(req("/api/admin", { token: demoAdmin }))).json();
    assert.equal(d.scope, "demo");
    const text = JSON.stringify(d);
    assert.ok(!text.includes("rhea@example.com") && !text.includes("rob@example.com"), "no real emails anywhere");
    const privateParts = JSON.stringify([d.users, d.disputes, d.orders, d.ledger, d.payouts, d.audit]);
    assert.ok(
      !privateParts.includes("Rhea Real") && !privateParts.includes("Rob Real"),
      "names only on public listings",
    );
    assert.ok(text.includes("maya@skillyard.demo"), "sample accounts show in full");
    const dispute = d.disputes.find((x) => x.id === real.orderId);
    assert.equal(dispute.actionable, false);
    assert.equal(dispute.dispute_reason, "");
    assert.ok(typeof d.payouts.waiting === "number");
    assert.ok(Array.isArray(d.audit));
  });

  it("can't act on, open or read anything of real members", async () => {
    const [{ id: rheaId }] = await q("SELECT id FROM users WHERE email = 'rhea@example.com'");
    const suspend = await adminUser.POST(
      req(`/api/admin/users/${rheaId}`, { token: demoAdmin, body: { suspended: true } }),
      params(rheaId),
    );
    assert.equal(suspend.status, 403);
    const pause = await listing.PATCH(
      req(`/api/listings/${real.listingId}`, { token: demoAdmin, body: { status: "removed" }, method: "PATCH" }),
      params(real.listingId),
    );
    assert.equal(pause.status, 403);
    assert.equal((await act(real.orderId, demoAdmin, { action: "resolve", resolution: "refund" })).status, 403);
    assert.equal(
      (await order.GET(req(`/api/orders/${real.orderId}`, { token: demoAdmin }), params(real.orderId))).status,
      403,
    );
    const [{ conversation_id }] = await q("SELECT conversation_id FROM orders WHERE id = $1", [real.orderId]);
    assert.equal(
      (
        await conversation.GET(
          req(`/api/conversations/${conversation_id}`, { token: demoAdmin }),
          params(conversation_id),
        )
      ).status,
      403,
    );
  });

  it("can still suspend a sample seller, and it is written to the audit log", async () => {
    const [{ id }] = await q("SELECT id FROM users WHERE email = 'tash@skillyard.demo'");
    const res = await adminUser.POST(
      req(`/api/admin/users/${id}`, { token: demoAdmin, body: { suspended: true } }),
      params(id),
    );
    assert.equal(res.status, 200);
    const d = await (await admin.GET(req("/api/admin", { token: demoAdmin }))).json();
    assert.equal(d.audit[0].action, "Suspended a member");
    assert.equal(d.audit[0].target_id, id);
    await adminUser.POST(req(`/api/admin/users/${id}`, { token: demoAdmin, body: { suspended: false } }), params(id));
  });

  it("gives an ADMIN_EMAILS account the full panel, able to settle real disputes", async () => {
    const res = await signup(
      req("/api/auth/signup", {
        body: { name: "Ops Lead", email: "ops@example.com", password: "longenough" },
        ip: newIp(),
      }),
    );
    const ops = (await res.json()).token;
    assert.equal((await admin.GET(req("/api/admin", { token: ops }))).status, 403);
    process.env.ADMIN_EMAILS = "ops@example.com";
    const d = await (await admin.GET(req("/api/admin", { token: ops }))).json();
    assert.equal(d.scope, "full");
    assert.ok(JSON.stringify(d).includes("rhea@example.com"));
    const settled = await act(real.orderId, ops, {
      action: "resolve",
      resolution: "refund",
      note: "No delivery shown.",
    });
    assert.equal(settled.status, 200);
    assert.equal((await settled.json()).order.status, "refunded");
  });
});

describe("search, export, sign-in limits and demo upkeep", () => {
  it("filters by price, rating and delivery time", async () => {
    const all = (await (await listings.GET(req("/api/listings"))).json()).listings;
    const cheap = (await (await listings.GET(req("/api/listings?max=6000&days=3"))).json()).listings;
    assert.ok(cheap.length > 0 && cheap.length < all.length);
    for (const l of cheap) {
      assert.ok(l.packages.basic.price <= 6000);
      assert.ok(l.packages.basic.days <= 3);
    }
    const rated = (await (await listings.GET(req("/api/listings?rating=4.5"))).json()).listings;
    for (const l of rated) assert.ok(l.rating >= 4.5);
    const odd = await listings.GET(req("/api/listings?q=%25&max=abc"));
    assert.equal(odd.status, 200, "a literal % and a bad number are ignored safely");
  });

  it("exports only the member's own data", async () => {
    const res = await exporter.GET(req("/api/export", { token: await signIn("buyer") }));
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-disposition"), /skillyard-my-data-/);
    const d = JSON.parse(await res.text());
    assert.equal(d.profile.email, "maya@skillyard.demo");
    assert.ok(!("password_hash" in d.profile));
    assert.ok(d.orders.length > 0);
    assert.ok(d.orders.every((o) => o.my_side === "buyer" || o.my_side === "seller"));
    assert.ok(!JSON.stringify(d).includes("rhea@example.com"));
  });

  it("pauses an address after ten wrong passwords and refuses .demo sign-ups", async () => {
    const ip = "203.0.113.9";
    for (let i = 0; i < 10; i++)
      assert.equal(
        (await login(req("/api/auth/login", { body: { email: "maya@skillyard.demo", password: "x" }, ip }))).status,
        401,
      );
    const blocked = await login(
      req("/api/auth/login", { body: { email: "maya@skillyard.demo", password: "demo1234" }, ip }),
    );
    assert.equal(blocked.status, 429);
    const taken = await signup(
      req("/api/auth/signup", {
        body: { name: "Fake Demo", email: "me@skillyard.demo", password: "longenough" },
        ip: newIp(),
      }),
    );
    assert.equal(taken.status, 400);
  });

  it("expires unpaid orders, restores sample listings and caps demo accounts", async () => {
    const run = await runner();
    const [o] = await q(
      "INSERT INTO orders (listing_id, buyer_id, seller_id, package, price, buyer_fee, commission, days, created_at) SELECT id, (SELECT id FROM users WHERE email = 'maya@skillyard.demo'), seller_id, 'basic', 1000, 50, 100, 2, now() - interval '2 days' FROM listings LIMIT 1 RETURNING id",
    );
    const [l] = await q(
      "SELECT id FROM listings WHERE seller_id = (SELECT id FROM users WHERE email = 'nadine@skillyard.demo') LIMIT 1",
    );
    await q("UPDATE listings SET status = 'paused', status_changed_at = now() - interval '2 hours' WHERE id = $1", [
      l.id,
    ]);
    await q("DELETE FROM app_jobs WHERE name = 'demo_tidy'");
    assert.equal(await tidyDemo(run), true);
    assert.equal((await q("SELECT status FROM orders WHERE id = $1", [o.id]))[0].status, "cancelled");
    assert.equal((await q("SELECT status FROM listings WHERE id = $1", [l.id]))[0].status, "active");

    const [maya] = await q("SELECT id FROM users WHERE email = 'maya@skillyard.demo'");
    await q(
      `INSERT INTO orders (listing_id, buyer_id, seller_id, package, price, buyer_fee, commission, days)
       SELECT l.id, $1, l.seller_id, 'basic', 1000, 50, 100, 2 FROM listings l, generate_series(1, ${DEMO_DAILY_CAP.orders}) LIMIT ${DEMO_DAILY_CAP.orders}`,
      [maya.id],
    );
    await assert.rejects(checkDemoRoom(run, { id: maya.id, demo: true }, "orders"), /Sign up free/);
    await checkDemoRoom(run, { id: maya.id, demo: false }, "orders");
  });
});
