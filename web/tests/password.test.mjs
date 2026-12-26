import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkPassword, hashPassword, readToken, signToken } from "../src/lib/password.ts";

describe("password hashing", () => {
  it("stores a salted scrypt hash, never the password", () => {
    const stored = hashPassword("demo1234");
    assert.match(stored, /^[0-9a-f]{32}:[0-9a-f]{64}$/);
    assert.ok(!stored.includes("demo1234"));
    assert.notEqual(hashPassword("demo1234"), stored, "each hash gets its own salt");
  });

  it("accepts the right password and rejects others", () => {
    const stored = hashPassword("correct horse");
    assert.equal(checkPassword("correct horse", stored), true);
    assert.equal(checkPassword("Correct horse", stored), false);
    assert.equal(checkPassword("", stored), false);
  });

  it("rejects malformed stored values such as invited placeholders", () => {
    assert.equal(checkPassword("anything", "invited"), false);
    assert.equal(checkPassword("anything", ""), false);
    assert.equal(checkPassword("anything", "abcd:"), false);
  });
});

describe("session tokens", () => {
  const future = () => Date.now() + 60_000;

  it("round-trips a signed payload", () => {
    const token = signToken({ uid: 7, exp: future() });
    assert.equal(token.split(".").length, 2);
    assert.equal(readToken(token)?.uid, 7);
  });

  it("rejects tampered, expired and missing tokens", () => {
    const token = signToken({ uid: 7, exp: future() });
    const [body, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ uid: 1, exp: future() })).toString("base64url");
    assert.equal(readToken(`${forged}.${sig}`), null);
    assert.equal(readToken(`${body}.${sig.slice(0, -2)}xx`), null);
    assert.equal(readToken(signToken({ uid: 7, exp: Date.now() - 1 })), null);
    assert.equal(readToken(undefined), null);
    assert.equal(readToken(""), null);
    assert.equal(readToken("no-dot"), null);
  });

  it("rejects payloads without a numeric user id", () => {
    assert.equal(readToken(signToken({ uid: "7", exp: future() })), null);
  });
});
