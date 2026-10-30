import { sql } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import type { Db } from "../db/client.js";

/** Rota de saúde: confirma que a API responde e que o banco está acessível. */
export async function healthRoutes(
  app: FastifyInstance,
  opts: { db: Db },
): Promise<void> {
  app.get("/api/health", async (_req, reply) => {
    const time = new Date().toISOString();
    try {
      await opts.db.execute(sql`select 1`);
      return { status: "ok", db: "ok", time };
    } catch {
      reply.code(503);
      return { status: "error", db: "down", time };
    }
  });
}
