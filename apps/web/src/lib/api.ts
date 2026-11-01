import { personSchema, type Person } from "@imposto-pago/shared";
import { loadPersonId } from "./person";

/** `fetch` da API: envia a pessoa escolhida no cabeçalho `X-Person-Id` (spec 001). */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const personId = loadPersonId();
  if (personId) {
    headers.set("X-Person-Id", personId);
  }
  const res = await fetch(path, { ...init, headers });
  if (!res.ok) {
    throw new Error(`Falha ao chamar ${path}: ${res.status}`);
  }
  return res;
}

/** Pessoas da casa, para a tela "Quem está usando?". */
export async function fetchPeople(): Promise<Person[]> {
  const res = await apiFetch("/api/people");
  return personSchema.array().parse(await res.json());
}
