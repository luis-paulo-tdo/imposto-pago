import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildApp } from "./app.js";
import { createDb } from "./db/client.js";
import { runMigrations } from "./db/migrate.js";
import { loadEnv } from "./env.js";

const env = loadEnv();

// Aplica migrações no boot e então sobe o servidor servindo o frontend compilado.
await runMigrations(env.databaseUrl);

const { db } = createDb(env.databaseUrl);
const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../web");
const app = buildApp({ db, webRoot });

await app.listen({ host: "0.0.0.0", port: env.port });
console.log(`Imposto Pago no ar em http://localhost:${env.port}`);
