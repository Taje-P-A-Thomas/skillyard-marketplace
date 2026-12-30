import { neon } from "@neondatabase/serverless";
import { upgradeData } from "./demo";
import { SCHEMA, SCHEMA_VERSION, seed } from "./seed";
import { setUpDatabase } from "./setup";

type Row = Record<string, unknown>;
type Runner = (text: string, params?: unknown[]) => Promise<Row[]>;

/**
 * One tiny query function for two backends:
 * - Neon Postgres over HTTP when DATABASE_URL is set (Vercel)
 * - an in-memory PGlite database otherwise, so the app runs locally with no setup
 */
const g = globalThis as unknown as { __syRunner?: Promise<Runner> };

async function makeRunner(): Promise<Runner> {
  const url = process.env.DATABASE_URL;
  let run: Runner;
  if (url) {
    const sql = neon(url);
    run = async (text, params = []) => (await sql.query(text, params)) as Row[];
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const pg = new PGlite();
    run = async (text, params = []) => (await pg.query<Row>(text, params)).rows;
  }
  // Race-safe first start (two cold starts at once), then skipped once the version is recorded.
  await setUpDatabase(run, SCHEMA, seed, { version: SCHEMA_VERSION, upgrade: upgradeData });
  return run;
}

/** The shared query runner, set up (schema, sample data, upgrades) on first use. */
export async function runner(): Promise<Runner> {
  if (!g.__syRunner)
    g.__syRunner = makeRunner().catch((e) => {
      g.__syRunner = undefined;
      throw e;
    });
  return g.__syRunner;
}

export async function q<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  const run = await runner();
  return (await run(text, params)) as T[];
}

export async function one<T = Row>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await q<T>(text, params);
  return rows[0] ?? null;
}
