import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  checkPassword,
  hashPassword,
  readPayToken,
  readToken,
  SessionSecretError,
  sessionSecret,
  signPayToken,
  signToken,
} from "../src/lib/password.ts";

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

describe("pay-link tokens", () => {
  it("pay one order for 30 minutes and are never a session", () => {
    const t = signPayToken(7, 42);
    assert.equal(readPayToken(t, 42), 7);
    assert.equal(readPayToken(t, 43), null, "only that order");
    assert.equal(readToken(t), null, "not a sign-in");
    assert.equal(readPayToken(signToken({ uid: 7, exp: Date.now() + 1000 }), 42), null, "a session is not a pay link");
    assert.equal(readPayToken(signPayToken(7, 42, Date.now() - 31 * 60 * 1000), 42), null, "expired");
  });
});

describe("session secret", () => {
  it("uses SESSION_SECRET when it is set", () => {
    assert.equal(sessionSecret({ SESSION_SECRET: "abc", VERCEL: "1" }), "abc");
    assert.equal(sessionSecret({ SESSION_SECRET: "abc", NODE_ENV: "production" }), "abc");
    assert.equal(sessionSecret({ SESSION_SECRET: "abc" }), "abc");
  });

  it("falls back to a dev-only key on a developer's machine and in tests", () => {
    assert.equal(typeof sessionSecret({}), "string");
    assert.ok(sessionSecret({ NODE_ENV: "development" }).length > 0);
    assert.ok(sessionSecret({ NODE_ENV: "test" }).length > 0);
  });

  it("fails closed on a deployed server with no secret", () => {
    for (const env of [{ VERCEL: "1" }, { NODE_ENV: "production" }, { VERCEL: "1", SESSION_SECRET: "   " }]) {
      assert.throws(() => sessionSecret(env), SessionSecretError);
    }
  });

  it("has no minimum length, so an existing short secret keeps sign-in working", () => {
    assert.equal(sessionSecret({ VERCEL: "1", SESSION_SECRET: "short" }), "short");
  });

  it("gives visitors a message that names no server settings", () => {
    const err = new SessionSecretError("SESSION_SECRET is not set");
    assert.doesNotMatch(err.publicMessage, /SESSION_SECRET/);
  });
});
