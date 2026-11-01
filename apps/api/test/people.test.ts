import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import type pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { buildApp } from "../src/app.js";
import { createDb, type Db } from "../src/db/client.js";
import { users } from "../src/db/schema.js";
import { seed } from "../src/db/seed.js";
import { resetDomain } from "./helpers.js";

describe("GET /api/people", () => {
  let pool: pg.Pool;
  let db: Db;
  let app: FastifyInstance;

  beforeAll(async () => {
    ({ pool, db } = createDb(inject("databaseUrl")));
    app = buildApp({ db });
    await app.ready();
  });

  beforeEach(async () => {
    await resetDomain(db);
  });

  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  it("CA-001-01: lista as pessoas da casa em ordem alfabética, só id e nome", async () => {
    await seed(db, ["Usuário B", "Usuário A"]);

    const res = await app.inject({ method: "GET", url: "/api/people" });

    expect(res.statusCode).toBe(200);
    const body = res.json() as { id: string; name: string }[];
    expect(body.map((p) => p.name)).toEqual(["Usuário A", "Usuário B"]);
    expect(Object.keys(body[0]!).sort()).toEqual(["id", "name"]);
  });

  it("CA-001-05: pessoa desativada some da lista", async () => {
    await seed(db, ["Usuário A", "Usuário B"]);
    await db.update(users).set({ active: false }).where(eq(users.name, "Usuário B"));

    const res = await app.inject({ method: "GET", url: "/api/people" });

    expect((res.json() as { name: string }[]).map((p) => p.name)).toEqual(["Usuário A"]);
  });

  it("sem cadastro inicial devolve lista vazia", async () => {
    const res = await app.inject({ method: "GET", url: "/api/people" });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual([]);
  });
});
