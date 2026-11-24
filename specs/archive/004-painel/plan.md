# Plano — Spec 004 Painel por período

| Campo | Valor |
|---|---|
| Spec | ./spec.md (status: Aprovada) |
| Status do plano | Aprovado (2026-11-14) |

## Resumo da abordagem
- **Sem mudança no banco.** O painel só lê `purchases` e `direct_taxes` (não excluídos), em regime de caixa.
- **Todos os cálculos numa função pura do shared** (`computeDashboard`), com testes unitários usando a massa da spec.
  A API só busca os lançamentos do período (reaproveitando `listPurchases` e `listDirectTaxes`, que já filtram
  período, pessoa e excluídos) e chama essa função. O simulador do e2e (`FakeApi`) chama a **mesma** função — o
  número da tela é sempre o do shared.
- **Uma rota só:** `GET /api/dashboard?from&to&person` devolve totais, indicadores, as quatro divisões e a série mensal.
  O volume de uma casa (centenas de lançamentos por ano) cabe folgado em memória; somar em SQL duplicaria as regras.
- **O painel substitui a página inicial** (`/`, R7): filtros (período e pessoa) na URL, como nas listas; atalhos de
  lançamento no topo; números; gráfico mensal; divisões.
- **Gráfico desenhado em SVG próprio**, sem biblioteca (ver "Dependências novas" e "Riscos").

## Impacto no banco
Nenhum. Sem migração. Os índices existentes `(household_id, purchase_date)` e `(household_id, payment_date)` com
`deleted_at is null` já atendem às consultas por período.

## API
| Método | Rota | Entrada | Saída | Erros |
|---|---|---|---|---|
| GET | `/api/dashboard` | query `from`, `to` (aaaa-mm-dd, obrigatórios, `from ≤ to`), `person` (uuid ou `joint`, opcional) | `Dashboard` (esquema no shared, abaixo) | 400 `invalid_filter` (datas ausentes/inválidas, `from > to`, pessoa malformada); 500 sem casa (`requireHousehold`) |

- `routes/dashboard.ts` + `services/dashboard.ts`, registrados no `app.ts`. Leitura não exige `X-Person-Id`
  (igual às listas).
- O serviço chama `listPurchases(db, { from, to, person })` e `listDirectTaxes(db, { from, to, person })`, busca os
  nomes de **todas** as pessoas da casa (inclusive inativas, para a divisão por pessoa não mostrar "—") e entrega tudo a
  `computeDashboard`, com `today` = `todayInSaoPaulo()` para cortar a série mensal no mês atual.
- `person` filtra **todos** os números (R5). `joint` traz só "Casa (conjunto)"; uma pessoa não recebe parte do conjunto.

## Telas e componentes
**`/` → `pages/Dashboard.tsx`** (substitui `Home.tsx`; o título "Imposto Pago" e o texto de apresentação continuam,
por causa do CA-000-03; a linha de status do servidor vai para o rodapé da tela).

De cima para baixo (360 px em uma coluna; desktop em grade de 2–3 colunas):
1. **Atalhos** (R7, CA-004-14): "Lançar compra" e "Lançar tributo" (destaque), "Ver compras" e "Ver tributos" — grade
   2 × 2 compacta, visível sem rolar no celular.
2. **Filtros na URL** (`?periodo=…&from=…&to=…&person=…`): período com as opções prontas do R4 — Este mês (padrão),
   Mês anterior, Este ano, Ano anterior, Personalizado (abre "De" e "Até") — e "Quem pagou" (Todos, pessoas, Casa
   (conjunto)). Voltar de outra tela mantém o filtro.
3. **Números do período** (CA-004-01): destaque para **Total de impostos**; abaixo, Gasto em compras, Impostos
   embutidos, Impostos diretos e Multas e juros ("à parte, não entram no total de impostos").
4. **Indicadores** (CA-004-02, CA-004-09): "Carga sobre o consumo: 30,0%" com a explicação "impostos das compras ÷
   compras com imposto informado" e o aviso "1 compra sem tributo informado" (singular/plural); logo abaixo,
   "Do que saiu do bolso, 87,7% foi imposto" com a explicação "todo o dinheiro lançado no período". Sem base, "—".
5. **Gráfico mensal** (CA-004-05): ver componente abaixo.
6. **Divisões** (CA-004-03, 10, 11, 12): quatro blocos em lista simples (nome à esquerda, valores à direita, sem
   rolagem lateral em 360 px):
   - Por esfera: Federal, Estadual, Municipal, "Embutido sem esfera".
   - Por pessoa: cada pessoa e "Casa (conjunto)" — gasto, impostos e, se houver, "N compras sem tributo informado".
   - Por categoria (só compras): gasto e impostos; categoria só com compras sem tributo mostra "não informado";
     com parte informada, mostra o valor e o aviso de quantas faltam.
   - Por tipo de tributo (só tributos diretos): principal por tipo; multas e juros numa linha à parte.
   Linhas zeradas: esferas e pessoas aparecem sempre (CA-004-03, CA-004-10); categorias e tipos só se houver lançamento.
7. **Período vazio** (R6, CA-004-06): números em R$ 0,00, indicadores "—", gráfico com meses zerados e a mensagem
   "Nada lançado neste período. Que tal lançar uma compra ou um tributo?" (com os atalhos já visíveis no topo).

**`components/MonthlyChart.tsx`** — barras em SVG próprio, responsivo (`viewBox`, largura 100%):
- Uma coluna por mês do período, de `from` até o menor entre `to` e o mês atual (CA-004-05). Período de um mês
  mostra uma coluna só.
- Impostos **empilhados**: embutidos (base) + diretos (em cima), cores distintas e legenda (Q3).
- A altura da coluna é **tudo o que saiu do bolso** no mês; o restante (parte sem imposto das compras + multas e juros)
  fica em cinza por cima dos impostos (decisão P-1, abaixo).
- Acessível e testável: cada mês é um `<g role="img" aria-label="outubro/2026: …">` com os valores em R$; os
  rótulos dos meses abreviados ("out") no eixo. Sem animação, sem biblioteca.

**`lib/api.ts`**: `fetchDashboard(filters)` validando com `dashboardSchema`. **`lib/dashboardFilters.ts`**: leitura e
escrita dos filtros na URL (preset ↔ datas).

## Código compartilhado (`packages/shared`)
- **`dates.ts`**: `periodPreset(preset, today)` → `{ from, to }` para `este_mes`, `mes_anterior`, `este_ano`,
  `ano_anterior` (virada de ano: mês anterior a janeiro/2027 é dezembro/2026); `monthsInRange(from, to, today)` →
  lista `aaaa-mm` cortada no mês atual; `formatMonthShort("2026-10")` → "out/2026".
- **`money.ts`**: `formatPercent(value, digits = 2)` — parâmetro opcional, as chamadas atuais não mudam; o painel usa
  1 casa ("30,0%").
- **`dashboard.ts`** (novo):
  - `computeDashboard({ purchases, directTaxes, people, from, to, today })`, com entradas mínimas (os DTOs atuais
    servem). Saída `Dashboard`:
    - `totals`: `purchasesCents`, `embeddedTaxCents`, `directTaxCents` (principal), `finesInterestCents`,
      `totalTaxCents` (= embutidos + diretos, R3), `outOfPocketCents` (= compras + principal + multas e juros, R8),
      `untaxedCount`.
    - `consumptionLoad` (% com 1 casa ou `null`) = embutidos ÷ total das compras com tributo informado (R2);
      `outOfPocketShare` (% ou `null`) = total de impostos ÷ saiu do bolso.
    - `bySphere`: federal, estadual, municipal = esferas informadas nas compras + principal dos tributos diretos da
      esfera; `embeddedNoSphere` = tributo total das compras **sem nenhuma esfera** informada (CA-004-08).
    - `byPerson`: uma linha por pessoa da casa + "Casa (conjunto)" (`payer`, `name`, `purchasesCents`,
      `taxCents` = embutidos + diretos, `untaxedCount`).
    - `byCategory`: `categoryId`, `name`, `purchasesCents`, `taxCents` (só informados), `untaxedCount`, `taxedCount`.
    - `byTaxType`: `taxType`, `principalCents`; mais `finesInterestCents` à parte.
    - `monthly`: `month` (aaaa-mm), `purchasesCents`, `embeddedTaxCents`, `directTaxCents`, `finesInterestCents`,
      `outOfPocketCents`.
  - `dashboardSchema` (Zod) para a resposta; reaproveita `TAX_SPHERES`, `DIRECT_TAX_TYPES`, `payerSchema`.
  - Percentuais: `Math.round(parte × 1000 ÷ base) / 10` sobre centavos inteiros (o dinheiro nunca vira float; só a
    razão exibida).

## Dependências novas
| Pacote | Versão | Licença | Motivo |
|---|---|---|---|
| — | — | — | Nenhuma. O gráfico é SVG próprio. |

O `docs/arquitetura.md` previa Apache ECharts (`echarts`, Apache-2.0 + `echarts-for-react`, MIT) para esta spec.
Proposta: **não adicionar** — é um único gráfico de barras; ECharts pesa centenas de KB no bundle servido ao celular,
desenha em `<canvas>` (o e2e não consegue ler os valores) e acrescenta duas dependências para manter (P8). A troca fica
registrada como decisão D-28 no fechamento. Se um dia houver vários gráficos ou interações (zoom, tooltip rico),
reavaliar numa spec.

## Estratégia de testes
| Critério | Tipo de teste | Onde |
|---|---|---|
| CA-004-01 | Unitário (massa da spec) · integração (POST das compras/tributo + GET) · e2e números na tela | `shared/test/dashboard.test.ts` · `api/test/dashboard.test.ts` · `web/e2e/dashboard.spec.ts` |
| CA-004-02 | Unitário (30,0% e `untaxedCount` 1) · e2e texto "1 compra sem tributo informado" | idem |
| CA-004-03 | Unitário (federal 12,00 · estadual 1.018,00 · municipal 0 · sem esfera 0) · e2e bloco "Por esfera" | idem |
| CA-004-04 | Unitário · integração `person=<Usuário A>` · e2e filtro "Quem pagou" na URL | idem |
| CA-004-05 | Unitário `monthsInRange` (corta no mês atual) e `monthly` · e2e "este ano": uma coluna por mês até o atual, `aria-label` de outubro com 30,00 + 1.000,00 | `shared/test/dates.test.ts`, `dashboard.test.ts` · `dashboard.spec.ts` |
| CA-004-06 | Unitário (tudo 0, percentuais `null`) · integração período vazio → 200 · e2e R$ 0,00, "—" e mensagem | idem |
| CA-004-07 | Integração: compra e tributo excluídos (DELETE) não entram · e2e excluir na `FakeApi` e conferir o painel | `api/test/dashboard.test.ts` · `dashboard.spec.ts` |
| CA-004-08 | Unitário (só total → "embutido sem esfera") · integração | `dashboard.test.ts` (shared e api) |
| CA-004-09 | Unitário 87,7% (1.030 ÷ 1.175) · e2e texto do indicador | idem |
| CA-004-10 | Unitário (A 100/1.030; B 50/0 + 1 sem tributo; conjunto zerado) · integração com pessoa inativa mantendo o nome | idem |
| CA-004-11 | Unitário (Mercado 100/30; Restaurante 50/"não informado") · e2e bloco "Por categoria" | idem |
| CA-004-12 | Unitário (IPVA 1.000; multas e juros 25 à parte) · e2e bloco "Por tipo" | idem |
| CA-004-13 | Unitário com a compra D · integração `person=joint` e `person=<Usuário A>` · e2e filtro "Casa (conjunto)" | idem |
| CA-004-14 | e2e: abrir `/` com pessoa escolhida mostra o painel do mês atual e os atalhos; 360 px sem rolagem lateral (painel com dados e com o ano inteiro no gráfico) | `dashboard.spec.ts`, `home.spec.ts` |
| Apoio | Unitário `periodPreset` (virada de ano, mês anterior a janeiro), `formatPercent(…, 1)`; integração `invalid_filter`; e2e presets e "Personalizado" | `dates.test.ts`, `money.test.ts`, `dashboard.test.ts`, `dashboard.spec.ts` |

- `FakeApi` (`apps/web/e2e/fixtures.ts`) ganha `GET /api/dashboard` calculado com `computeDashboard` sobre as compras e
  os tributos em memória. Os dados de e2e usam datas relativas a hoje (como na spec 002), para "este mês" não envelhecer.
- `home.spec.ts` (CA-000-03) segue valendo; testes que contavam com os 4 botões grandes do Início são ajustados.

## Decisão tomada no planejamento (spec atualizada)
- **P-1 — O que é o "gasto" no gráfico mensal (CA-004-05)?** **Decidido (2026-11-14): a proposta**, escolhida pelo usuário. A spec pede "o gasto e os impostos". Com o IPVA de
  outubro, os impostos (R$ 1.030,00) passam o gasto em compras (R$ 150,00); duas barras lado a lado ficariam
  estranhas. Proposta: **uma coluna por mês = tudo o que saiu do bolso** (R$ 1.175,00 em outubro), com os impostos
  embutidos e diretos empilhados na base e o restante (parte sem imposto das compras + multas e juros) em cinza por
  cima. Assim a altura total é o gasto do mês e a parte colorida é o imposto — coerente com o indicador do R8.
  Alternativa: duas barras por mês (compras; impostos empilhados), aceitando que a de impostos fique maior.

## Riscos e alternativas descartadas
- **Somar no SQL (`GROUP BY`)** — descartado: duplicaria as regras do shared (nulo ≠ zero, sem esfera, conjunto) em
  dois lugares e o e2e não teria a mesma conta. Risco aceito: o volume carregado cresce com o período; "ano anterior"
  de uma casa é pequeno. Se um dia pesar, a função do shared continua e só a busca muda.
- **Rotas separadas `/dashboard/summary` e `/dashboard/monthly`** (como previa a arquitetura) — descartado: uma
  requisição a menos no celular e uma só fonte de números; a tela inteira muda junto com os filtros.
- **ECharts** — descartado nesta spec (ver "Dependências novas").
- **Percentual em float** — só a razão final é número com casa decimal; somas em centavos inteiros (P5).
- **Fuso:** "este mês" e o corte do gráfico usam `todayInSaoPaulo()` (P5); na API, `today` vem do servidor, que pode
  estar em UTC — por isso nunca `new Date()` direto.
- **Página inicial nova pode afetar testes antigos** (home, people, navegação) — ajustados na mesma tarefa.
- **Pessoa inativa** só aparece na divisão por pessoa se tiver lançamento no período (não polui com zeros);
  pessoas ativas aparecem sempre.

## Atualizações de contexto ao fechar
- [x] docs/modelo-de-dados.md (seção "Cálculos do painel": "saiu do bolso", sem esfera, função `computeDashboard`)
- [x] docs/arquitetura.md (rota `GET /api/dashboard` no lugar de `summary`/`monthly`; `/` = painel; gráfico SVG próprio na tabela da stack)
- [x] docs/decisoes.md (D-28: sem ECharts, gráfico SVG próprio; "Spec 004: nenhuma dependência nova")
- [x] CLAUDE.md (`dashboard.ts` no shared; `FakeApi` com `/api/dashboard`; `/` é o painel)
- [x] docs/roadmap.md (004 → Concluída)
