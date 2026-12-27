// Exercises the real route handlers against the app's built-in in-memory database
// (PGlite, used whenever DATABASE_URL is unset), seeded with the demo marketplace.
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";

delete process.env.DATABASE_URL;

const { POST: login } = await import("../src/app/api/auth/login/route.ts");
const { POST: demo } = await import("../src/app/api/auth/demo/route.ts");
const { GET: me } = await import("../src/app/api/me/route.ts");
const listings = await import("../src/app/api/listings/route.ts");
const orders = await import("../src/app/api/orders/route.ts");
const order = await import("../src/app/api/orders/[id]/route.ts");

const req = (path, { token, body } = {}) =>
  new Request(`http://localhost${path}`, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
const params = (id) => ({ params: Promise.resolve({ id: String(id) }) });

async function signIn(role) {
  const res = await demo(req("/api/auth/demo", { body: { role } }));
  assert.equal(res.status, 200);
  return (await res.json()).token;
}

describe("API routes", () => {
  let buyer;
  let seller;
  let sellerId;
  before(async () => {
    buyer = await signIn("buyer");
    seller = await signIn("seller");
    sellerId = (await (await me(req("/api/me", { token: seller }))).json()).user.id;
  });

  it("signs in with email and password", async () => {
    let res = await login(req("/api/auth/login", { body: { email: "Maya@Skillyard.demo", password: "demo1234" } }));
    assert.equal(res.status, 200);
    assert.match(res.headers.get("set-cookie"), /^sy_session=.+HttpOnly/);
    res = await login(req("/api/auth/login", { body: { email: "maya@skillyard.demo", password: "wrong" } }));
    assert.equal(res.status, 401);
  });

  it("refuses an unknown demo role and anonymous order lists", async () => {
    assert.equal((await demo(req("/api/auth/demo", { body: { role: "boss" } }))).status, 400);
    assert.equal((await orders.GET(req("/api/orders", { token: "bad.token" }))).status, 401);
  });

  it("searches active listings by category with parsed packages", async () => {
    const res = await listings.GET(req("/api/listings?category=design"));
    const { listings: list } = await res.json();
    assert.ok(list.length > 0);
    for (const l of list) {
      assert.equal(l.category, "design");
      assert.equal(typeof l.packages.basic.price, "number");
    }
  });

  it("validates new listings", async () => {
    let res = await listings.POST(req("/api/listings", { token: buyer, body: { title: "A buyer listing" } }));
    assert.equal(res.status, 403);
    res = await listings.POST(
      req("/api/listings", { token: seller, body: { title: "Short", description: "x", category: "design" } }),
    );
    assert.equal(res.status, 400);
    assert.equal((await res.json()).error, "Give the listing a title of at least 10 characters.");
    const pkg = (price) => ({ price, days: 3, features: ["  One  ", "", "Two"] });
    res = await listings.POST(
      req("/api/listings", {
        token: seller,
        body: {
          title: "Logo refresh for small shops",
          description: "A clean new logo with three concepts and two rounds of changes.",
          category: "design",
          packages: { basic: pkg(400), standard: pkg(9000), premium: pkg(15000) },
        },
      }),
    );
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /at least J\$500/);
  });

  it("runs an order through escrow: pay, deliver, approve, review", async () => {
    const { listings: list } = await (await listings.GET(req("/api/listings"))).json();
    const gig = list.find((l) => l.seller_id === sellerId);
    assert.ok(gig, "the demo seller has a live listing");
    const price = gig.packages.standard.price;

    let res = await orders.POST(
      req("/api/orders", {
        token: buyer,
        body: { listingId: gig.id, package: "standard", requirements: "Logo for my shop" },
      }),
    );
    assert.equal(res.status, 200);
    const { id } = await res.json();
    const act = (token, body) => order.POST(req(`/api/orders/${id}`, { token, body }), params(id));

    res = await act(seller, { action: "pay" });
    assert.equal(res.status, 409);

    res = await act(buyer, { action: "pay" });
    let o = (await res.json()).order;
    assert.equal(o.status, "in_progress");
    assert.equal(o.buyer_fee, Math.round(price * 0.05));
    assert.deepEqual(
      o.ledger.map((l) => [l.kind, l.amount]),
      [["hold", price + Math.round(price * 0.05)]],
    );

    res = await act(seller, { action: "deliver", note: "ok" });
    assert.equal(res.status, 400);
    res = await act(seller, { action: "deliver", note: "Here are the final files." });
    assert.equal((await res.json()).order.status, "delivered");

    const walletBefore = (await (await me(req("/api/me", { token: seller }))).json()).user.wallet;
    res = await act(buyer, { action: "approve" });
    o = (await res.json()).order;
    assert.equal(o.status, "completed");
    const net = price - Math.round(price * 0.1);
    assert.deepEqual(
      o.ledger.map((l) => l.kind),
      ["hold", "release", "fee"],
    );
    assert.equal(o.ledger[1].amount, net);
    const walletAfter = (await (await me(req("/api/me", { token: seller }))).json()).user.wallet;
    assert.equal(walletAfter - walletBefore, net);

    res = await act(buyer, { action: "review", rating: 9, body: "Great" });
    assert.equal(res.status, 400);
    res = await act(buyer, { action: "review", rating: 5, body: "Quick and friendly." });
    assert.deepEqual((await res.json()).order.review, { rating: 5, body: "Quick and friendly." });
  });

  it("stops sellers ordering their own service", async () => {
    const { listings: list } = await (await listings.GET(req("/api/listings"))).json();
    const gig = list.find((l) => l.seller_id === sellerId);
    const res = await orders.POST(req("/api/orders", { token: seller, body: { listingId: gig.id, package: "basic" } }));
    assert.equal(res.status, 400);
    assert.equal((await res.json()).error, "You can't order your own service.");
  });

  it("turns sign-in off (503, no cookie) on a deployed server with no SESSION_SECRET", async () => {
    const saved = { VERCEL: process.env.VERCEL, SESSION_SECRET: process.env.SESSION_SECRET };
    process.env.VERCEL = "1";
    delete process.env.SESSION_SECRET;
    try {
      const res = await demo(req("/api/auth/demo", { body: { role: "buyer" } }));
      assert.equal(res.status, 503);
      assert.equal(res.headers.get("set-cookie"), null);
      assert.doesNotMatch((await res.json()).error, /SESSION_SECRET/);
      assert.equal((await me(req("/api/me", { token: buyer }))).status, 503, "old tokens are not trusted either");
    } finally {
      for (const [k, v] of Object.entries(saved)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });
});
