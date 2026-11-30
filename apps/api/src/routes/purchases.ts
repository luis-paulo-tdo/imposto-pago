import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import type { Db } from "../db/client.js";
import { JOINT_PAYER, isIsoDate } from "@imposto-pago/shared";
import {
  createPurchase,
  deletePurchase,
  getPurchase,
  listPurchases,
  NOT_FOUND,
  PurchaseError,
  updatePurchase,
} from "../services/purchases.js";

const idParams = z.object({ id: z.uuid() });

const isoDate = z.string().refine(isIsoDate);
/** Filtros da lista de compras (também os da exportação CSV — spec 005, R4). */
export const purchaseListQuery = z
  .object({
    from: isoDate.optional(),
    to: isoDate.optional(),
    person: z.union([z.literal(JOINT_PAYER), z.uuid()]).optional(),
    category: z.uuid().optional(),
    q: z.string().trim().max(100).optional(),
  })
  .refine((f) => !f.from || !f.to || f.from <= f.to);

function sendError(reply: FastifyReply, err: unknown): FastifyReply {
  if (err instanceof PurchaseError) {
    return reply.code(err.status).send(err.body);
  }
  throw err;
}

/** Compras (spec 002). Escrita exige a pessoa atual (`X-Person-Id`). */
export async function purchaseRoutes(app: FastifyInstance, opts: { db: Db }): Promise<void> {
  const { db } = opts;

  app.get("/api/purchases", async (req, reply) => {
    const query = purchaseListQuery.safeParse(req.query);
    if (!query.success) {
      return reply.code(400).send({ error: "invalid_filter" });
    }
    const { q, ...rest } = query.data;
    try {
      return await listPurchases(db, { ...rest, q: q || undefined });
    } catch (err) {
      return sendError(reply, err);
    }
  });

  app.get("/api/purchases/:id", async (req, reply) => {
    const params = idParams.safeParse(req.params);
    if (!params.success) {
      return reply.code(404).send({ error: "not_found" });
    }
    try {
      const purchase = await getPurchase(db, params.data.id);
      if (!purchase) {
        return reply.code(404).send({ error: "not_found" });
      }
      return purchase;
    } catch (err) {
      return sendError(reply, err);
    }
  });

  app.post("/api/purchases", { preHandler: app.requirePerson }, async (req, reply) => {
    try {
      const purchase = await createPurchase(db, req.body, req.person!.id);
      return reply.code(201).send(purchase);
    } catch (err) {
      return sendError(reply, err);
    }
  });

  app.put("/api/purchases/:id", { preHandler: app.requirePerson }, async (req, reply) => {
    const params = idParams.safeParse(req.params);
    try {
      if (!params.success) {
        throw NOT_FOUND;
      }
      return await updatePurchase(db, params.data.id, req.body);
    } catch (err) {
      return sendError(reply, err);
    }
  });

  app.delete("/api/purchases/:id", { preHandler: app.requirePerson }, async (req, reply) => {
    const params = idParams.safeParse(req.params);
    try {
      if (!params.success) {
        throw NOT_FOUND;
      }
      await deletePurchase(db, params.data.id);
      return reply.code(204).send();
    } catch (err) {
      return sendError(reply, err);
    }
  });
}
