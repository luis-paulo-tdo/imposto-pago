import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { Db } from "../db/client.js";
import { createDirectTax, getDirectTax } from "../services/directTaxes.js";
import { sendDomainError } from "../services/errors.js";

const idParams = z.object({ id: z.uuid() });

/** Tributos diretos (spec 003). Escrita exige a pessoa atual (`X-Person-Id`). */
export async function directTaxRoutes(app: FastifyInstance, opts: { db: Db }): Promise<void> {
  const { db } = opts;

  app.get("/api/direct-taxes/:id", async (req, reply) => {
    const params = idParams.safeParse(req.params);
    if (!params.success) {
      return reply.code(404).send({ error: "not_found" });
    }
    try {
      const tax = await getDirectTax(db, params.data.id);
      if (!tax) {
        return reply.code(404).send({ error: "not_found" });
      }
      return tax;
    } catch (err) {
      return sendDomainError(reply, err);
    }
  });

  app.post("/api/direct-taxes", { preHandler: app.requirePerson }, async (req, reply) => {
    try {
      const tax = await createDirectTax(db, req.body, req.person!.id);
      return reply.code(201).send(tax);
    } catch (err) {
      return sendDomainError(reply, err);
    }
  });
}
