import { expect, test } from "@playwright/test";
import { categoriaId, mockApi, USUARIO_A, USUARIO_B } from "./fixtures";

/** Fumaça do simulador: garante que ele segue o contrato antes de as telas dependerem dele. */
test("simulador da API de compras segue o contrato (criar, listar, duplicada, editar, excluir)", async ({
  page,
}) => {
  const api = await mockApi(page);
  await page.goto("/");

  const call = (method: string, url: string, body?: unknown) =>
    page.evaluate(
      async ([m, u, b, person]) => {
        const res = await fetch(u, {
          method: m,
          headers: { "content-type": "application/json", "x-person-id": person },
          body: b === undefined ? undefined : JSON.stringify(b),
        });
        return { status: res.status, json: res.status === 204 ? null : await res.json() };
      },
      [method, url, body, USUARIO_A.id] as const,
    );

  const body = {
    purchaseDate: "2026-11-02",
    merchantName: "Mercado X",
    documentType: "nfce",
    accessKey: "52060433009911002506550120000007800267301615",
    totalCents: 10000,
    taxTotalCents: 3145,
    taxFederalCents: null,
    taxStateCents: null,
    taxMunicipalCents: null,
    taxSource: "nota",
    categoryId: categoriaId("Mercado"),
    payer: USUARIO_A.id,
  };

  const created = await call("POST", "/api/purchases", body);
  expect(created.status).toBe(201);

  const dup = await call("POST", "/api/purchases", body);
  expect(dup).toEqual({
    status: 409,
    json: { error: "duplicate_access_key", existingId: created.json.id },
  });

  const invalid = await call("POST", "/api/purchases", { ...body, accessKey: null, taxTotalCents: 20000 });
  expect(invalid.status).toBe(400);

  const list = await call("GET", "/api/purchases");
  expect(list.json.summary).toMatchObject({ count: 1, totalCents: 10000, taxCents: 3145 });

  const edited = await call("PUT", `/api/purchases/${created.json.id}`, { ...body, totalCents: 12000 });
  expect(edited.json.totalCents).toBe(12000);

  expect((await call("DELETE", `/api/purchases/${created.json.id}`)).status).toBe(204);
  expect((await call("GET", `/api/purchases/${created.json.id}`)).status).toBe(404);
  expect(api.purchases).toHaveLength(1);
  expect(api.active()).toHaveLength(0);
});

test("simulador da API de tributos diretos segue o contrato (criar, listar, filtrar, editar, excluir)", async ({
  page,
}) => {
  const api = await mockApi(page);
  await page.goto("/");

  const call = (method: string, url: string, body?: unknown) =>
    page.evaluate(
      async ([m, u, b, person]) => {
        const res = await fetch(u, {
          method: m,
          headers: { "content-type": "application/json", "x-person-id": person },
          body: b === undefined ? undefined : JSON.stringify(b),
        });
        return { status: res.status, json: res.status === 204 ? null : await res.json() };
      },
      [method, url, body, USUARIO_A.id] as const,
    );

  const body = {
    taxType: "ipva",
    sphere: "estadual",
    paymentDocument: "dae",
    referencePeriod: "2026-09-01",
    paymentDate: "2026-10-15",
    principalCents: 100000,
    fineCents: 2000,
    interestCents: 500,
    description: "IPVA carro — 2ª parcela",
    payer: USUARIO_A.id,
  };

  const created = await call("POST", "/api/direct-taxes", { ...body, totalCents: 1 });
  expect(created.status).toBe(201);
  expect(created.json.totalCents).toBe(102500);

  const invalid = await call("POST", "/api/direct-taxes", { ...body, principalCents: 0 });
  expect(invalid.status).toBe(400);

  const october = await call("GET", "/api/direct-taxes?from=2026-10-01&to=2026-10-31&q=IPVA");
  expect(october.json.summary).toEqual({
    count: 1,
    principalCents: 100000,
    fineInterestCents: 2500,
    totalCents: 102500,
  });
  expect((await call("GET", "/api/direct-taxes?sphere=federal")).json.items).toHaveLength(0);

  const edited = await call("PUT", `/api/direct-taxes/${created.json.id}`, { ...body, fineCents: null });
  expect(edited.json.totalCents).toBe(100500);

  expect((await call("DELETE", `/api/direct-taxes/${created.json.id}`)).status).toBe(204);
  expect((await call("GET", `/api/direct-taxes/${created.json.id}`)).status).toBe(404);
  expect(api.directTaxes).toHaveLength(1);
  expect(api.activeTaxes()).toHaveLength(0);
});

test("simulador do painel segue o contrato (filtros, excluídos, erro de filtro)", async ({ page }) => {
  const api = await mockApi(page);
  await page.goto("/");
  const get = (url: string) =>
    page.evaluate(async (u) => {
      const res = await fetch(u);
      return { status: res.status, json: await res.json() };
    }, url);

  api.add({ purchaseDate: "2026-10-05", totalCents: 10000, taxTotalCents: 3000 });
  const excluida = api.add({ purchaseDate: "2026-10-06", totalCents: 9999, taxTotalCents: 999 });
  api.purchases.find((p) => p.id === excluida.id)!.deleted = true;
  api.addTax({ paymentDate: "2026-10-10", principalCents: 100000, fineCents: 2000, interestCents: 500, payer: USUARIO_B.id });

  const all = await get("/api/dashboard?from=2026-10-01&to=2026-10-31");
  expect(all.status).toBe(200);
  expect(all.json.totals).toMatchObject({ purchasesCents: 10000, embeddedTaxCents: 3000, directTaxCents: 100000, finesInterestCents: 2500 });

  const soA = await get(`/api/dashboard?from=2026-10-01&to=2026-10-31&person=${USUARIO_A.id}`);
  expect(soA.json.totals).toMatchObject({ purchasesCents: 10000, directTaxCents: 0 });

  expect((await get("/api/dashboard?from=2026-10-31&to=2026-10-01")).status).toBe(400);
});

test("simulador segue o contrato de categorias e da exportação CSV (spec 005)", async ({ page }) => {
  const api = await mockApi(page);
  api.add({ categoryId: categoriaId("Restaurante"), purchaseDate: "2026-10-15", totalCents: 123456 });
  await page.goto("/");

  const call = (method: string, url: string, body?: unknown) =>
    page.evaluate(
      async ([m, u, b, person]) => {
        const res = await fetch(u, {
          method: m,
          headers: { "content-type": "application/json", "x-person-id": person },
          body: b === undefined ? undefined : JSON.stringify(b),
        });
        const text = await res.text();
        return {
          status: res.status,
          text,
          json: res.headers.get("content-type")?.includes("json") ? JSON.parse(text) : null,
          disposition: res.headers.get("content-disposition"),
        };
      },
      [method, url, body, USUARIO_A.id] as const,
    );

  expect((await call("POST", "/api/categories", { name: "mercado" })).json).toEqual({
    error: "duplicate_category",
    fields: { name: "Categoria já existe" },
  });
  const pet = await call("POST", "/api/categories", { name: "Pet" });
  expect(pet.status).toBe(201);
  expect((await call("PUT", `/api/categories/${pet.json.id}`, { name: "Pet shop" })).json.name).toBe("Pet shop");
  expect((await call("DELETE", `/api/categories/${pet.json.id}`)).status).toBe(204);

  const inUse = await call("DELETE", `/api/categories/${categoriaId("Restaurante")}`);
  expect(inUse.json).toMatchObject({ error: "category_in_use", message: "Categoria em uso em 1 compra" });
  expect((await call("DELETE", `/api/categories/${categoriaId("Outros")}`)).json.error).toBe("fixed_category");

  const usage = (await call("GET", "/api/categories?usage=true")).json as {
    name: string;
    purchaseCount: number;
    fixed: boolean;
  }[];
  expect(usage.find((c) => c.name === "Restaurante")).toMatchObject({ purchaseCount: 1, fixed: false });
  expect(usage.find((c) => c.name === "Outros")?.fixed).toBe(true);

  const csv = await call("GET", "/api/export/purchases.csv?from=2026-10-01&to=2026-10-31");
  expect(csv.status).toBe(200);
  expect(csv.disposition).toBe('attachment; filename="compras_2026-10-01_a_2026-10-31.csv"');
  expect(csv.text).toContain("Restaurante;Usuário A;1.234,56");
  expect((await call("GET", "/api/export/direct-taxes.csv?from=2026-10-31&to=2026-10-01")).status).toBe(400);
});
