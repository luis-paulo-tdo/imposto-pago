import { expect, test, type Page } from "@playwright/test";
import { todayInSaoPaulo } from "@imposto-pago/shared";
import { mockApi, presetPerson, USUARIO_A, USUARIO_B, type FakeApi } from "./fixtures";

async function openForm(page: Page): Promise<FakeApi> {
  await presetPerson(page, USUARIO_A.id);
  const api = await mockApi(page);
  await page.goto("/tributos/novo");
  await expect(page.getByRole("heading", { name: "Novo tributo" })).toBeVisible();
  return api;
}

const total = (page: Page) => page.getByTestId("direct-tax-total");

test.describe("formulário de novo tributo", () => {
  test("CA-003-01: tipo IPVA preenche a esfera estadual, e dá para trocar", async ({ page }) => {
    await openForm(page);
    const sphere = page.getByLabel("Esfera");
    await expect(sphere).toHaveValue("");

    await page.getByLabel("Tipo de tributo").selectOption({ label: "IPVA" });
    await expect(sphere).toHaveValue("estadual");

    await sphere.selectOption({ label: "Federal" });
    await expect(sphere).toHaveValue("federal");

    // Tipo sem sugestão deixa a esfera para escolher.
    await page.getByLabel("Tipo de tributo").selectOption({ label: "Outro" });
    await expect(sphere).toHaveValue("");
  });

  test("CA-003-04: tipo IRRF sugere a forma 'Retido na fonte', e dá para trocar", async ({ page }) => {
    await openForm(page);
    const doc = page.getByLabel("Forma de pagamento");

    await page.getByLabel("Tipo de tributo").selectOption({ label: "IRRF retido" });
    await expect(doc).toHaveValue("retido_na_fonte");
    await expect(page.getByLabel("Esfera")).toHaveValue("federal");

    await doc.selectOption({ label: "DARF" });
    await expect(doc).toHaveValue("darf");
  });

  test("CA-003-02: principal 1.000,00 + multa 20,00 + juros 5,00 mostra e grava total R$ 1.025,00", async ({
    page,
  }) => {
    const api = await openForm(page);
    await page.getByLabel("Tipo de tributo").selectOption({ label: "IPVA" });
    await page.getByLabel("Forma de pagamento").selectOption({ label: "DAE" });
    await page.getByLabel("Valor principal (R$)").fill("1.000,00");
    await expect(total(page)).toHaveText("R$ 1.000,00");

    await page.getByText("Mais detalhes").click();
    await page.getByLabel("Multa (R$)").fill("20,00");
    await page.getByLabel("Juros (R$)").fill("5,00");
    await expect(total(page)).toHaveText("R$ 1.025,00");

    await page.getByLabel("Competência").fill("092026");
    await expect(page.getByLabel("Competência")).toHaveValue("09/2026");
    await page.getByLabel("Descrição").fill("IPVA carro — 2ª parcela");
    await page.getByRole("button", { name: "Salvar" }).click();

    await expect(page).toHaveURL(/\/tributos$/);
    expect(api.activeTaxes()).toHaveLength(1);
    expect(api.activeTaxes()[0]).toMatchObject({
      taxType: "ipva",
      sphere: "estadual",
      paymentDocument: "dae",
      referencePeriod: "2026-09-01",
      paymentDate: todayInSaoPaulo(),
      principalCents: 100000,
      fineCents: 2000,
      interestCents: 500,
      totalCents: 102500,
      description: "IPVA carro — 2ª parcela",
      payer: USUARIO_A.id,
      createdByUserId: USUARIO_A.id,
    });
  });

  test("CA-003-03: multa e juros vazios são enviados e gravados como R$ 0,00", async ({ page }) => {
    const api = await openForm(page);
    await page.getByLabel("Tipo de tributo").selectOption({ label: "IRRF retido" });
    await page.getByLabel("Valor principal (R$)").fill("350,00");
    await page.getByLabel("Quem pagou").selectOption({ label: "Usuário B" });

    const request = page.waitForRequest((r) => r.url().endsWith("/api/direct-taxes") && r.method() === "POST");
    await page.getByRole("button", { name: "Salvar" }).click();
    expect((await request).postDataJSON()).toMatchObject({ fineCents: null, interestCents: null });

    await expect(page).toHaveURL(/\/tributos$/);
    expect(api.activeTaxes()[0]).toMatchObject({
      fineCents: 0,
      interestCents: 0,
      totalCents: 35000,
      payer: USUARIO_B.id,
    });
  });

  test("erros por campo: tipo, valor principal e competência inválida", async ({ page }) => {
    const api = await openForm(page);
    await page.getByRole("button", { name: "Salvar" }).click();

    await expect(page.getByText("Escolha o tipo de tributo.")).toBeVisible();
    await expect(page.getByText("Informe o valor principal.")).toBeVisible();

    await page.getByLabel("Tipo de tributo").selectOption({ label: "IPVA" });
    await page.getByLabel("Forma de pagamento").selectOption({ label: "DAE" });
    await page.getByLabel("Valor principal (R$)").fill("100,00");
    await page.getByText("Mais detalhes").click();
    await page.getByLabel("Competência").fill("13/2026");
    await page.getByRole("button", { name: "Salvar" }).click();

    await expect(page.getByText("Competência inválida (use mm/aaaa).")).toBeVisible();
    expect(api.activeTaxes()).toHaveLength(0);
  });

  test("em 360 px cabe sem rolagem horizontal e os valores abrem o teclado numérico", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openForm(page);
    await page.getByText("Mais detalhes").click();

    for (const label of ["Valor principal (R$)", "Multa (R$)", "Juros (R$)"]) {
      await expect(page.getByLabel(label)).toHaveAttribute("inputmode", "decimal");
    }
    await expect(page.getByLabel("Competência")).toHaveAttribute("inputmode", "numeric");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });

  test("data de pagamento vem com hoje e quem pagou com a pessoa atual", async ({ page }) => {
    await openForm(page);
    await expect(page.getByLabel("Data de pagamento")).toHaveValue(todayInSaoPaulo());
    await expect(page.getByLabel("Quem pagou")).toHaveValue(USUARIO_A.id);
  });
});
