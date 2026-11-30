import {
  categorySchema,
  categoryUsageListSchema,
  dashboardSchema,
  directTaxListSchema,
  directTaxSchema,
  merchantListSchema,
  personSchema,
  purchaseListSchema,
  purchaseSchema,
  type Category,
  type CategoryUsage,
  type Dashboard,
  type DirectTax,
  type DirectTaxInputRaw,
  type DirectTaxList,
  type Person,
  type Purchase,
  type PurchaseInputRaw,
  type PurchaseList,
} from "@imposto-pago/shared";
import { loadPersonId } from "./person";

/** Resposta de erro da API, com o corpo já lido (ex.: 400 `validation`, 409 `duplicate_access_key`). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: {
      error?: string;
      fields?: Record<string, string>;
      existingId?: string;
      /** Mensagem pt-BR pronta para a tela (ex.: 409 `category_in_use`). */
      message?: string;
    },
  ) {
    super(`Erro ${status}: ${body.error ?? "desconhecido"}`);
  }
}

/** `fetch` da API: envia a pessoa escolhida no cabeçalho `X-Person-Id` (spec 001). */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const personId = loadPersonId();
  if (personId) {
    headers.set("X-Person-Id", personId);
  }
  if (init.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(path, { ...init, headers });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as ApiError["body"];
    throw new ApiError(res.status, body);
  }
  return res;
}

/** Pessoas da casa, para a tela "Quem está usando?". */
export async function fetchPeople(): Promise<Person[]> {
  const res = await apiFetch("/api/people");
  return personSchema.array().parse(await res.json());
}

export async function fetchCategories(): Promise<Category[]> {
  const res = await apiFetch("/api/categories");
  return categorySchema.array().parse(await res.json());
}

/** Categorias com quantas compras usam cada uma (tela de categorias — spec 005). */
export async function fetchCategoryUsage(): Promise<CategoryUsage[]> {
  const res = await apiFetch("/api/categories?usage=true");
  return categoryUsageListSchema.parse(await res.json());
}

export async function createCategory(name: string): Promise<Category> {
  const res = await apiFetch("/api/categories", { method: "POST", body: JSON.stringify({ name }) });
  return categorySchema.parse(await res.json());
}

export async function renameCategory(id: string, name: string): Promise<Category> {
  const res = await apiFetch(`/api/categories/${id}`, { method: "PUT", body: JSON.stringify({ name }) });
  return categorySchema.parse(await res.json());
}

export async function deleteCategory(id: string): Promise<void> {
  await apiFetch(`/api/categories/${id}`, { method: "DELETE" });
}

export async function fetchMerchants(): Promise<string[]> {
  const res = await apiFetch("/api/merchants");
  return merchantListSchema.parse(await res.json());
}

export interface PurchaseFilters {
  from?: string;
  to?: string;
  person?: string;
  category?: string;
  q?: string;
}

/** `?a=1&b=2` só com os filtros preenchidos (ou vazio). */
function queryString(filters: object): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (typeof value === "string" && value) {
      params.set(key, value);
    }
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

/**
 * Endereço do CSV com os mesmos filtros da lista (spec 005, R4). É um link comum
 * (`<a download>`): o navegador baixa o arquivo, sem JavaScript de arquivo.
 */
export function exportUrl(list: "purchases", filters: PurchaseFilters): string;
export function exportUrl(list: "direct-taxes", filters: DirectTaxFilters): string;
export function exportUrl(list: "purchases" | "direct-taxes", filters: object): string {
  return `/api/export/${list}.csv${queryString(filters)}`;
}

export async function fetchPurchases(filters: PurchaseFilters): Promise<PurchaseList> {
  const query = queryString(filters);
  const res = await apiFetch(`/api/purchases${query}`);
  return purchaseListSchema.parse(await res.json());
}

export async function fetchPurchase(id: string): Promise<Purchase> {
  const res = await apiFetch(`/api/purchases/${id}`);
  return purchaseSchema.parse(await res.json());
}

/** Cria (sem `id`) ou edita (com `id`) uma compra. */
export async function savePurchase(body: PurchaseInputRaw, id?: string): Promise<Purchase> {
  const res = await apiFetch(id ? `/api/purchases/${id}` : "/api/purchases", {
    method: id ? "PUT" : "POST",
    body: JSON.stringify(body),
  });
  return purchaseSchema.parse(await res.json());
}

export async function deletePurchase(id: string): Promise<void> {
  await apiFetch(`/api/purchases/${id}`, { method: "DELETE" });
}

export interface DirectTaxFilters {
  from?: string;
  to?: string;
  person?: string;
  type?: string;
  sphere?: string;
  q?: string;
}

export async function fetchDirectTaxes(filters: DirectTaxFilters): Promise<DirectTaxList> {
  const res = await apiFetch(`/api/direct-taxes${queryString(filters)}`);
  return directTaxListSchema.parse(await res.json());
}

export async function fetchDirectTax(id: string): Promise<DirectTax> {
  const res = await apiFetch(`/api/direct-taxes/${id}`);
  return directTaxSchema.parse(await res.json());
}

/** Cria (sem `id`) ou edita (com `id`) um tributo direto. */
export async function saveDirectTax(body: DirectTaxInputRaw, id?: string): Promise<DirectTax> {
  const res = await apiFetch(id ? `/api/direct-taxes/${id}` : "/api/direct-taxes", {
    method: id ? "PUT" : "POST",
    body: JSON.stringify(body),
  });
  return directTaxSchema.parse(await res.json());
}

export async function deleteDirectTax(id: string): Promise<void> {
  await apiFetch(`/api/direct-taxes/${id}`, { method: "DELETE" });
}

export interface DashboardFilters {
  from: string;
  to: string;
  person?: string;
}

/** Painel do período (spec 004). */
export async function fetchDashboard(filters: DashboardFilters): Promise<Dashboard> {
  const params = new URLSearchParams({ from: filters.from, to: filters.to });
  if (filters.person) {
    params.set("person", filters.person);
  }
  const res = await apiFetch(`/api/dashboard?${params.toString()}`);
  return dashboardSchema.parse(await res.json());
}
