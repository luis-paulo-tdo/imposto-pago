import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import type pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { buildApp } from "../src/app.js";
import { createDb, type Db } from "../src/db/client.js";
import { users } from "../src/db/schema.js";
import { seed } from "../src/db/seed.js";
import { resetDomain } from "./helpers.js";

describe("X-Person-Id / requirePerson", () => {
  let pool: pg.Pool;
  let db: Db;
  let app: FastifyInstance;

  beforeAll(async () => {
    ({ pool, db } = createDb(inject("databaseUrl")));
    app = buildApp({ db });
    // Rota só do teste: simula uma rota de escrita das specs 002/003.
    app.register(async (scoped) => {
      scoped.post("/api/_test/person", { preHandler: scoped.requirePerson }, async (req) => ({
        person: req.person,
      }));
    });
    await app.ready();
  });

  beforeEach(async () => {
    await resetDomain(db);
    await seed(db, ["Usuário A", "Usuário B"]);
  });

  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  async function personId(name: string): Promise<string> {
    const [row] = await db.select({ id: users.id }).from(users).where(eq(users.name, name));
    return row!.id;
  }

  function call(headers: Record<string, string> = {}) {
    return app.inject({ method: "POST", url: "/api/_test/person", headers });
  }

  it("com pessoa válida, preenche request.person", async () => {
    const id = await personId("Usuário A");

    const res = await call({ "x-person-id": id });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ person: { id, name: "Usuário A" } });
  });

  it("sem cabeçalho → 400 person_required", async () => {
    const res = await call();
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: "person_required" });
  });

  it("id que não é uuid → 400 person_unknown", async () => {
    const res = await call({ "x-person-id": "abc" });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: "person_unknown" });
  });

  it("CA-001-05: id que não existe mais → 400 person_unknown", async () => {
    const res = await call({ "x-person-id": "6f1c1f0e-8b7a-4c3d-9e2f-1a2b3c4d5e6f" });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: "person_unknown" });
  });

  it("pessoa desativada → 400 person_unknown", async () => {
    const id = await personId("Usuário B");
    await db.update(users).set({ active: false }).where(eq(users.id, id));

    const res = await call({ "x-person-id": id });

    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: "person_unknown" });
  });

  it("GET /api/people não exige pessoa", async () => {
    const res = await app.inject({ method: "GET", url: "/api/people" });
    expect(res.statusCode).toBe(200);
  });
});
