import { resolve } from "node:path";
import { runMigrations } from "../apps/web/src/lib/migrate.js";

const connectionString = process.env["DATABASE_URL"];
if (!connectionString) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const migrationsDir = resolve(import.meta.dirname ?? ".", "../apps/web/db/migrations");

const ran = await runMigrations(connectionString, migrationsDir);
if (ran.length === 0) {
  console.log("No new migrations to apply.");
} else {
  console.log(`Applied ${ran.length} migration(s): ${ran.join(", ")}`);
}
