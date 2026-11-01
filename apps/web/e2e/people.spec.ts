import { expect, test } from "@playwright/test";
import { mockApi, PERSON_STORAGE_KEY, presetPerson, USUARIO_A } from "./fixtures";

test.describe("Quem está usando?", () => {
  test("CA-001-01: sem pessoa escolhida, mostra só a tela de escolha com as pessoas da casa", async ({
    page,
  }) => {
    await mockApi(page);
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Quem está usando?" })).toBeVisible();
    const buttons = page.getByRole("button");
    await expect(buttons).toHaveText(["Usuário A", "Usuário B"]);
    await expect(page.getByTestId("current-person")).toHaveCount(0);
    await expect(page.getByTestId("status")).toHaveCount(0);
  });

  test("CA-001-07: a tela de escolha nunca mostra Casa (conjunto)", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Quem está usando?" })).toBeVisible();
    await expect(page.getByText("Casa (conjunto)")).toHaveCount(0);
    await expect(page.getByText(/conjunto/i)).toHaveCount(0);
  });

  test("CA-001-02: a escolha continua ao fechar e reabrir o navegador", async ({ context, page }) => {
    await mockApi(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Usuário A" }).click();
    await expect(page.getByTestId("current-person")).toHaveText("Usuário A");
    await page.close();

    const reopened = await context.newPage();
    await mockApi(reopened);
    await reopened.goto("/");

    await expect(reopened.getByTestId("current-person")).toHaveText("Usuário A");
    await expect(reopened.getByRole("heading", { name: "Quem está usando?" })).toHaveCount(0);
  });

  test("CA-001-05: pessoa guardada que não existe mais volta para a tela de escolha", async ({
    page,
  }) => {
    await presetPerson(page, "11111111-2222-4333-8444-555555555555");
    await mockApi(page);
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Quem está usando?" })).toBeVisible();
    await expect
      .poll(() => page.evaluate((key) => window.localStorage.getItem(key), PERSON_STORAGE_KEY))
      .toBeNull();
  });

  test("sem pessoas cadastradas, orienta a rodar o cadastro inicial", async ({ page }) => {
    await mockApi(page, []);
    await page.goto("/");

    await expect(page.getByText("Nenhuma pessoa cadastrada.", { exact: false })).toBeVisible();
  });

  test("pessoa válida já escolhida abre direto o app", async ({ page }) => {
    await presetPerson(page, USUARIO_A.id);
    await mockApi(page);
    await page.goto("/");

    await expect(page.getByTestId("current-person")).toHaveText("Usuário A");
  });
});
