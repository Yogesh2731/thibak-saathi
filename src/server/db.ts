import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { SCHEMA } from "./schema";
import { DEMO_PASSWORD } from "./demo-users";
import { seedDemo, updateDemoPassword } from "./seed";

/** The small part of a database we need, so local and hosted Postgres look the same. */
export interface Db {
  query<T>(text: string, params?: unknown[]): Promise<T[]>;
}

interface Connection extends Db {
  /** Runs several statements at once, without parameters. */
  script(text: string): Promise<void>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

/** Hosted Postgres, used when DATABASE_URL is set. */
async function connectHosted(url: string): Promise<Connection> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: url, max: 5 });
  return {
    query: async <T>(text: string, params?: unknown[]) => (await pool.query(text, params)).rows as T[],
    script: async (text) => void (await pool.query(text)),
    async transaction(work) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const result = await work({
          query: async <T>(text: string, params?: unknown[]) => (await client.query(text, params)).rows as T[],
        });
        await client.query("commit");
        return result;
      } catch (error) {
        await client.query("rollback");
        throw error;
      } finally {
        client.release();
      }
    },
  };
}

/** Postgres running inside this app, so nobody has to install a database to try it. */
export async function connectLocal(folder?: string): Promise<Connection> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (folder) mkdirSync(folder, { recursive: true });
  const pg = await PGlite.create(folder);
  return {
    query: async <T>(text: string, params?: unknown[]) => (await pg.query<T>(text, params)).rows,
    script: async (text) => void (await pg.exec(text)),
    transaction: (work) =>
      pg.transaction((tx) =>
        work({ query: async <T>(text: string, params?: unknown[]) => (await tx.query<T>(text, params)).rows }),
      ),
  };
}

/** Two servers may start together. This lock lets only one at a time set up the database. */
const SETUP_LOCK = "select pg_advisory_xact_lock(20270103)";

export async function prepare(db: Connection): Promise<Connection> {
  // Statements sent together run as one transaction, so the lock lasts until the tables are ready.
  await db.script(`${SETUP_LOCK};${SCHEMA}`);
  await db.transaction(async (tx) => {
    await tx.query(SETUP_LOCK);
    const [row] = await tx.query<{ n: number }>("select count(*)::int as n from users");
    if (row!.n === 0) await seedDemo(tx, new Date());
    await updateDemoPassword(tx, DEMO_PASSWORD);
  });
  return db;
}

// Kept on globalThis because the dev server reloads this file, and the local
// database folder can be opened only once.
const store = globalThis as typeof globalThis & { thibakDb?: Promise<Connection> };

export function getDb(): Promise<Connection> {
  if (!store.thibakDb) {
    const url = process.env.DATABASE_URL;
    if (!url && process.env.VERCEL) throw new Error("DATABASE_URL is missing");
    const connection = url ? connectHosted(url) : connectLocal(path.join(process.cwd(), ".data", "postgres"));
    store.thibakDb = connection.then(prepare).catch((error) => {
      store.thibakDb = undefined; // let the next request try again
      throw error;
    });
  }
  return store.thibakDb;
}
