import { loadEnv } from "../env.js";
import { runMigrations } from "./migrate.js";

const env = loadEnv();
await runMigrations(env.databaseUrl);
console.log("Migrações aplicadas.");
