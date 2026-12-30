// The PayPal test checkout through the real route handlers and the in-memory database (PGlite).
// PayPal itself is replaced by a stand-in for fetch, so no network call is made.
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";

delete process.env.DATABASE_URL;
delete process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;
delete process.env.PAYPAL_CLIENT_SECRET;

const { POST: demo } = await import("../src/app/api/auth/demo/route.ts");
const { GET: me } = await import("../src/app/api/me/route.ts");
const listings = await import("../src/app/api/listings/route.ts");
const orders = await import("../src/app/api/orders/route.ts");
const order = await import("../src/app/api/orders/[id]/route.ts");
const config = await import("../src/app/api/paypal/route.ts");
const payLink = await import("../src/app/api/orders/[id]/pay-link/route.ts");
const payPage = await import("../src/app/api/orders/[id]/paypal/route.ts");

const req = (path, { token, body } = {}) =>
  new Request(`http://localhost${path}`, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
const params = (id) => ({ params: Promise.resolve({ id: String(id) }) });
const signIn = async (role) => (await (await demo(req("/api/auth/demo", { body: { role } }))).json()).token;

// PayPal's sandbox, as the server sees it: the orders it knows about and what each one paid.
const paypal = new Map();
let paypalDown = false;
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  const u = String(url);
  if (!u.startsWith("https://api-m.sandbox.paypal.com/")) return realFetch(url, init);
  if (paypalDown) throw new TypeError("fetch failed");
  if (u.endsWith("/v1/oauth2/token")) return Response.json({ access_token: "tok" });
  const id = decodeURIComponent(u.split("/").pop());
  const value = paypal.get(id);
  if (!value) return new Response("", { status: 404 });
  return Response.json({
    id,
    status: "COMPLETED",
    purchase_units: [{ amount: { currency_code: "USD", value }, payments: { captures: [{ status: "COMPLETED" }] } }],
  });
};
after(() => {
  globalThis.fetch = realFetch;
});

const setUp = () => {
  process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID = "test-client";
  process.env.PAYPAL_CLIENT_SECRET = "test-secret";
};
const tearDown = () => {
  delete process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;
  delete process.env.PAYPAL_CLIENT_SECRET;
};

describe("PayPal test checkout", () => {
  let buyer;
  let seller;
  let gig;
  const newOrder = async () => {
    const res = await orders.POST(
      req("/api/orders", {
        token: buyer,
        body: { listingId: gig.id, package: "standard", requirements: "Logo please" },
      }),
    );
    return (await res.json()).id;
  };
  const getOrder = async (id) =>
    (await (await order.GET(req(`/api/orders/${id}`, { token: buyer }), params(id))).json()).order;
  const payPaypal = (id, paypalOrderId, token = buyer) =>
    order.POST(
      req(`/api/orders/${id}`, { token, body: { action: "pay", method: "paypal", paypalOrderId } }),
      params(id),
    );

  before(async () => {
    buyer = await signIn("buyer");
    seller = await signIn("seller");
    const sellerId = (await (await me(req("/api/me", { token: seller }))).json()).user.id;
    const { listings: list } = await (await listings.GET(req("/api/listings"))).json();
    gig = list.find((l) => l.seller_id === sellerId);
  });
  beforeEach(() => {
    paypalDown = false;
    setUp();
  });
  after(tearDown);

  it("is off without the client ID and secret, and the demo card still pays", async () => {
    tearDown();
    assert.deepEqual(await (await config.GET()).json(), {
      enabled: false,
      clientId: null,
      rate: 155,
      rateText: "Demo rate: US$1 = J$155",
      sandbox: true,
    });
    process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID = "test-client";
    assert.equal((await (await config.GET()).json()).enabled, false, "the secret is needed too");
    const id = await newOrder();
    assert.equal((await payPaypal(id, "5O190127TN364715T")).status, 409);
    const res = await order.POST(
      req(`/api/orders/${id}`, { token: buyer, body: { action: "pay", method: "visa" } }),
      params(id),
    );
    const o = (await res.json()).order;
    assert.equal(o.status, "in_progress");
    assert.equal(o.paypal_order_id, null);
    assert.equal(o.ledger[0].note, "Buyer paid into escrow (demo card)");
  });

  it("is on with both set, and shows the US dollar total", async () => {
    assert.equal((await (await config.GET()).json()).clientId, "test-client");
    const o = await getOrder(await newOrder());
    assert.equal(o.usd_total, (Math.max(1, Math.round(((o.price + o.buyer_fee) * 100) / 155)) / 100).toFixed(2));
  });

  it("funds escrow only after PayPal confirms the exact US dollar total, once per PayPal order", async () => {
    const id = await newOrder();
    const o = await getOrder(id);
    const held = o.price + o.buyer_fee;

    assert.equal((await payPaypal(id, "../../v1/oauth2")).status, 400);
    assert.equal((await payPaypal(id, "UNKNOWN0000001")).status, 402, "PayPal has no such order");

    paypal.set("WRONGAMOUNT0001", "1.00");
    assert.equal((await payPaypal(id, "WRONGAMOUNT0001")).status, 402);

    paypal.set("GOODORDER000001", o.usd_total);
    paypalDown = true;
    assert.equal((await payPaypal(id, "GOODORDER000001")).status, 503, "can't ask PayPal: nothing funded");
    assert.equal((await getOrder(id)).status, "awaiting_payment");
    paypalDown = false;

    assert.equal((await payPaypal(id, "GOODORDER000001", seller)).status, 409, "only the buyer pays");

    const res = await payPaypal(id, "GOODORDER000001");
    assert.equal(res.status, 200);
    const paid = (await res.json()).order;
    assert.equal(paid.status, "in_progress");
    assert.equal(paid.paypal_order_id, "GOODORDER000001");
    assert.deepEqual(
      paid.ledger.map((l) => [l.kind, l.amount]),
      [["hold", held]],
    );
    assert.match(paid.ledger[0].note, /PayPal sandbox order GOODORDER000001, US\$\d+\.\d\d at demo rate/);

    // A repeat of the same payment (PayPal's approval, a reload, the phone app re-checking) is fine and funds nothing new.
    const repeat = await payPaypal(id, "GOODORDER000001");
    assert.equal(repeat.status, 200, "the same payment again is answered as done");
    assert.equal((await repeat.json()).order.ledger.length, 1, "still one hold");
    paypal.set("SECONDORDER0001", paypal.get("GOODORDER000001"));
    assert.equal((await payPaypal(id, "SECONDORDER0001")).status, 409, "already paid");
    const other = await newOrder();
    const again = await payPaypal(other, "GOODORDER000001");
    assert.equal(again.status, 409);
    assert.match((await again.json()).error, /already been used/);
    assert.equal((await getOrder(other)).status, "awaiting_payment");
  });

  it("gives the phone app a pay link that pays one order and is not a sign-in", async () => {
    const id = await newOrder();
    const other = await newOrder();
    assert.equal(
      (await payLink.POST(req(`/api/orders/${id}/pay-link`, { token: seller, body: {} }), params(id))).status,
      403,
    );
    const res = await payLink.POST(req(`/api/orders/${id}/pay-link`, { token: buyer, body: {} }), params(id));
    assert.equal(res.status, 200);
    const url = new URL((await res.json()).url);
    assert.equal(url.pathname, `/pay/${id}`);
    const t = url.searchParams.get("t");
    assert.ok(t);

    // The link token opens this order's PayPal page, and nothing else.
    let page = await payPage.GET(req(`/api/orders/${id}/paypal?t=${encodeURIComponent(t)}`), params(id));
    assert.equal(page.status, 200);
    assert.equal((await page.json()).order.id, id);
    page = await payPage.GET(req(`/api/orders/${other}/paypal?t=${encodeURIComponent(t)}`), params(other));
    assert.equal(page.status, 401);
    assert.equal((await (await me(req("/api/me", { token: t }))).json()).user, null, "a pay link is never a session");
    assert.equal((await orders.GET(req("/api/orders", { token: t }))).status, 401);

    const { usd_total } = await getOrder(id);
    paypal.set("PHONEORDER00001", usd_total);
    const paid = await payPage.POST(
      req(`/api/orders/${id}/paypal`, { body: { t, paypalOrderId: "PHONEORDER00001" } }),
      params(id),
    );
    assert.equal(paid.status, 200);
    assert.equal((await paid.json()).order.status, "in_progress");
    assert.equal(
      (await payLink.POST(req(`/api/orders/${id}/pay-link`, { token: buyer, body: {} }), params(id))).status,
      409,
      "no pay link for a paid order",
    );
  });
});
