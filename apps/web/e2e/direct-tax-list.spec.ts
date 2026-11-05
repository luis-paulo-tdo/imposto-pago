import { monthRange, todayInSaoPaulo } from "@imposto-pago/shared";
import { expect, test, type Page } from "@playwright/test";
import { mockApi, presetPerson, USUARIO_A, USUARIO_B, type FakeApi } from "./fixtures";

/** Um dia do mês anterior ao atual (fica fora do filtro padrão). */
function lastMonthDay(): string {
  const { from } = monthRange(todayInSaoPaulo());
  const d = new Date(`${from}T12:00:00Z`);
  d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

async function openList(page: Page, prepare: (api: FakeApi) => void, path = "/tributos"): Promise<FakeApi> {
  await presetPerson(page, USUARIO_A.id);
  const api = await mockApi(page);
  prepare(api);
  await page.goto(path);
  return api;
}

const titles = (page: Page) => page.getByTestId("direct-tax-item").locator("span.truncate");

test.describe("lista de tributos diretos", () => {
  test("CA-003-05: competência 09/2026 paga em 15/10/2026 aparece em outubro, não em setembro", async ({
    page,
  }) => {
    await openList(
      page,
      (api) => {
        api.addTax({
          taxType: "ipva",
          referencePeriod: "2026-09-01",
          paymentDate: "2026-10-15",
          principalCents: 100000,
          fineCents: 2000,
          interestCents: 500,
          description: "IPVA carro — 2ª parcela",
        });
      },
      "/tributos?from=2026-10-01&to=2026-10-31",
    );

    const item = page.getByTestId("direct-tax-item");
    await expect(item).toHaveCount(1);
    await expect(item.locator("span.truncate")).toHaveText("IPVA carro — 2ª parcela");
    await expect(item).toContainText("15/10/2026");
    await expect(item.getByTestId("reference-period")).toHaveText(" · Competência 09/2026");
    await expect(item.getByTestId("principal")).toHaveText("R$ 1.000,00");
    await expect(item.getByTestId("fine-interest")).toHaveText("R$ 25,00");
    await expect(item.getByTestId("total")).toHaveText("R$ 1.025,00");
    await expect(page.getByTestId("summary-principal")).toHaveText("R$ 1.000,00");
    await expect(page.getByTestId("summary-fine-interest")).toHaveText("R$ 25,00");
    await expect(page.getByTestId("summary-total")).toHaveText("R$ 1.025,00");

    await page.getByLabel("De", { exact: true }).fill("2026-09-01");
    await page.getByLabel("Até", { exact: true }).fill("2026-09-30");
    await expect(page.getByText("Nenhum tributo com esses filtros.")).toBeVisible();
  });

  test("CA-003-06: abre no mês atual e filtra por pessoa, Casa (conjunto), tipo, esfera e busca", async ({
    page,
  }) => {
    await openList(page, (api) => {
      api.addTax({ description: "Mês passado", paymentDate: lastMonthDay() });
      api.addTax({ taxType: "ipva", sphere: "estadual", description: "IPVA carro", payer: USUARIO_A.id });
      api.addTax({
        taxType: "irrf",
        sphere: "federal",
        paymentDocument: "retido_na_fonte",
        description: "Holerite",
        payer: USUARIO_B.id,
      });
      api.addTax({
        taxType: "iptu",
        sphere: "municipal",
        paymentDocument: "carne",
        description: "IPTU casa",
        payer: "joint",
        notes: "pago no mesmo dia do ipva",
      });
    });

    await expect(titles(page)).toHaveText(["IPTU casa", "Holerite", "IPVA carro"]);

    await page.getByLabel("Quem pagou").selectOption({ label: "Casa (conjunto)" });
    await expect(titles(page)).toHaveText(["IPTU casa"]);
    await expect(page.getByTestId("direct-tax-item")).toContainText("Casa (conjunto)");

    await page.getByLabel("Quem pagou").selectOption({ label: "Todos" });
    await page.getByLabel("Tipo").selectOption({ label: "IRRF retido" });
    await expect(titles(page)).toHaveText(["Holerite"]);

    await page.getByLabel("Tipo").selectOption({ label: "Todos" });
    await page.getByLabel("Esfera").selectOption({ label: "Estadual" });
    await expect(titles(page)).toHaveText(["IPVA carro"]);

    await page.getByLabel("Esfera").selectOption({ label: "Todas" });
    await page.getByLabel("Buscar").fill("ipva");
    await expect(titles(page)).toHaveText(["IPTU casa", "IPVA carro"]);
    await expect(page).toHaveURL(/q=ipva/);

    await page.getByLabel("Buscar").fill("");
    await page.getByLabel("De", { exact: true }).fill(lastMonthDay());
    await expect(titles(page)).toHaveText(["IPTU casa", "Holerite", "IPVA carro", "Mês passado"]);
  });

  test("sem descrição, o item mostra o tipo; multa e juros zerados aparecem como —", async ({ page }) => {
    await openList(page, (api) => {
      api.addTax({ taxType: "inss", sphere: "federal", paymentDocument: "gps", principalCents: 30000 });
    });
    const item = page.getByTestId("direct-tax-item");
    await expect(item.locator("span.truncate")).toHaveText("INSS");
    await expect(item.getByTestId("fine-interest")).toHaveText("—");
    await expect(item.getByTestId("reference-period")).toHaveCount(0);
  });

  test("filtros ficam na URL: voltar do lançamento mantém o filtro", async ({ page }) => {
    await openList(page, (api) => {
      api.addTax({ description: "IPVA carro" });
      api.addTax({ description: "IPTU casa" });
    });
    await page.getByLabel("Buscar").fill("iptu");
    await expect(page.getByTestId("direct-tax-item")).toHaveCount(1);
    await page.getByTestId("direct-tax-item").first().click();
    await expect(page).toHaveURL(/\/tributos\/[0-9a-f-]+$/);

    await page.goBack();

    await expect(page.getByLabel("Buscar")).toHaveValue("iptu");
    await expect(page.getByTestId("direct-tax-item")).toHaveCount(1);
  });

  test("em 360 px a lista e os filtros cabem sem rolagem horizontal", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openList(page, (api) => {
      api.addTax({
        description: "Descrição bem comprida de um tributo qualquer para testar",
        principalCents: 1234567,
        fineCents: 12345,
        interestCents: 6789,
        referencePeriod: "2026-09-01",
      });
    });
    await expect(page.getByTestId("direct-tax-item")).toHaveCount(1);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
});
