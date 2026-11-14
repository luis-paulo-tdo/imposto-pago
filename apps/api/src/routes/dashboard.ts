import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { isIsoDate, JOINT_PAYER } from "@imposto-pago/shared";
import type { Db } from "../db/client.js";
import { getDashboard } from "../services/dashboard.js";
import { sendDomainError } from "../services/errors.js";

const isoDate = z.string().refine(isIsoDate);
const dashboardQuery = z
  .object({
    from: isoDate,
    to: isoDate,
    person: z.union([z.literal(JOINT_PAYER), z.uuid()]).optional(),
  })
  .refine((f) => f.from <= f.to);

/** Painel por período (spec 004). Leitura: não exige a pessoa atual. */
export async function dashboardRoutes(app: FastifyInstance, opts: { db: Db }): Promise<void> {
  const { db } = opts;

  app.get("/api/dashboard", async (req, reply) => {
    const query = dashboardQuery.safeParse(req.query);
    if (!query.success) {
      return reply.code(400).send({ error: "invalid_filter" });
    }
    try {
      return await getDashboard(db, query.data);
    } catch (err) {
      return sendDomainError(reply, err);
    }
  });
}
