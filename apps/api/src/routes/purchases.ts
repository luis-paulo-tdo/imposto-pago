import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import type { Db } from "../db/client.js";
import { createPurchase, getPurchase, PurchaseError } from "../services/purchases.js";

const idParams = z.object({ id: z.uuid() });

function sendError(reply: FastifyReply, err: unknown): FastifyReply {
  if (err instanceof PurchaseError) {
    return reply.code(err.status).send(err.body);
  }
  throw err;
}

/** Compras (spec 002). Escrita exige a pessoa atual (`X-Person-Id`). */
export async function purchaseRoutes(app: FastifyInstance, opts: { db: Db }): Promise<void> {
  const { db } = opts;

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
}
