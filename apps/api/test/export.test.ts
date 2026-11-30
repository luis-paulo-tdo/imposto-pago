import type { FastifyInstance } from "fastify";
import type pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { buildApp } from "../src/app.js";
import { createDb, type Db } from "../src/db/client.js";
import { resetWithHousehold, type TestHousehold } from "./helpers.js";

/** Linhas do CSV sem o BOM e sem a última quebra. */
function lines(body: string): string[] {
  return body.slice(1).split("\r\n").slice(0, -1);
}

describe("exportação CSV (spec 005)", () => {
  let pool: pg.Pool;
  let db: Db;
  let app: FastifyInstance;
  let house: TestHousehold;

  beforeAll(async () => {
    ({ pool, db } = createDb(inject("databaseUrl")));
    app = buildApp({ db });
    await app.ready();
  });

  beforeEach(async () => {
    house = await resetWithHousehold(db);
  });

  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  function post(url: string, payload: Record<string, unknown>) {
    return app.inject({ method: "POST", url, payload, headers: { "x-person-id": house.personA } });
  }

  async function purchase(overrides: Record<string, unknown> = {}) {
    const res = await post("/api/purchases", {
      purchaseDate: "2026-10-15",
      merchantName: "Padaria São João",
      merchantCnpj: null,
      documentType: "nfce",
      accessKey: null,
      totalCents: 123456,
      taxTotalCents: 30000,
      taxFederalCents: null,
      taxStateCents: null,
      taxMunicipalCents: null,
      taxSource: "nota",
      categoryId: house.categories["Mercado"],
      payer: house.personA,
      notes: null,
      ...overrides,
    });
    expect(res.statusCode).toBe(201);
    return res.json() as { id: string };
  }

  async function directTax(overrides: Record<string, unknown> = {}) {
    const res = await post("/api/direct-taxes", {
      taxType: "ipva",
      sphere: "estadual",
      paymentDocument: "dae",
      revenueCode: null,
      referencePeriod: null,
      paymentDate: "2026-10-15",
      principalCents: 100000,
      fineCents: 2000,
      interestCents: 500,
      description: "IPVA carro",
      payer: house.personA,
      notes: null,
      ...overrides,
    });
    expect(res.statusCode).toBe(201);
    return res.json() as { id: string };
  }

  function get(url: string) {
    return app.inject({ method: "GET", url });
  }

  describe("compras", () => {
    it("CA-005-03: compras de outubro/2026 com BOM, cabeçalho em português e 1.234,56", async () => {
      await purchase();
      await purchase({ purchaseDate: "2026-09-30", merchantName: "Fora do período" });
      await purchase({ purchaseDate: "2026-11-01", merchantName: "Fora do período" });

      const res = await get("/api/export/purchases.csv?from=2026-10-01&to=2026-10-31");

      expect(res.statusCode).toBe(200);
      expect(res.headers["content-type"]).toBe("text/csv; charset=utf-8");
      expect(res.headers["content-disposition"]).toBe(
        'attachment; filename="compras_2026-10-01_a_2026-10-31.csv"',
      );
      expect(res.body.charCodeAt(0)).toBe(0xfeff);
      const rows = lines(res.body);
      expect(rows[0]).toMatch(/^Data;Estabelecimento;CNPJ;Documento;/);
      expect(rows).toHaveLength(2);
      expect(rows[1]).toBe(
        "15/10/2026;Padaria São João;;NFC-e;;Mercado;Usuário A;1.234,56;300,00;;;;934,56;Informado na nota;",
      );
    });

    it("R4: respeita pessoa, conjunto, categoria e busca; excluídas não entram", async () => {
      await purchase({ merchantName: "Farmácia Boa", categoryId: house.categories["Farmácia"] });
      await purchase({ merchantName: "Mercado Casa", payer: "joint" });
      await purchase({ merchantName: "Mercado B", payer: house.personB });
      const removed = await purchase({ merchantName: "Excluída" });
      await app.inject({
        method: "DELETE",
        url: `/api/purchases/${removed.id}`,
        headers: { "x-person-id": house.personA },
      });

      const merchants = async (query: string) =>
        lines((await get(`/api/export/purchases.csv?${query}`)).body)
          .slice(1)
          .map((l) => l.split(";")[1])
          .sort();

      expect(await merchants("")).toEqual(["Farmácia Boa", "Mercado B", "Mercado Casa"]);
      expect(await merchants("person=joint")).toEqual(["Mercado Casa"]);
      expect(await merchants(`person=${house.personB}`)).toEqual(["Mercado B"]);
      expect(await merchants(`category=${house.categories["Farmácia"]}`)).toEqual(["Farmácia Boa"]);
      expect(await merchants("q=casa")).toEqual(["Mercado Casa"]);
    });

    it("sem período o arquivo se chama compras.csv; filtro inválido → 400 JSON", async () => {
      const res = await get("/api/export/purchases.csv");
      expect(res.headers["content-disposition"]).toBe('attachment; filename="compras.csv"');
      expect(lines(res.body)).toHaveLength(1);

      const bad = await get("/api/export/purchases.csv?from=2026-10-31&to=2026-10-01");
      expect(bad.statusCode).toBe(400);
      expect(bad.json()).toEqual({ error: "invalid_filter" });
    });
  });

  describe("tributos diretos", () => {
    it("CA-005-04: filtro IPVA traz só os IPVA do período, com principal, multa, juros e total", async () => {
      await directTax();
      await directTax({ paymentDate: "2026-09-10" });
      await directTax({
        taxType: "iptu",
        sphere: "municipal",
        paymentDocument: "dam",
        description: "IPTU casa",
        fineCents: 0,
        interestCents: 0,
      });

      const res = await get("/api/export/direct-taxes.csv?from=2026-10-01&to=2026-10-31&type=ipva");

      expect(res.statusCode).toBe(200);
      expect(res.headers["content-disposition"]).toBe(
        'attachment; filename="tributos_2026-10-01_a_2026-10-31.csv"',
      );
      const rows = lines(res.body);
      expect(rows[0]).toBe(
        "Data de pagamento;Tipo;Esfera;Forma de pagamento;Código da receita;Competência;Descrição;" +
          "Quem pagou;Principal;Multa;Juros;Total;Observações",
      );
      expect(rows.slice(1)).toEqual([
        "15/10/2026;IPVA;Estadual;DAE;;;IPVA carro;Usuário A;1.000,00;20,00;5,00;1.025,00;",
      ]);
    });

    it("R4: filtro por conjunto e esfera; filtro inválido → 400", async () => {
      await directTax({ payer: "joint", description: "Da casa" });
      await directTax({ description: "Da pessoa" });

      const res = await get("/api/export/direct-taxes.csv?person=joint&sphere=estadual");
      expect(lines(res.body).slice(1).map((l) => l.split(";")[6])).toEqual(["Da casa"]);

      const bad = await get("/api/export/direct-taxes.csv?type=xpto");
      expect(bad.statusCode).toBe(400);
      expect(bad.json()).toEqual({ error: "invalid_filter" });
    });
  });
});
