import type { FastifyInstance, FastifyReply } from "fastify";
import { CSV_CONTENT_TYPE, csvFileName } from "@imposto-pago/shared";
import type { Db } from "../db/client.js";
import { sendDomainError } from "../services/errors.js";
import { exportDirectTaxesCsv, exportPurchasesCsv } from "../services/export.js";
import { directTaxListQuery } from "./directTaxes.js";
import { purchaseListQuery } from "./purchases.js";

function sendCsv(reply: FastifyReply, fileName: string, csv: string): FastifyReply {
  return reply
    .header("content-type", CSV_CONTENT_TYPE)
    .header("content-disposition", `attachment; filename="${fileName}"`)
    .send(csv);
}

/** Exportação CSV das listas (spec 005). Leitura: não exige a pessoa atual. */
export async function exportRoutes(app: FastifyInstance, opts: { db: Db }): Promise<void> {
  const { db } = opts;

  app.get("/api/export/purchases.csv", async (req, reply) => {
    const query = purchaseListQuery.safeParse(req.query);
    if (!query.success) {
      return reply.code(400).send({ error: "invalid_filter" });
    }
    const { q, ...rest } = query.data;
    try {
      const csv = await exportPurchasesCsv(db, { ...rest, q: q || undefined });
      return sendCsv(reply, csvFileName("compras", rest.from, rest.to), csv);
    } catch (err) {
      return sendDomainError(reply, err);
    }
  });

  app.get("/api/export/direct-taxes.csv", async (req, reply) => {
    const query = directTaxListQuery.safeParse(req.query);
    if (!query.success) {
      return reply.code(400).send({ error: "invalid_filter" });
    }
    const { q, ...rest } = query.data;
    try {
      const csv = await exportDirectTaxesCsv(db, { ...rest, q: q || undefined });
      return sendCsv(reply, csvFileName("tributos", rest.from, rest.to), csv);
    } catch (err) {
      return sendDomainError(reply, err);
    }
  });
}
