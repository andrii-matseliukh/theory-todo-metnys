import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-sqlite";
import { migrate } from "drizzle-orm/node-sqlite/migrator";

const migrationsFolder = fileURLToPath(new URL("../drizzle", import.meta.url));

export function openDb(path: string) {
  const client = new DatabaseSync(path);
  const db = drizzle({ client });
  migrate(db, { migrationsFolder });
  return { db, close: () => client.close() };
}

export type Db = ReturnType<typeof openDb>["db"];
