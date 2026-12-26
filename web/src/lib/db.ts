import { neon } from "@neondatabase/serverless";
import { SCHEMA, seed } from "./seed";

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
  for (const stmt of SCHEMA) await run(stmt);
  const [{ n }] = (await run("SELECT COUNT(*)::int AS n FROM users")) as { n: number }[];
  if (n === 0) await seed(run);
  return run;
}

export async function q<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  if (!g.__syRunner)
    g.__syRunner = makeRunner().catch((e) => {
      g.__syRunner = undefined;
      throw e;
    });
  const run = await g.__syRunner;
  return (await run(text, params)) as T[];
}

export async function one<T = Row>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await q<T>(text, params);
  return rows[0] ?? null;
}
