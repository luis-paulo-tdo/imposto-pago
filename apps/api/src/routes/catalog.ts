import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { Db } from "../db/client.js";
import {
  createCategory,
  deleteCategory,
  listActiveCategories,
  listCategoryUsage,
  listMerchantNames,
  renameCategory,
} from "../services/catalog.js";
import { NOT_FOUND, sendDomainError } from "../services/errors.js";

const idParams = z.object({ id: z.uuid() });
const listQuery = z.object({ usage: z.literal("true").optional() });

/** Categorias (leitura na spec 002; criar, renomear e apagar na spec 005) e estabelecimentos. */
export async function catalogRoutes(app: FastifyInstance, opts: { db: Db }): Promise<void> {
  const { db } = opts;

  app.get("/api/categories", async (req, reply) => {
    const query = listQuery.safeParse(req.query);
    if (!query.success) {
      return reply.code(400).send({ error: "invalid_filter" });
    }
    return query.data.usage ? listCategoryUsage(db) : listActiveCategories(db);
  });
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

  app.delete("/api/categories/:id", { preHandler: app.requirePerson }, async (req, reply) => {
    const params = idParams.safeParse(req.params);
    try {
      if (!params.success) {
        throw NOT_FOUND;
      }
      await deleteCategory(db, params.data.id);
      return reply.code(204).send();
    } catch (err) {
      return sendDomainError(reply, err);
    }
  });
}
