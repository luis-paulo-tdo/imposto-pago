import { and, eq } from "drizzle-orm";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type { Db } from "../db/client.js";
import { users } from "../db/schema.js";
import { findHousehold } from "../services/household.js";

/** Pessoa identificada pelo cabeçalho `X-Person-Id` (identifica, não protege — D-04). */
export interface CurrentPerson {
  id: string;
  name: string;
  householdId: string;
}

export const PERSON_HEADER = "x-person-id";

declare module "fastify" {
  interface FastifyRequest {
    person: CurrentPerson | null;
  }
  interface FastifyInstance {
    /**
     * `preHandler` para rotas que gravam lançamentos (specs 002/003): exige uma
     * pessoa válida e preenche `request.person` (usado como `created_by_user_id`).
     */
    requirePerson: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

const uuid = z.uuid();

/** Busca a pessoa ativa da casa com o id informado. */
async function findActivePerson(db: Db, id: string): Promise<CurrentPerson | null> {
  const house = await findHousehold(db);
  if (!house) {
    return null;
  }
  const [row] = await db
    .select({ id: users.id, name: users.name, householdId: users.householdId })
    .from(users)
    .where(and(eq(users.id, id), eq(users.householdId, house.id), eq(users.active, true)))
    .limit(1);
  return row ?? null;
}

/**
 * Registra o contexto de pessoa na instância raiz (sem encapsulamento, para que
 * todas as rotas enxerguem `request.person` e `app.requirePerson`).
 */
export function registerPersonContext(app: FastifyInstance, db: Db): void {
  app.decorateRequest("person", null);
  app.decorate("requirePerson", async (request: FastifyRequest, reply: FastifyReply) => {
    const raw = request.headers[PERSON_HEADER];
    const header = Array.isArray(raw) ? raw[0] : raw;
    if (!header) {
      return reply.code(400).send({ error: "person_required" });
    }
    const parsed = uuid.safeParse(header);
    const person = parsed.success ? await findActivePerson(db, parsed.data) : null;
    if (!person) {
      return reply.code(400).send({ error: "person_unknown" });
    }
    request.person = person;
  });
}
