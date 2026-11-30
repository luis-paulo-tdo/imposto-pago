import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  DIRECT_TAX_TYPES,
  isIsoDate,
  JOINT_PAYER,
  TAX_SPHERES,
} from "@imposto-pago/shared";
import type { Db } from "../db/client.js";
import {
  createDirectTax,
  deleteDirectTax,
  getDirectTax,
  listDirectTaxes,
  updateDirectTax,
} from "../services/directTaxes.js";
import { NOT_FOUND, sendDomainError } from "../services/errors.js";

const idParams = z.object({ id: z.uuid() });

const isoDate = z.string().refine(isIsoDate);
/** Filtros da lista de tributos (também os da exportação CSV — spec 005, R4). */
export const directTaxListQuery = z
  .object({
    from: isoDate.optional(),
    to: isoDate.optional(),
    person: z.union([z.literal(JOINT_PAYER), z.uuid()]).optional(),
    type: z.enum(DIRECT_TAX_TYPES).optional(),
    sphere: z.enum(TAX_SPHERES).optional(),
    q: z.string().trim().max(100).optional(),
  })
  .refine((f) => !f.from || !f.to || f.from <= f.to);

/** Tributos diretos (spec 003). Escrita exige a pessoa atual (`X-Person-Id`). */
export async function directTaxRoutes(app: FastifyInstance, opts: { db: Db }): Promise<void> {
  const { db } = opts;

  app.get("/api/direct-taxes", async (req, reply) => {
    const query = directTaxListQuery.safeParse(req.query);
    if (!query.success) {
      return reply.code(400).send({ error: "invalid_filter" });
    }
    const { q, ...rest } = query.data;
    try {
      return await listDirectTaxes(db, { ...rest, q: q || undefined });
    } catch (err) {
      return sendDomainError(reply, err);
    }
  });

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

  app.put("/api/direct-taxes/:id", { preHandler: app.requirePerson }, async (req, reply) => {
    const params = idParams.safeParse(req.params);
    try {
      if (!params.success) {
        throw NOT_FOUND;
      }
      return await updateDirectTax(db, params.data.id, req.body);
    } catch (err) {
      return sendDomainError(reply, err);
    }
  });

  app.delete("/api/direct-taxes/:id", { preHandler: app.requirePerson }, async (req, reply) => {
    const params = idParams.safeParse(req.params);
    try {
      if (!params.success) {
        throw NOT_FOUND;
      }
      await deleteDirectTax(db, params.data.id);
      return reply.code(204).send();
    } catch (err) {
      return sendDomainError(reply, err);
    }
  });
}
