import { expect, test } from "@playwright/test";

test("CA-000-03: página inicial é exibida em português", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Imposto Pago");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await expect(
    page.getByRole("heading", { name: "Imposto Pago" }),
  ).toBeVisible();
  await expect(
    page.getByText("Registro doméstico de compras e tributos."),
  ).toBeVisible();
});
