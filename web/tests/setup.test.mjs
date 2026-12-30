// First-run database setup: race-safe, seeds once, and skipped once the schema version is recorded.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { schemaIsCurrent, setUpDatabase } from "../src/lib/setup.ts";
import { SCHEMA, SCHEMA_VERSION } from "../src/lib/schema.ts";

const seed = async (r) => {
  await r("INSERT INTO users (id, name, email, password_hash) VALUES (1, 'A', 'a@skillyard.demo', 'x')");
};

describe("first-run database setup", () => {
  it("lets only one of two instances that start together seed, and records the version", async () => {
    const pg = new PGlite();
    const run = async (text, params = []) => (await pg.query(text, params)).rows;
    let seeds = 0;
    const counted = async (r) => {
      seeds += 1;
      await seed(r);
    };
    const opts = { version: SCHEMA_VERSION, upgrade: async () => {} };
    await Promise.all([setUpDatabase(run, SCHEMA, counted, opts), setUpDatabase(run, SCHEMA, counted, opts)]);
    assert.equal(seeds, 1);
    assert.equal(await schemaIsCurrent(run, SCHEMA_VERSION), true);
  });

  it("runs no schema statements on a database that is already current", async () => {
    const pg = new PGlite();
    const statements = [];
    const run = async (text, params = []) => {
      statements.push(text);
      return (await pg.query(text, params)).rows;
    };
    await setUpDatabase(run, SCHEMA, seed, { version: SCHEMA_VERSION });
    statements.length = 0;
    assert.equal(await setUpDatabase(run, SCHEMA, seed, { version: SCHEMA_VERSION }), false);
    assert.ok(!statements.some((s) => s.includes("CREATE")));
  });
});
