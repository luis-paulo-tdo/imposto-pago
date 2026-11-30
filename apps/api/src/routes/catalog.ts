import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { Db } from "../db/client.js";
import {
  createCategory,
  listActiveCategories,
  listMerchantNames,
  renameCategory,
} from "../services/catalog.js";
import { NOT_FOUND, sendDomainError } from "../services/errors.js";

const idParams = z.object({ id: z.uuid() });

/** Categorias (leitura na spec 002; criar, renomear e apagar na spec 005) e estabelecimentos. */
export async function catalogRoutes(app: FastifyInstance, opts: { db: Db }): Promise<void> {
  const { db } = opts;

  app.get("/api/categories", async () => listActiveCategories(db));
  app.get("/api/merchants", async () => listMerchantNames(db));

  app.post("/api/categories", { preHandler: app.requirePerson }, async (req, reply) => {
    try {
      return reply.code(201).send(await createCategory(db, req.body));
    } catch (err) {
      return sendDomainError(reply, err);
    }
  });

  app.put("/api/categories/:id", { preHandler: app.requirePerson }, async (req, reply) => {
    const params = idParams.safeParse(req.params);
    try {
      if (!params.success) {
        throw NOT_FOUND;
      }
      return await renameCategory(db, params.data.id, req.body);
    } catch (err) {
      return sendDomainError(reply, err);
    }
  });
}
