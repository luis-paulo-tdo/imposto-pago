import { personSchema, type Person } from "@imposto-pago/shared";
import type { FastifyInstance } from "fastify";
import type { Db } from "../db/client.js";
import { listActivePeople } from "../services/people.js";

/** `GET /api/people` — pessoas da casa para a tela "Quem está usando?" (spec 001). Não exige pessoa. */
export async function peopleRoutes(app: FastifyInstance, opts: { db: Db }): Promise<void> {
  app.get("/api/people", async (): Promise<Person[]> => {
    const people = await listActivePeople(opts.db);
    return personSchema.array().parse(people);
  });
}
