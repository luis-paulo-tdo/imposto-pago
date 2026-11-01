import type { Page } from "@playwright/test";

/** Pessoas fictícias usadas nos testes (nomes reais nunca entram no repositório). */
export const USUARIO_A = { id: "6f1c1f0e-8b7a-4c3d-9e2f-1a2b3c4d5e6f", name: "Usuário A" };
export const USUARIO_B = { id: "0d9e8f7a-6b5c-4d3e-8f1a-2b3c4d5e6f70", name: "Usuário B" };

export const PERSON_STORAGE_KEY = "imposto-pago.person-id";

/**
 * O e2e roda só com o `vite preview` (sem API): simula `GET /api/people`
 * e `GET /api/health` com o mesmo formato da API real.
 */
export async function mockApi(
  page: Page,
  people: { id: string; name: string }[] = [USUARIO_A, USUARIO_B],
): Promise<void> {
  await page.route("**/api/people", (route) => route.fulfill({ json: people }));
  await page.route("**/api/health", (route) =>
    route.fulfill({ json: { status: "ok", db: "ok", time: new Date().toISOString() } }),
  );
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
