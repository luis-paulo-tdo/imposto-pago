import type { FastifyInstance } from "fastify";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { buildApp } from "../src/app.js";
import { createDb } from "../src/db/client.js";

describe("GET /api/health", () => {
  let app: FastifyInstance;
  let pool: pg.Pool;

  beforeAll(async () => {
    const conn = createDb(inject("databaseUrl"));
    pool = conn.pool;
    app = buildApp({ db: conn.db });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  it("CA-000-02: responde 200 informando que o banco está acessível", async () => {
    const res = await app.inject({ method: "GET", url: "/api/health" });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { status: string; db: string; time: string };
    expect(body.status).toBe("ok");
    expect(body.db).toBe("ok");
    expect(typeof body.time).toBe("string");
  });
});
