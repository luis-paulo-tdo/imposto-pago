import { expect, test } from "@playwright/test";
import { mockApi, PERSON_STORAGE_KEY, presetPerson, USUARIO_A, USUARIO_B } from "./fixtures";

test.describe("cabeçalho", () => {
  test("CA-001-03: tocar no nome e escolher outra pessoa troca a pessoa atual", async ({ page }) => {
    await presetPerson(page, USUARIO_A.id);
    await mockApi(page);
    await page.goto("/");
    await expect(page.getByTestId("current-person")).toHaveText("Usuário A");

    await page.getByRole("button", { name: /Pessoa atual: Usuário A/ }).click();
    const menu = page.getByRole("menu", { name: "Trocar de pessoa" });
    await expect(menu.getByRole("menuitem")).toHaveText(["Usuário B", "Categorias"]);
    await menu.getByRole("menuitem", { name: "Usuário B" }).click();

    await expect(page.getByTestId("current-person")).toHaveText("Usuário B");
    await expect(menu).toHaveCount(0);
    expect(
      await page.evaluate((key) => window.localStorage.getItem(key), PERSON_STORAGE_KEY),
    ).toBe(USUARIO_B.id);
  });

  test("Esc fecha a lista sem trocar", async ({ page }) => {
    await presetPerson(page, USUARIO_A.id);
    await mockApi(page);
    await page.goto("/");

    await page.getByRole("button", { name: /Pessoa atual/ }).click();
    await page.keyboard.press("Escape");

    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(page.getByTestId("current-person")).toHaveText("Usuário A");
  });

  test("CA-001-03: funciona em 360 px sem rolagem horizontal, com nome longo", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const longo = { id: USUARIO_B.id, name: "Usuário B com um nome bem comprido de 40" };
    await presetPerson(page, USUARIO_A.id);
    await mockApi(page, [USUARIO_A, longo]);
    await page.goto("/");

    await page.getByRole("button", { name: /Pessoa atual/ }).click();
    await page.getByRole("menuitem", { name: longo.name }).click();

    await expect(page.getByTestId("current-person")).toHaveText(longo.name);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
});
