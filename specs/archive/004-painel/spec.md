# Spec 004 — Painel por período

| Campo | Valor |
|---|---|
| Status | Concluída |
| Depende de | 002, 003 |
| Última atualização | 2026-11-14 |

## Contexto
É o motivo do app existir: ver quanto do que a casa pagou virou imposto.

## Objetivo
Para qualquer período, mostrar os totais e as divisões que explicam o peso dos impostos.

## Histórias de usuário
- **H1.** Quero ver, para o mês, quanto gastei e quanto disso foi imposto.
- **H2.** Quero comparar meses e ver o ano inteiro (nesta versão, pelo gráfico mensal; sem tabela de diferenças entre meses).
- **H3.** Quero ver por pessoa, por esfera (federal/estadual/municipal), por categoria e por tipo de tributo.
- **H4.** Quero saber quantas compras ficaram sem imposto informado, para não me iludir com o percentual.

## Regras de negócio
- **R1.** Fórmulas em `docs/modelo-de-dados.md`, seção "Cálculos do painel".
- **R2.** Carga sobre consumo usa só as compras com tributo informado.
- **R3.** Multas e juros aparecem à parte e **não** entram no "total de impostos".
- **R4.** Períodos prontos: este mês, mês anterior, este ano, ano anterior; e intervalo personalizado.
- **R5.** Filtro opcional por pessoa aplica-se a todos os números da tela. "Casa (conjunto)" é uma opção própria do filtro e da quebra por pessoa, sem dividir valores entre as pessoas (spec 001, R6).
- **R6.** Período sem dados mostra zeros e uma mensagem convidando a lançar, sem erro.
- **R7.** O painel é a **tela inicial** do app (como um dashboard). Os atalhos atuais do Início (lançar e ver compras e
  tributos) continuam na tela.
- **R8.** Indicador secundário (Q1): **impostos ÷ tudo o que saiu do bolso** no período, exibido abaixo da carga sobre
  consumo e com texto que o diferencie dela. "Tudo o que saiu do bolso" = gasto em compras (todas, inclusive sem tributo informado) + impostos diretos + multas e
  juros; o numerador é o total de impostos (sem multas e juros, R3).
- **R9.** Divisão por categoria vale só para compras (tributos diretos não têm categoria); divisão por tipo de tributo vale
  só para tributos diretos, com multas e juros mostrados à parte (R3).

## Critérios de aceite
Massa de teste (outubro/2026):
- Compra A: total R$ 100,00, tributos R$ 30,00 (federal 12,00 · estadual 18,00), categoria Mercado, paga pelo Usuário A
- Compra B: total R$ 50,00, tributos não informados, categoria Restaurante, paga pelo Usuário B
- Tributo C: IPVA, principal R$ 1.000,00, multa R$ 20,00, juros R$ 5,00, pago em 10/10/2026 pelo Usuário A

- **CA-004-01** — Dado a massa acima e o período outubro/2026, então: gasto em compras R$ 150,00; impostos embutidos R$ 30,00; impostos diretos R$ 1.000,00; multas e juros R$ 25,00; total de impostos R$ 1.030,00.
- **CA-004-02** — Dado a massa acima, então a carga sobre consumo é 30,0% (30 ÷ 100) e aparece o aviso "1 compra sem tributo informado".
- **CA-004-03** — Dado a massa acima, então a divisão por esfera mostra federal R$ 12,00, estadual R$ 1.018,00, municipal R$ 0,00 e "embutido sem esfera" R$ 0,00.
- **CA-004-04** — Dado o filtro pessoa = Usuário A, então gasto R$ 100,00, impostos embutidos R$ 30,00, impostos diretos R$ 1.000,00.
- **CA-004-05** — Dado o período "este ano", então o gráfico mensal mostra uma coluna por mês até o mês atual, com altura
  igual a tudo o que saiu do bolso no mês e os impostos empilhados na base em embutidos e diretos; o restante (parte sem
  imposto das compras + multas e juros) aparece por cima, em cinza (com a massa: outubro com coluna de R$ 1.175,00,
  embutidos R$ 30,00 + diretos R$ 1.000,00 = R$ 1.030,00 de impostos e R$ 145,00 de restante).
- **CA-004-06** — Dado um período sem lançamentos, então todos os valores aparecem como R$ 0,00 e a carga como "—".
- **CA-004-07** — Dado uma compra excluída, então ela não entra em nenhum número do painel.
- **CA-004-08** — Dado uma compra com só o total de tributos (sem esferas), então esse valor aparece em "embutido sem esfera" na divisão por esfera.
- **CA-004-09** — Dado a massa acima, então o indicador "impostos ÷ tudo o que saiu do bolso" mostra 87,7%
  (R$ 1.030,00 ÷ R$ 1.175,00 = compras 150,00 + tributos diretos 1.000,00 + multas e juros 25,00).
- **CA-004-10** — Dado a massa acima, então a divisão por pessoa mostra: Usuário A — gasto R$ 100,00, impostos R$ 1.030,00;
  Usuário B — gasto R$ 50,00, impostos R$ 0,00 e "1 compra sem tributo informado"; Casa (conjunto) — tudo R$ 0,00.
- **CA-004-11** — Dado a massa acima, então a divisão por categoria mostra Mercado — gasto R$ 100,00, impostos R$ 30,00;
  Restaurante — gasto R$ 50,00, impostos "não informado".
- **CA-004-12** — Dado a massa acima, então a divisão por tipo de tributo mostra IPVA R$ 1.000,00, com multas e juros
  R$ 25,00 à parte.
- **CA-004-13** — Dado a massa acima mais a compra D (total R$ 40,00, tributos R$ 4,00, paga por "Casa (conjunto)"), então
  a divisão por pessoa mostra Casa (conjunto) com gasto R$ 40,00 e impostos R$ 4,00; o filtro "Casa (conjunto)" mostra só
  esses valores; e o filtro Usuário A continua igual ao CA-004-04 (nada do conjunto é dividido entre as pessoas).
- **CA-004-14** — Ao abrir o app (com a pessoa já escolhida), a tela inicial é o painel do mês atual, com os atalhos de
  lançamento visíveis; em 360 px cabe sem rolagem horizontal.

## Fora de escopo
- Metas, alertas, comparação com média nacional, projeções.

## Perguntas em aberto
- [x] **Q1.** Mostrar também "impostos ÷ tudo o que saiu do bolso" (compras + tributos diretos)? **Resposta (2026-11-14): sim**, como indicador secundário (R8).
- [x] **Q2.** O que entra no "tudo o que saiu do bolso" do R8? **Resposta (2026-11-14): conforme a proposta** — compras
  (todas, inclusive as sem tributo informado) + tributos diretos (principal) + multas e juros, ou seja, todo dinheiro
  lançado no período. O numerador é o "total de impostos" (sem multas e juros, R3). Com a massa: 1.030 ÷ 1.175 = 87,7% (CA-004-09).
- [x] **Q3.** No gráfico mensal (CA-004-05), os impostos aparecem numa barra só ou separados em embutidos e diretos?
  **Resposta (2026-11-14): empilhados (embutidos + diretos)**; o foco é quanto foi pago de imposto, sem quebra por categoria no gráfico.
- [x] **Q4.** Comparar meses (H2): **resposta (2026-11-14): só o gráfico mensal por enquanto**.
- [x] **Q5.** Onde fica o painel? **Resposta (2026-11-14): na tela inicial, como um dashboard** (R7).

## Notas de implementação
- **Onde está o código:** cálculos em `packages/shared/src/dashboard.ts` (`computeDashboard`, `dashboardSchema`), com
  apoio de `dates.ts` (`periodPreset`, `monthsInRange`, `formatMonthShort`) e `money.ts` (`formatPercent`); API em
  `apps/api/src/routes/dashboard.ts` + `services/dashboard.ts` (`GET /api/dashboard?from&to&person`); tela em
  `apps/web/src/pages/Dashboard.tsx` (no lugar do antigo `Home.tsx`, em `/`), `components/DashboardBreakdowns.tsx`,
  `components/MonthlyChart.tsx` e `lib/dashboardFilters.ts`; simulador do e2e em `apps/web/e2e/fixtures.ts`.
- **Mudanças em relação ao plano:** nenhuma de comportamento. A API expõe uma rota única (`/api/dashboard`) no lugar
  das rotas `summary`/`monthly` previstas na arquitetura antiga; o gráfico é SVG próprio, sem ECharts (D-28).
- **Achado na T9 (14/11/2026):** em 360 px, nome com detalhe longo nas divisões quebrava letra por letra; o detalhe
  passou para linha própria, com e2e de regressão. Sem mudança de spec.
- **Verificação:** `npm test` (225 testes) e `npm run test:e2e` (78 testes) passando em 24/11/2026; conferência manual
  no PC e no celular feita pelo usuário.
- **Limitações conhecidas:** o painel calcula tudo a cada consulta sobre as listas do período (sem cache nem tabela
  agregada) — suficiente para o volume doméstico; o gráfico só mostra colunas até o mês atual e não tem interação
  (toque/zoom), com os valores de cada mês no `aria-label`.

## Histórico
| Data | Mudança |
|---|---|
| 2026-10-30 | Criada no planejamento |
| 2026-11-14 | Revisão com o usuário: Q1 (indicador secundário: sim), Q4 (só gráfico), Q5 (painel na tela inicial); R7–R9 e CA-004-09 a 14 incluídos |
| 2026-11-14 | Q2 ("saiu do bolso" = todo dinheiro lançado) e Q3 (gráfico com impostos empilhados) respondidas |
| 2026-11-14 | Aprovada pelo usuário; status → Aprovada |
| 2026-11-14 | Planejamento: gráfico mensal com coluna = tudo o que saiu do bolso e impostos empilhados na base (P-1 do plano, CA-004-05 detalhado); plano aprovado; status → Planejada |
| 2026-11-14 | Tarefas (`tasks.md`, T1–T11) aprovadas pelo usuário; início da implementação; status → Em implementação |
| 2026-11-24 | Testes e conferência manual no PC e no celular ok; todos os CA verificados; status → Concluída (arquivada) |
