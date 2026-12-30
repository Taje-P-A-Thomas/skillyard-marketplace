type Row = Record<string, unknown>;
export type Runner = (text: string, params?: unknown[]) => Promise<Row[]>;

/**
 * First-run database setup that is safe when several server instances start at once.
 *
 * On Vercel two cold starts can run the schema at the same moment. Postgres's
 * "IF NOT EXISTS" is not safe against that race: the second instance can fail with a
 * duplicate-key or already-exists error for a table, column or index the first one has just
 * made. Those errors mean the thing is there, so they are skipped. Seeding the demo data is
 * guarded by a claim row, so only one instance ever seeds an empty database. Once a schema
 * version is recorded, later starts skip all of this.
 */

/** Postgres error codes that mean "someone else just made this": unique_violation, duplicate_table, duplicate_object, duplicate_column. */
const ALREADY_THERE = new Set(["23505", "42P07", "42710", "42701"]);

export function isAlreadyThere(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && ALREADY_THERE.has(code);
}

export const SETUP_TABLE = `CREATE TABLE IF NOT EXISTS app_setup (
    id INT PRIMARY KEY,
    claimed_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`;

/**
 * Remembers which schema version this database has, so warm databases skip the schema
 * statements entirely. That keeps cold starts fast and means two instances only ever race
 * on the very first start after a schema change.
 */
export const SCHEMA_VERSION_TABLE = `CREATE TABLE IF NOT EXISTS app_schema (
    id INT PRIMARY KEY,
    version INT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`;

/** True when the database already has this schema version (or a newer one). */
export async function schemaIsCurrent(run: Runner, version: number): Promise<boolean> {
  const [reg] = (await run("SELECT to_regclass('app_schema') IS NOT NULL AS ok")) as { ok: boolean }[];
  if (!reg?.ok) return false;
  const [row] = (await run("SELECT version FROM app_schema WHERE id = 1")) as { version: number }[];
  return Boolean(row) && row.version >= version;
}

/** Runs one schema statement, skipping the errors a concurrent instance's identical statement causes. */
async function runSchemaStatement(run: Runner, stmt: string) {
  try {
    await run(stmt);
  } catch (error) {
    if (!isAlreadyThere(error)) throw error;
  }
}

/**
 * Creates the schema, then seeds the demo data if the database is empty and this instance
 * wins the claim. A seed that fails gives the claim back, so the next start can try again.
 *
 * @returns true when this instance seeded the database.
 */
export async function setUpDatabase(
  run: Runner,
  schema: readonly string[],
  seed: (run: Runner) => Promise<void>,
  options: { version?: number; upgrade?: (run: Runner) => Promise<void> } = {},
) {
  const { version, upgrade } = options;
  if (version !== undefined && (await schemaIsCurrent(run, version))) return false;
  for (const stmt of [...schema, SETUP_TABLE, SCHEMA_VERSION_TABLE]) await runSchemaStatement(run, stmt);
  const state = await seedIfEmpty(run, seed);
  // Another instance is still seeding an empty database: leave the upgrade and the version
  // to it (or to the next start), so nothing is written before the sample data exists.
  if (state === "busy") return false;
  if (upgrade) await upgrade(run);
  if (version !== undefined)
    await run(
      `INSERT INTO app_schema (id, version) VALUES (1, $1)
       ON CONFLICT (id) DO UPDATE SET version = GREATEST(app_schema.version, EXCLUDED.version), updated_at = now()`,
      [version],
    );
  return state === "seeded";
}

/** Seeds an empty database once. "busy" means another instance holds the claim right now. */
async function seedIfEmpty(run: Runner, seed: (run: Runner) => Promise<void>): Promise<"seeded" | "present" | "busy"> {
  const [{ n }] = (await run("SELECT COUNT(*)::int AS n FROM users")) as { n: number }[];
  if (n !== 0) return "present";
  const claimed = await run("INSERT INTO app_setup (id) VALUES (1) ON CONFLICT (id) DO NOTHING RETURNING id");
  if (claimed.length === 0) return "busy";
  try {
    await seed(run);
  } catch (error) {
    await run("DELETE FROM app_setup WHERE id = 1");
    throw error;
  }
  return "seeded";
}
