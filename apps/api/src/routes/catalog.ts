import type { FastifyInstance } from "fastify";
import type { Db } from "../db/client.js";
import { listActiveCategories, listMerchantNames } from "../services/catalog.js";

/** Leituras de apoio ao formulário de compra (spec 002). Criar/editar categorias é da spec 005. */
export async function catalogRoutes(app: FastifyInstance, opts: { db: Db }): Promise<void> {
  app.get("/api/categories", async () => listActiveCategories(opts.db));
  app.get("/api/merchants", async () => listMerchantNames(opts.db));
}
