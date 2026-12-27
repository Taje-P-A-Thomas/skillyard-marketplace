import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  capturedOrderId,
  isPaypalEnabled,
  isPaypalOrderId,
  JMD_PER_USD,
  paypalOrder,
  paypalSdkUrl,
  usdCentsForJmd,
  usdValue,
} from "../src/lib/paypal.ts";
import {
  orderMatches,
  paypalApiBase,
  paypalCredentials,
  paypalReady,
  verifyPaypalOrder,
} from "../src/lib/paypalVerify.ts";

const ID = "5O190127TN364715T";
const env = { NEXT_PUBLIC_PAYPAL_CLIENT_ID: "client", PAYPAL_CLIENT_SECRET: "secret" };
const order = (over = {}) => ({
  id: ID,
  status: "COMPLETED",
  purchase_units: [
    { amount: { currency_code: "USD", value: "81.29" }, payments: { captures: [{ status: "COMPLETED" }] } },
  ],
  ...over,
});

// A stand-in for fetch that answers the token call, then the order call, and records both.
function fakeFetch(orderAnswer, tokenAnswer = () => Response.json({ access_token: "tok" })) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    if (String(url).endsWith("/v1/oauth2/token")) return tokenAnswer();
    return orderAnswer();
  };
  return { fn, calls };
}

describe("PayPal helpers", () => {
  it("is only offered with a client ID", () => {
    assert.equal(isPaypalEnabled(undefined), false);
    assert.equal(isPaypalEnabled("  "), false);
    assert.equal(isPaypalEnabled("abc"), true);
    assert.equal(paypalSdkUrl("a b"), "https://www.paypal.com/sdk/js?client-id=a%20b&currency=USD&intent=capture");
  });

  it("charges US dollars at the fixed demo rate, to the cent", () => {
    assert.equal(JMD_PER_USD, 155);
    assert.equal(usdCentsForJmd(12600), 8129); // J$12,600 = US$81.29
    assert.equal(usdCentsForJmd(155), 100);
    assert.equal(usdCentsForJmd(0), 1, "never asks PayPal for nothing");
    assert.equal(usdValue(8129), "81.29");
    assert.equal(usdValue(100), "1.00");
  });

  it("builds a one-unit USD order and trims the description", () => {
    const o = paypalOrder("x".repeat(200), 8129);
    assert.equal(o.intent, "CAPTURE");
    assert.equal(o.purchase_units.length, 1);
    assert.deepEqual(o.purchase_units[0].amount, { currency_code: "USD", value: "81.29" });
    assert.equal(o.purchase_units[0].description.length, 127);
  });

  it("only counts completed captures and real-looking order ids", () => {
    assert.equal(capturedOrderId({ status: "COMPLETED", id: ID }), ID);
    assert.equal(capturedOrderId({ status: "APPROVED", id: ID }), null);
    assert.equal(capturedOrderId(null), null);
    assert.equal(isPaypalOrderId(ID), true);
    for (const bad of ["", "short", "has space 12345", "../../v1/x", 12345678, null])
      assert.equal(isPaypalOrderId(bad), false);
  });
});

describe("PayPal server check", () => {
  it("uses the sandbox unless PAYPAL_ENV is live", () => {
    assert.equal(paypalApiBase({}), "https://api-m.sandbox.paypal.com");
    assert.equal(paypalApiBase({ PAYPAL_ENV: "Live" }), "https://api-m.paypal.com");
  });

  it("needs both a client ID and a secret", () => {
    assert.equal(paypalCredentials({}), null);
    assert.equal(paypalReady({ NEXT_PUBLIC_PAYPAL_CLIENT_ID: "pub" }), false);
    assert.deepEqual(paypalCredentials(env), { clientId: "client", secret: "secret" });
    assert.equal(paypalReady(env), true);
  });

  it("an order matches only when completed, in USD, for exactly the total", () => {
    assert.equal(orderMatches(order(), ID, 8129), null);
    assert.match(orderMatches(order(), ID, 8130), /amount/);
    assert.match(orderMatches(order({ id: "OTHER1234" }), ID, 8129), /order id/);
    assert.match(orderMatches(order({ status: "APPROVED" }), ID, 8129), /APPROVED/);
    const jmd = order();
    jmd.purchase_units[0].amount.currency_code = "JMD";
    assert.match(orderMatches(jmd, ID, 8129), /USD/);
    const two = order();
    two.purchase_units.push(two.purchase_units[0]);
    assert.match(orderMatches(two, ID, 8129), /one purchase unit/);
    const declined = order();
    declined.purchase_units[0].payments.captures = [{ status: "DECLINED" }];
    assert.match(orderMatches(declined, ID, 8129), /capture/);
  });

  it("verified: signs in with client credentials, then reads the order", async () => {
    const f = fakeFetch(() => Response.json(order()));
    assert.deepEqual(await verifyPaypalOrder(ID, 8129, { env, fetchImpl: f.fn }), { ok: true, status: "verified" });
    assert.equal(f.calls[0].url, "https://api-m.sandbox.paypal.com/v1/oauth2/token");
    assert.equal(f.calls[0].init.headers.authorization, `Basic ${Buffer.from("client:secret").toString("base64")}`);
    assert.equal(f.calls[0].init.body, "grant_type=client_credentials");
    assert.equal(f.calls[1].url, `https://api-m.sandbox.paypal.com/v2/checkout/orders/${ID}`);
    assert.equal(f.calls[1].init.headers.authorization, "Bearer tok");
  });

  it("rejected when PayPal says the order is unknown or pays another total", async () => {
    let f = fakeFetch(() => new Response("", { status: 404 }));
    assert.equal((await verifyPaypalOrder(ID, 8129, { env, fetchImpl: f.fn })).status, "rejected");
    f = fakeFetch(() => Response.json(order()));
    assert.equal((await verifyPaypalOrder(ID, 9999, { env, fetchImpl: f.fn })).status, "rejected");
  });

  it("unverified (nothing funded) when PayPal cannot be asked", async () => {
    const never = fakeFetch(() => assert.fail("PayPal should not be called"));
    assert.equal((await verifyPaypalOrder(ID, 8129, { env: {}, fetchImpl: never.fn })).status, "unverified");
    assert.equal(never.calls.length, 0);
    let f = fakeFetch(
      () => Response.json(order()),
      () => new Response("", { status: 401 }),
    );
    assert.equal((await verifyPaypalOrder(ID, 8129, { env, fetchImpl: f.fn })).status, "unverified");
    f = fakeFetch(() => new Response("", { status: 500 }));
    assert.equal((await verifyPaypalOrder(ID, 8129, { env, fetchImpl: f.fn })).status, "unverified");
    const down = async () => {
      throw new TypeError("fetch failed");
    };
    const r = await verifyPaypalOrder(ID, 8129, { env, fetchImpl: down });
    assert.equal(r.ok, false);
    assert.equal(r.status, "unverified");
  });
});
