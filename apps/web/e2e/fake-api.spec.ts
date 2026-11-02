import { expect, test } from "@playwright/test";
import { categoriaId, mockApi, USUARIO_A } from "./fixtures";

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
