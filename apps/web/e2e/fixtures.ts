import type { Page, Route } from "@playwright/test";
import {
  categoryInputSchema,
  categoryInUseMessage,
  categoryNameKey,
  computeDashboard,
  CSV_CONTENT_TYPE,
  csvFileName,
  directTaxesCsv,
  DUPLICATE_CATEGORY,
  FIXED_CATEGORY_MESSAGE,
  isFixedCategory,
  purchasesCsv,
  directTaxSchema,
  isIsoDate,
  directTaxTotal,
  JOINT_PAYER,
  purchaseSchema,
  summarizeDirectTaxes,
  summarizePurchases,
  todayInSaoPaulo,
  validateDirectTaxInput,
  validatePurchaseInput,
  type DirectTax,
  type Purchase,
} from "@imposto-pago/shared";

/** Pessoas fictícias usadas nos testes (nomes reais nunca entram no repositório). */
export const USUARIO_A = { id: "6f1c1f0e-8b7a-4c3d-9e2f-1a2b3c4d5e6f", name: "Usuário A" };
export const USUARIO_B = { id: "0d9e8f7a-6b5c-4d3e-8f1a-2b3c4d5e6f70", name: "Usuário B" };

export const PERSON_STORAGE_KEY = "imposto-pago.person-id";

/** Categorias padrão com ids fixos. */
export const CATEGORIAS = [
  ["Combustível", "10000000-0000-4000-8000-000000000001"],
  ["Contas de consumo", "10000000-0000-4000-8000-000000000002"],
  ["Farmácia", "10000000-0000-4000-8000-000000000003"],
  ["Mercado", "10000000-0000-4000-8000-000000000004"],
  ["Outros", "10000000-0000-4000-8000-000000000005"],
  ["Restaurante", "10000000-0000-4000-8000-000000000006"],
  ["Serviços", "10000000-0000-4000-8000-000000000007"],
  ["Vestuário", "10000000-0000-4000-8000-000000000008"],
].map(([name, id]) => ({ id: id!, name: name! }));

export const categoriaId = (name: string): string => CATEGORIAS.find((c) => c.name === name)!.id;

/**
 * API de compras e de tributos diretos em memória, com o mesmo contrato da API real
 * (validação do shared, 409 de chave duplicada, exclusão lógica, filtros e totais). As regras de verdade são
 * provadas nos testes de integração da API; aqui o objetivo é exercitar as telas.
 */
export class FakeApi {
  readonly purchases: (Purchase & { deleted: boolean })[] = [];
  /** Categorias não apagadas (começa com as padrão; a tela de categorias muda esta lista). */
  readonly categories: { id: string; name: string }[] = CATEGORIAS.map((c) => ({ ...c }));
  readonly directTaxes: (DirectTax & { deleted: boolean })[] = [];
  private seq = 0;

  constructor(readonly people: { id: string; name: string }[]) {}

  /** Insere uma compra direto no "banco" (preparação de teste). */
  add(overrides: Partial<Purchase> = {}): Purchase {
    this.seq++;
    const now = new Date(Date.UTC(2026, 10, 1, 12, 0, this.seq)).toISOString();
    const purchase = purchaseSchema.parse({
      id: `20000000-0000-4000-8000-${String(this.seq).padStart(12, "0")}`,
      purchaseDate: todayInSaoPaulo(),
      merchantName: "Mercado X",
      merchantCnpj: null,
      documentType: "nfce",
      accessKey: null,
      totalCents: 10000,
      taxTotalCents: 3145,
      taxFederalCents: null,
      taxStateCents: null,
      taxMunicipalCents: null,
      taxSource: "nota",
      categoryId: categoriaId("Mercado"),
      categoryName: "Mercado",
      payer: USUARIO_A.id,
      createdByUserId: USUARIO_A.id,
      notes: null,
      createdAt: now,
      updatedAt: now,
      ...overrides,
    });
    this.purchases.push({ ...purchase, deleted: false });
    return purchase;
  }

  active(): Purchase[] {
    return this.purchases
      .filter((p) => !p.deleted)
      .map(({ deleted: _deleted, ...p }) => ({
        ...p,
        // Nome atual da categoria, como o join da API real (renomear muda tudo — R7).
        categoryName: this.categories.find((c) => c.id === p.categoryId)?.name ?? p.categoryName,
      }))
      .sort(
        (a, b) =>
          b.purchaseDate.localeCompare(a.purchaseDate) || b.createdAt.localeCompare(a.createdAt),
      );
  }

  /** Insere um tributo direto direto no "banco" (preparação de teste). */
  addTax(overrides: Partial<DirectTax> = {}): DirectTax {
    this.seq++;
    const now = new Date(Date.UTC(2026, 10, 1, 12, 0, this.seq)).toISOString();
    const values = {
      id: `30000000-0000-4000-8000-${String(this.seq).padStart(12, "0")}`,
      taxType: "ipva",
      sphere: "estadual",
      paymentDocument: "dae",
      revenueCode: null,
      referencePeriod: null,
      paymentDate: todayInSaoPaulo(),
      principalCents: 100000,
      fineCents: 0,
      interestCents: 0,
      description: null,
      payer: USUARIO_A.id,
      createdByUserId: USUARIO_A.id,
      notes: null,
      createdAt: now,
      updatedAt: now,
      ...overrides,
    } as const;
    // Total sempre calculado (coluna gerada na API real — R3).
    const tax = directTaxSchema.parse({ ...values, totalCents: directTaxTotal(values) });
    this.directTaxes.push({ ...tax, deleted: false });
    return tax;
  }

  activeTaxes(): DirectTax[] {
    return this.directTaxes
      .filter((t) => !t.deleted)
      .map(({ deleted: _deleted, ...t }) => t)
      .sort(
        (a, b) =>
          b.paymentDate.localeCompare(a.paymentDate) || b.createdAt.localeCompare(a.createdAt),
      );
  }

  async handle(route: Route): Promise<void> {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
    const path = url.pathname;

    if (path === "/api/people") {
      return route.fulfill({ json: this.people });
    }
    if (path === "/api/health") {
      return route.fulfill({ json: { status: "ok", db: "ok", time: new Date().toISOString() } });
    }
    if (path === "/api/categories" || path.startsWith("/api/categories/")) {
      return this.handleCategories(route, url);
    }
    if (path === "/api/export/purchases.csv") {
      return this.csv(route, "compras", url.searchParams, (params) =>
        purchasesCsv(this.list(params).items, this.peopleNames()),
      );
    }
    if (path === "/api/export/direct-taxes.csv") {
      return this.csv(route, "tributos", url.searchParams, (params) =>
        directTaxesCsv(this.listTaxes(params).items, this.peopleNames()),
      );
    }
    if (path === "/api/merchants") {
      return route.fulfill({ json: [...new Set(this.active().map((p) => p.merchantName))] });
    }
    if (path === "/api/dashboard") {
      return this.dashboard(route, url.searchParams);
    }
    if (path === "/api/direct-taxes" || path.startsWith("/api/direct-taxes/")) {
      return this.handleDirectTaxes(route, url);
    }
    if (path === "/api/purchases" && method === "GET") {
      return route.fulfill({ json: this.list(url.searchParams) });
    }
    if (path === "/api/purchases" && method === "POST") {
      return this.save(route, null);
    }
    const id = /^\/api\/purchases\/([^/]+)$/.exec(path)?.[1];
    const current = this.purchases.find((p) => p.id === id && !p.deleted);
    if (id && !current) {
      return route.fulfill({ status: 404, json: { error: "not_found" } });
    }
    if (current && method === "GET") {
      const { deleted: _deleted, ...p } = current;
      return route.fulfill({ json: p });
    }
    if (current && method === "PUT") {
      return this.save(route, current);
    }
    if (current && method === "DELETE") {
      current.deleted = true;
      return route.fulfill({ status: 204, body: "" });
    }
    return route.fulfill({ status: 404, json: { error: "not found" } });
  }

  /** Categorias (spec 005): mesmas regras e mensagens da API real, vindas do shared. */
  private async handleCategories(route: Route, url: URL): Promise<void> {
    const req = route.request();
    const method = req.method();
    if (method === "GET") {
      const sorted = [...this.categories].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
      if (url.searchParams.get("usage") !== "true") {
        return route.fulfill({ json: sorted });
      }
      const usage = sorted.map((c) => ({
        ...c,
        purchaseCount: this.active().filter((p) => p.categoryId === c.id).length,
        fixed: isFixedCategory(c.name),
      }));
      return route.fulfill({ json: usage });
    }
    if (!this.people.some((p) => p.id === req.headers()["x-person-id"])) {
      return route.fulfill({ status: 400, json: { error: "person_required" } });
    }
    const id = url.pathname.slice("/api/categories/".length);
    const current = id ? this.categories.find((c) => c.id === id) : undefined;
    if (id && !current) {
      return route.fulfill({ status: 404, json: { error: "not_found" } });
    }
    if (current && isFixedCategory(current.name)) {
      return route.fulfill({
        status: 409,
        json: { error: "fixed_category", message: FIXED_CATEGORY_MESSAGE },
      });
    }
    if (current && method === "DELETE") {
      const used = this.active().filter((p) => p.categoryId === current.id).length;
      if (used > 0) {
        return route.fulfill({
          status: 409,
          json: { error: "category_in_use", message: categoryInUseMessage(used), purchaseCount: used },
        });
      }
      this.categories.splice(this.categories.indexOf(current), 1);
      return route.fulfill({ status: 204, body: "" });
    }
    const parsed = categoryInputSchema.safeParse(req.postDataJSON());
    if (!parsed.success) {
      return route.fulfill({
        status: 400,
        json: { error: "validation", fields: { name: parsed.error.issues[0]?.message } },
      });
    }
    const { name } = parsed.data;
    if (this.categories.some((c) => c !== current && categoryNameKey(c.name) === categoryNameKey(name))) {
      return route.fulfill({
        status: 409,
        json: { error: "duplicate_category", fields: { name: DUPLICATE_CATEGORY } },
      });
    }
    if (current) {
      current.name = name;
      return route.fulfill({ json: current });
    }
    this.seq++;
    const created = { id: `40000000-0000-4000-8000-${String(this.seq).padStart(12, "0")}`, name };
    this.categories.push(created);
    return route.fulfill({ status: 201, json: created });
  }

  private peopleNames(): Map<string, string> {
    return new Map(this.people.map((p) => [p.id, p.name]));
  }

  /** Exportação CSV (spec 005): o mesmo gerador do shared que a API real usa. */
  private csv(
    route: Route,
    base: string,
    params: URLSearchParams,
    build: (params: URLSearchParams) => string,
  ) {
    const from = params.get("from") ?? undefined;
    const to = params.get("to") ?? undefined;
    if ((from && !isIsoDate(from)) || (to && !isIsoDate(to)) || (from && to && from > to)) {
      return route.fulfill({ status: 400, json: { error: "invalid_filter" } });
    }
    return route.fulfill({
      status: 200,
      headers: {
        "content-type": CSV_CONTENT_TYPE,
        "content-disposition": `attachment; filename="${csvFileName(base, from, to)}"`,
      },
      body: build(params),
    });
  }

  /** Painel (spec 004): mesma função do shared que a API real usa, sobre os dados em memória. */
  private dashboard(route: Route, params: URLSearchParams) {
    const from = params.get("from") ?? "";
    const to = params.get("to") ?? "";
    const person = params.get("person");
    if (!isIsoDate(from) || !isIsoDate(to) || from > to) {
      return route.fulfill({ status: 400, json: { error: "invalid_filter" } });
    }
    const filter = { from, to, ...(person ? { person } : {}) };
    return route.fulfill({
      json: computeDashboard({
        purchases: this.list(new URLSearchParams(filter)).items,
        directTaxes: this.listTaxes(new URLSearchParams(filter)).items,
        people: this.people.map((p) => ({ ...p, active: true })),
        from,
        to,
        today: todayInSaoPaulo(),
      }),
    });
  }

  private list(params: URLSearchParams) {
    const from = params.get("from");
    const to = params.get("to");
    const person = params.get("person");
    const category = params.get("category");
    const q = params.get("q")?.toLocaleLowerCase("pt-BR");
    const items = this.active().filter(
      (p) =>
        (!from || p.purchaseDate >= from) &&
        (!to || p.purchaseDate <= to) &&
        (!person || p.payer === person) &&
        (!category || p.categoryId === category) &&
        (!q ||
          p.merchantName.toLocaleLowerCase("pt-BR").includes(q) ||
          (p.notes ?? "").toLocaleLowerCase("pt-BR").includes(q)),
    );
    return { items, summary: summarizePurchases(items) };
  }

  private async save(route: Route, current: Purchase | null): Promise<void> {
    const req = route.request();
    const personId = req.headers()["x-person-id"];
    if (!this.people.some((p) => p.id === personId)) {
      return route.fulfill({ status: 400, json: { error: "person_unknown" } });
    }
    const result = validatePurchaseInput(req.postDataJSON());
    if (!result.ok) {
      return route.fulfill({ status: 400, json: { error: "validation", fields: result.fields } });
    }
    const input = result.value;
    if (input.accessKey) {
      const dup = this.active().find((p) => p.accessKey === input.accessKey && p.id !== current?.id);
      if (dup) {
        return route.fulfill({
          status: 409,
          json: { error: "duplicate_access_key", existingId: dup.id },
        });
      }
    }
    const category = this.categories.find((c) => c.id === input.categoryId);
    if (!category || (input.payer !== JOINT_PAYER && !this.people.some((p) => p.id === input.payer))) {
      return route.fulfill({ status: 400, json: { error: "validation", fields: { categoryId: "Escolha a categoria." } } });
    }
    const values = { ...input, categoryName: category.name };
    if (current) {
      const stored = this.purchases.find((p) => p.id === current.id)!;
      Object.assign(stored, values, { updatedAt: new Date().toISOString() });
      const { deleted: _deleted, ...p } = stored;
      return route.fulfill({ json: p });
    }
    const created = this.add({ ...values, createdByUserId: personId! });
    return route.fulfill({ status: 201, json: created });
  }

  private async handleDirectTaxes(route: Route, url: URL): Promise<void> {
    const method = route.request().method();
    if (url.pathname === "/api/direct-taxes") {
      if (method === "GET") {
        return route.fulfill({ json: this.listTaxes(url.searchParams) });
      }
      return this.saveTax(route, null);
    }
    const id = url.pathname.slice("/api/direct-taxes/".length);
    const current = this.directTaxes.find((t) => t.id === id && !t.deleted);
    if (!current) {
      return route.fulfill({ status: 404, json: { error: "not_found" } });
    }
    if (method === "PUT") {
      return this.saveTax(route, current);
    }
    if (method === "DELETE") {
      current.deleted = true;
      return route.fulfill({ status: 204, body: "" });
    }
    const { deleted: _deleted, ...t } = current;
    return route.fulfill({ json: t });
  }

  private listTaxes(params: URLSearchParams) {
    const from = params.get("from");
    const to = params.get("to");
    const person = params.get("person");
    const type = params.get("type");
    const sphere = params.get("sphere");
    const q = params.get("q")?.toLocaleLowerCase("pt-BR");
    const items = this.activeTaxes().filter(
      (t) =>
        (!from || t.paymentDate >= from) &&
        (!to || t.paymentDate <= to) &&
        (!person || t.payer === person) &&
        (!type || t.taxType === type) &&
        (!sphere || t.sphere === sphere) &&
        (!q ||
          (t.description ?? "").toLocaleLowerCase("pt-BR").includes(q) ||
          (t.notes ?? "").toLocaleLowerCase("pt-BR").includes(q)),
    );
    return { items, summary: summarizeDirectTaxes(items) };
  }

  private async saveTax(route: Route, current: DirectTax | null): Promise<void> {
    const req = route.request();
    const personId = req.headers()["x-person-id"];
    if (!this.people.some((p) => p.id === personId)) {
      return route.fulfill({ status: 400, json: { error: "person_unknown" } });
    }
    const result = validateDirectTaxInput(req.postDataJSON());
    if (!result.ok) {
      return route.fulfill({ status: 400, json: { error: "validation", fields: result.fields } });
    }
    const input = result.value;
    if (input.payer !== JOINT_PAYER && !this.people.some((p) => p.id === input.payer)) {
      return route.fulfill({
        status: 400,
        json: { error: "validation", fields: { payer: "Escolha quem pagou." } },
      });
    }
    if (current) {
      const stored = this.directTaxes.find((t) => t.id === current.id)!;
      Object.assign(stored, input, {
        totalCents: directTaxTotal(input),
        updatedAt: new Date().toISOString(),
      });
      const { deleted: _deleted, ...t } = stored;
      return route.fulfill({ json: t });
    }
    const created = this.addTax({ ...input, createdByUserId: personId! });
    return route.fulfill({ status: 201, json: created });
  }
}

/**
 * O e2e roda só com o `vite preview` (sem API): simula a API inteira em memória.
 * Devolve o simulador para o teste preparar dados e conferir o que foi gravado.
 */
export async function mockApi(
  page: Page,
  people: { id: string; name: string }[] = [USUARIO_A, USUARIO_B],
): Promise<FakeApi> {
  const api = new FakeApi(people);
  await page.route("**/api/**", (route) => api.handle(route));
  return api;
}

/** Deixa uma pessoa já escolhida no aparelho antes de abrir a página. */
export async function presetPerson(page: Page, id: string): Promise<void> {
  await page.addInitScript(
    ([key, value]) => {
      if (window.sessionStorage.getItem("e2e-preset") === null) {
        window.localStorage.setItem(key, value);
        window.sessionStorage.setItem("e2e-preset", "1");
      }
    },
    [PERSON_STORAGE_KEY, id] as const,
  );
}
