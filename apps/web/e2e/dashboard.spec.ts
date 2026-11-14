import { expect, test, type Page } from "@playwright/test";
import { monthRange, periodPreset, todayInSaoPaulo } from "@imposto-pago/shared";
import { categoriaId, mockApi, presetPerson, USUARIO_A, USUARIO_B, type FakeApi } from "./fixtures";

// Massa da spec 004, no mês atual (para "Este mês" não envelhecer).
const today = todayInSaoPaulo();
const dia1 = monthRange(today).from;

function massa(api: FakeApi) {
  api.add({
    purchaseDate: dia1,
    totalCents: 10000,
    taxTotalCents: 3000,
    taxFederalCents: 1200,
    taxStateCents: 1800,
    categoryId: categoriaId("Mercado"),
    categoryName: "Mercado",
    payer: USUARIO_A.id,
  });
  api.add({
    purchaseDate: dia1,
    merchantName: "Restaurante K",
    totalCents: 5000,
    taxTotalCents: null,
    taxSource: "desconhecido",
    categoryId: categoriaId("Restaurante"),
    categoryName: "Restaurante",
    payer: USUARIO_B.id,
  });
  api.addTax({
    paymentDate: dia1,
    taxType: "ipva",
    sphere: "estadual",
    principalCents: 100000,
    fineCents: 2000,
    interestCents: 500,
    payer: USUARIO_A.id,
  });
}

async function open(page: Page, path = "/", setup: (api: FakeApi) => void = massa): Promise<FakeApi> {
  await presetPerson(page, USUARIO_A.id);
  const api = await mockApi(page);
  setup(api);
  await page.goto(path);
  return api;
}

test.describe("painel na tela inicial", () => {
  test("CA-004-14: abrir o app mostra o painel do mês atual com os atalhos de lançamento", async ({ page }) => {
    await open(page);
    await expect(page.getByLabel("Período", { exact: true })).toHaveValue("este_mes");
    for (const name of ["Lançar compra", "Lançar tributo", "Ver compras", "Ver tributos"]) {
      await expect(page.getByRole("navigation", { name: "Atalhos" }).getByRole("link", { name })).toBeVisible();
    }
    await expect(page.getByTestId("total-tax")).toHaveText("R$ 1.030,00");
  });

  test("CA-004-01: números do período", async ({ page }) => {
    await open(page);
    await expect(page.getByTestId("purchases")).toHaveText("R$ 150,00");
    await expect(page.getByTestId("embedded-tax")).toHaveText("R$ 30,00");
    await expect(page.getByTestId("direct-tax")).toHaveText("R$ 1.000,00");
    await expect(page.getByTestId("fines-interest")).toHaveText("R$ 25,00");
    await expect(page.getByTestId("total-tax")).toHaveText("R$ 1.030,00");
  });

  test("CA-004-02: carga sobre consumo 30,0% e aviso de compra sem tributo informado", async ({ page }) => {
    await open(page);
    await expect(page.getByTestId("consumption-load")).toHaveText("30,0%");
    await expect(page.getByTestId("untaxed")).toHaveText("1 compra sem tributo informado");
  });

  test("CA-004-09: imposto sobre tudo o que saiu do bolso 87,7%", async ({ page }) => {
    await open(page);
    await expect(page.getByTestId("out-of-pocket-share")).toHaveText("87,7%");
    await expect(page.getByText("R$ 1.030,00 de R$ 1.175,00")).toBeVisible();
  });

  test("CA-004-04: filtro pessoa = Usuário A fica na URL e vale para todos os números", async ({ page }) => {
    await open(page);
    await page.getByLabel("Quem pagou").selectOption(USUARIO_A.id);
    await expect(page).toHaveURL(new RegExp(`person=${USUARIO_A.id}`));
    await expect(page.getByTestId("purchases")).toHaveText("R$ 100,00");
    await expect(page.getByTestId("embedded-tax")).toHaveText("R$ 30,00");
    await expect(page.getByTestId("direct-tax")).toHaveText("R$ 1.000,00");
    await expect(page.getByTestId("untaxed")).toHaveCount(0);
  });

  test("CA-004-13: filtro \"Casa (conjunto)\" mostra só o conjunto; Usuário A não muda", async ({ page }) => {
    await open(page, "/", (api) => {
      massa(api);
      api.add({ purchaseDate: dia1, totalCents: 4000, taxTotalCents: 400, payer: "joint" });
    });
    await page.getByLabel("Quem pagou").selectOption("joint");
    await expect(page.getByTestId("purchases")).toHaveText("R$ 40,00");
    await expect(page.getByTestId("total-tax")).toHaveText("R$ 4,00");
    await page.getByLabel("Quem pagou").selectOption(USUARIO_A.id);
    await expect(page.getByTestId("purchases")).toHaveText("R$ 100,00");
    await expect(page.getByTestId("total-tax")).toHaveText("R$ 1.030,00");
  });

  test("filtros na URL: voltar de outra tela mantém o filtro", async ({ page }) => {
    await open(page);
    await page.getByLabel("Quem pagou").selectOption(USUARIO_B.id);
    await page.getByRole("link", { name: "Ver compras" }).click();
    await expect(page).toHaveURL(/\/compras/);
    await page.goBack();
    await expect(page.getByLabel("Quem pagou")).toHaveValue(USUARIO_B.id);
    await expect(page.getByTestId("purchases")).toHaveText("R$ 50,00");
  });

  test("períodos prontos e personalizado", async ({ page }) => {
    const anterior = periodPreset("mes_anterior", today);
    await open(page, "/", (api) => {
      massa(api);
      api.add({ purchaseDate: anterior.from, totalCents: 2000, taxTotalCents: 200 });
    });
    await page.getByLabel("Período", { exact: true }).selectOption("mes_anterior");
    await expect(page).toHaveURL(/periodo=mes_anterior/);
    await expect(page.getByTestId("purchases")).toHaveText("R$ 20,00");

    await page.getByLabel("Período", { exact: true }).selectOption("personalizado");
    await page.getByLabel("De", { exact: true }).fill(anterior.from);
    await page.getByLabel("Até", { exact: true }).fill(monthRange(today).to);
    await expect(page.getByTestId("purchases")).toHaveText("R$ 170,00");

    await page.getByLabel("De", { exact: true }).fill(monthRange(today).to);
    await page.getByLabel("Até", { exact: true }).fill(anterior.from);
    await expect(page.getByRole("alert")).toContainText("Período inválido");
  });

  test("CA-004-06: período sem lançamentos mostra R$ 0,00, \"—\" e convite para lançar", async ({ page }) => {
    await open(page, "/", () => {});
    await expect(page.getByTestId("total-tax")).toHaveText("R$ 0,00");
    await expect(page.getByTestId("purchases")).toHaveText("R$ 0,00");
    await expect(page.getByTestId("fines-interest")).toHaveText("R$ 0,00");
    await expect(page.getByTestId("consumption-load")).toHaveText("—");
    await expect(page.getByTestId("out-of-pocket-share")).toHaveText("—");
    await expect(page.getByTestId("empty")).toContainText("Nada lançado neste período");
  });

  test("CA-004-14: em 360 px o painel cabe sem rolagem horizontal", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await open(page);
    await expect(page.getByTestId("total-tax")).toHaveText("R$ 1.030,00");
    await expect(page.getByRole("link", { name: "Lançar compra" }).first()).toBeInViewport();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test.describe("divisões", () => {
    const rows = (page: Page, block: string) =>
      page.getByRole("region", { name: block, exact: true }).getByTestId("breakdown-row");

    test("CA-004-03: por esfera — federal 12,00, estadual 1.018,00, municipal e sem esfera zerados", async ({ page }) => {
      await open(page);
      await expect(rows(page, "Por esfera")).toHaveText([
        "FederalR$ 12,00",
        "EstadualR$ 1.018,00",
        "MunicipalR$ 0,00",
        "Embutido sem esferaR$ 0,00",
      ]);
    });

    test("CA-004-08: compra só com o total de tributos aparece em \"Embutido sem esfera\"", async ({ page }) => {
      await open(page, "/", (api) => {
        massa(api);
        api.add({ purchaseDate: dia1, totalCents: 2000, taxTotalCents: 400 });
      });
      await expect(rows(page, "Por esfera").last()).toHaveText("Embutido sem esferaR$ 4,00");
    });

    test("CA-004-10: por pessoa — A, B com compra sem tributo e Casa (conjunto) zerada", async ({ page }) => {
      await open(page);
      await expect(rows(page, "Por pessoa")).toHaveText([
        "Usuário AImpostos R$ 1.030,00Gasto R$ 100,00",
        "Usuário BImpostos R$ 0,00Gasto R$ 50,00 · 1 compra sem tributo informado",
        "Casa (conjunto)Impostos R$ 0,00Gasto R$ 0,00",
      ]);
    });

    test("CA-004-11: por categoria — Mercado 100/30; Restaurante não informado", async ({ page }) => {
      await open(page);
      await expect(rows(page, "Por categoria")).toHaveText([
        "MercadoImpostos R$ 30,00Gasto R$ 100,00",
        "RestauranteImpostos não informadoGasto R$ 50,00",
      ]);
    });

    test("CA-004-12: por tipo de tributo — IPVA 1.000,00 e multas e juros à parte", async ({ page }) => {
      await open(page);
      await expect(rows(page, "Por tipo de tributo")).toHaveText([
        "IPVAR$ 1.000,00",
        "Multas e juros (à parte)R$ 25,00",
      ]);
    });

    test("CA-004-07: compra excluída sai de todos os números do painel", async ({ page }) => {
      const api = await open(page);
      await expect(page.getByTestId("purchases")).toHaveText("R$ 150,00");
      const mercado = api.active().find((p) => p.categoryName === "Mercado")!;
      await page.goto(`/compras/${mercado.id}`);
      await page.getByRole("button", { name: "Excluir compra" }).click();
      await page.getByRole("dialog", { name: "Excluir esta compra?" }).getByRole("button", { name: "Excluir" }).click();
      await expect(page).toHaveURL(/\/compras$/);
      await page.getByRole("link", { name: "Início" }).click();
      await expect(page.getByTestId("purchases")).toHaveText("R$ 50,00");
      await expect(page.getByTestId("embedded-tax")).toHaveText("R$ 0,00");
      await expect(rows(page, "Por esfera").first()).toHaveText("FederalR$ 0,00");
      await expect(rows(page, "Por categoria")).toHaveText(["RestauranteImpostos não informadoGasto R$ 50,00"]);
    });
  });

  test.describe("gráfico mensal", () => {
    const meses = (page: Page) => page.getByRole("region", { name: "Mês a mês" }).getByTestId("chart-month");

    test("CA-004-05: \"Este ano\" mostra uma coluna por mês até o atual, com impostos empilhados", async ({ page }) => {
      await open(page, "/?periodo=este_ano");
      const mesAtual = Number(today.slice(5, 7));
      await expect(meses(page)).toHaveCount(mesAtual);
      const atual = meses(page).last();
      await expect(atual).toHaveAttribute(
        "aria-label",
        /: saiu do bolso R\$ 1\.175,00; impostos embutidos R\$ 30,00; impostos diretos R\$ 1\.000,00; restante R\$ 145,00$/,
      );
      await expect(page.getByRole("list", { name: "Legenda" })).toContainText("Impostos embutidos");
    });

    test("CA-004-05: meses sem lançamento aparecem zerados", async ({ page }) => {
      const anterior = periodPreset("mes_anterior", today);
      await open(page, `/?periodo=personalizado&from=${anterior.from}&to=${monthRange(today).to}`);
      await expect(meses(page)).toHaveCount(2);
      await expect(meses(page).first()).toHaveAttribute("aria-label", /saiu do bolso R\$ 0,00/);
    });

    test("CA-004-14: em 360 px, o ano inteiro no gráfico cabe sem rolagem horizontal", async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      await open(page, `/?periodo=ano_anterior`);
      await expect(meses(page)).toHaveCount(12);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });

  test("CA-004-14: em 360 px, nome com detalhe longo nas divisões fica numa linha só", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await open(page, "/", (api) => {
      massa(api);
      api.add({ purchaseDate: dia1, totalCents: 365000, taxTotalCents: null, taxSource: "desconhecido", payer: USUARIO_B.id });
    });
    const nome = page
      .getByRole("region", { name: "Por pessoa", exact: true })
      .getByText("Usuário B", { exact: true });
    const box = (await nome.boundingBox())!;
    // Uma linha de texto (~24 px); antes do ajuste, o nome quebrava letra por letra.
    expect(box.height).toBeLessThan(30);
  });
});
