import { createInterface } from "node:readline/promises";
import { loadEnv } from "../env.js";
import { createDb } from "./client.js";
import { runSeed } from "./seed-run.js";

// Cadastro inicial (spec 001). No Docker: docker compose exec app node dist/db/seed-cli.js
const env = loadEnv();
const { pool, db } = createDb(env.databaseUrl);
const rl = createInterface({ input: process.stdin, output: process.stdout });
let inputClosed = false;
// Sem terminal (ex.: `exec -T` sem entrada), a pergunta nunca seria respondida: trata como fim.
const closed = new Promise<null>((resolve) => {
  rl.on("close", () => {
    inputClosed = true;
    resolve(null);
  });
});

const code = await runSeed(db, process.argv.slice(2), {
  async ask(question) {
    if (inputClosed) {
      return null;
    }
    try {
      return await Promise.race([rl.question(question), closed]);
    } catch {
      return null;
    }
  },
  print(message) {
    console.log(message);
  },
});

rl.close();
await pool.end();
process.exitCode = code;
