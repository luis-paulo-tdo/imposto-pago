import {
  categorySchema,
  dashboardSchema,
  directTaxListSchema,
  directTaxSchema,
  merchantListSchema,
  personSchema,
  purchaseListSchema,
  purchaseSchema,
  type Category,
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
    readonly body: { error?: string; fields?: Record<string, string>; existingId?: string },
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

export async function fetchPurchases(filters: PurchaseFilters): Promise<PurchaseList> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) {
      params.set(key, value);
    }
  }
  const query = params.toString();
  const res = await apiFetch(`/api/purchases${query ? `?${query}` : ""}`);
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
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) {
      params.set(key, value);
    }
  }
  const query = params.toString();
  const res = await apiFetch(`/api/direct-taxes${query ? `?${query}` : ""}`);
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
