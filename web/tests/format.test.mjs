import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { ago, ledgerLabel, money } from "../src/lib/client.ts";

describe("display formatters", () => {
  afterEach(() => mock.timers.reset());

  it("writes ledger labels in sentence case", () => {
    assert.equal(ledgerLabel("hold", "Buyer paid into escrow"), "Hold · Buyer paid into escrow");
    assert.equal(ledgerLabel("release", "released to seller (PayPal)"), "Release · Released to seller (PayPal)");
    assert.equal(ledgerLabel("fee", ""), "Fee");
  });

  it("formats Jamaican dollars", () => {
    assert.equal(money(25000), "J$25,000");
    assert.equal(money(1499.5), "J$1,500");
    assert.equal(money(0), "J$0");
    assert.equal(money(Number.NaN), "J$0");
  });

  it("describes how long ago something happened", () => {
    const now = Date.UTC(2026, 11, 20, 12);
    mock.timers.enable({ apis: ["Date"], now });
    const iso = (ms) => new Date(now - ms).toISOString();
    assert.equal(ago(iso(5_000)), "just now");
    assert.equal(ago(iso(10 * 60_000)), "10 min ago");
    assert.equal(ago(iso(2 * 3_600_000)), "2 h ago");
    assert.equal(ago(iso(9 * 86_400_000)), "9 d ago");
    assert.match(ago(iso(60 * 86_400_000)), /2026/);
  });
});
