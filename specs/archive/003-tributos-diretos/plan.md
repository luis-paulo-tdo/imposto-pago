# Plano — Spec 003 Lançamento de tributos diretos

| Campo | Valor |
|---|---|
| Spec | ./spec.md (status: Aprovada) |
| Status do plano | Aprovado |

## Resumo da abordagem
Segunda funcionalidade de negócio, desenhada como "irmã" das compras (spec 002) para reaproveitar padrões já
testados. Entrega:
1. **Banco:** tabela `direct_taxes` (com a convenção "quem pagou" de D-21), três enums e o total como **coluna
   gerada** (R3), por migração.
2. **Shared:** tipos de tributo, esferas e formas com rótulos pt-BR; a tabela de **sugestões** (tipo → esfera,
   IRRF/INSS → "retido na fonte"); validação do lançamento; competência `mm/aaaa`; resumo da lista — com testes unitários.
3. **API:** CRUD de `/api/direct-taxes` com exclusão lógica e filtros por período (data de pagamento), pessoa, tipo,
   esfera e busca por texto (R8).
4. **Web:** rotas `/tributos`, `/tributos/novo`, `/tributos/:id`; formulário (novo e edição) e lista com filtros,
   totais e exclusão com confirmação. Usável em 360 px.

Princípios: o app **registra, não estima** (P4) — a esfera e a forma são só **sugestões** editáveis, nenhum valor é
calculado além da soma principal + multa + juros; **regime de caixa** pela data de pagamento (P5, R4); exclusão
**lógica** com confirmação (P7).

## Impacto no banco
Migração `0003_tributos_diretos`:

**Enums** (mesmos valores do shared):
- `direct_tax_type`: `irpf, irpf_carne_leao, ir_ganho_capital, ir_renda_variavel, irrf, inss, irpj, csll, pis, cofins,
  das, ipva, itcmd, iptu, itbi, iss, taxas_licenciamento, outro`
- `tax_sphere`: `federal, estadual, municipal`
- `payment_document`: `darf, das, gps, dae, dam, boleto, carne, debito_automatico, retido_na_fonte, outro`

**`direct_taxes`** (conforme `docs/modelo-de-dados.md`, completando o que lá estava em aberto):

| coluna | tipo | restrição |
|---|---|---|
| id | uuid PK | `gen_random_uuid()` |
| household_id | uuid FK households | not null |
| paid_by_user_id | uuid FK users null | + `paid_by_joint boolean not null default false`, com o CHECK de D-21 |
| created_by_user_id | uuid FK users | not null (pessoa do `X-Person-Id`) |
| tax_type | direct_tax_type | not null |
| sphere | tax_sphere | not null (sugerida pelo tipo, editável — R2) |
| payment_document | payment_document | not null |
| revenue_code | text null | até 20 caracteres (shared); ex.: 0211, 4600, 6015 |
| reference_period | date null | competência: **sempre dia 1** do mês (CHECK `extract(day …) = 1`) |
| payment_date | date | not null — base dos relatórios (R4) |
| principal_cents | integer | not null, `> 0` |
| fine_cents | integer | not null, default 0, `>= 0` |
| interest_cents | integer | not null, default 0, `>= 0` |
| total_cents | integer | `GENERATED ALWAYS AS (principal_cents + fine_cents + interest_cents) STORED` (R3) |
| description | text null | até 200 caracteres (shared) |
| notes | text null | até 1000 caracteres (shared) |
| created_at, updated_at, deleted_at | timestamptz | `deleted_at` null = ativo |

CHECKs: `direct_taxes_paid_by_check`, `direct_taxes_principal_positive`, `direct_taxes_fine_non_negative`,
`direct_taxes_interest_non_negative`, `direct_taxes_reference_period_first_day`.

Índice: `(household_id, payment_date) where deleted_at is null`.

`resetDomain` dos testes passa a truncar `direct_taxes`.

## API
Casa única (D-22). Escrita com `app.requirePerson`. Mesmo formato de erro das compras.

| Método | Rota | Entrada | Saída | Erros |
|---|---|---|---|---|
| GET | `/api/direct-taxes` | `from`, `to` (aaaa-mm-dd, sobre `payment_date`), `person` (uuid ou `joint`), `type` (tax_type), `sphere`, `q` (texto) | `200 { items: DirectTax[], summary }` — ordem: pagamento desc, depois criação desc | 400 `invalid_filter` |
| GET | `/api/direct-taxes/:id` | — | `200 DirectTax` | 404 (inexistente ou excluído) |
| POST | `/api/direct-taxes` | `DirectTaxInput` | `201 DirectTax` | 400 `{ error: "validation", fields }`; 400 `person_*` |
| PUT | `/api/direct-taxes/:id` | `DirectTaxInput` | `200 DirectTax` | 400, 404 |
| DELETE | `/api/direct-taxes/:id` | — | `204` (grava `deleted_at`) | 404 |

- `DirectTaxInput` (shared, centavos inteiros): tipo, esfera, forma, código de receita, competência (`aaaa-mm-01` ou
  nulo), data de pagamento, principal, multa e juros (**nulo ou ausente vira 0** — CA-003-03), descrição, `payer`,
  observações. **Total não é aceito na entrada** (R3); vem só na resposta (`totalCents`, lido da coluna gerada).
- A API **não** força a esfera sugerida: aceita qualquer esfera válida (R2). A sugestão vive no shared e é aplicada
  pelo formulário.
- Pessoa inativa não é aceita em lançamento novo; na edição continua válida se já era a do lançamento (igual às compras).
- `q` busca em descrição e observações com `ILIKE` (sem diferenciar maiúsculas), com o mesmo escape de `%`/`_`
  das compras — a função `likePattern` sai de `services/purchases.ts` para um módulo comum.
- `summary` = quantidade, soma do principal, soma de multa + juros e soma dos totais — os números do topo da lista.
- Organização: `routes/directTaxes.ts` → `services/directTaxes.ts`. A classe de erro e o `requireHousehold` das
  compras sobem para um módulo comum (`services/errors.ts` / `household.ts`) para não duplicar; `PurchaseError`
  continua existindo como está (sem mudar comportamento nem testes da 002).

## Telas e componentes
- **Rotas:** `/tributos` (lista), `/tributos/novo`, `/tributos/:id` (edição). Cabeçalho ganha "Tributos" na
  navegação (o botão fixo continua "Nova compra", para não apertar a barra em 360 px). Início ganha os atalhos
  "Lançar tributo" e "Ver tributos"; a lista tem o botão "Novo tributo".
- **Formulário** (`pages/DirectTaxForm.tsx`, novo e edição; estado em texto como em `lib/purchaseForm.ts`, novo
  `lib/directTaxForm.ts`):
  - ordem: tipo, data de pagamento (hoje, São Paulo), valor principal, quem pagou (`PayerSelect`, pessoa atual),
    esfera, forma, descrição; competência (`mm/aaaa`), código de receita, multa, juros e observações em
    "Mais detalhes" (abre sozinho se um deles tiver erro ou valor);
  - **ao escolher o tipo**, a esfera é preenchida pela sugestão (CA-003-01) e, para IRRF/INSS, a forma vira
    "Retido na fonte" (CA-003-04). Ambas continuam editáveis. Tipos sem sugestão ("Licenciamento/taxas",
    "Outro") deixam a esfera vazia para escolher. Na edição, abrir o formulário não reaplica sugestões; só trocar o
    tipo reaplica;
  - "Total" mostrado ao vivo, somente leitura = principal + multa + juros (R3, CA-003-02);
  - multa e juros vazios aparecem como `0,00` de placeholder e são enviados como 0 (CA-003-03);
  - campos de valor com `inputMode="decimal"`; competência com `inputMode="numeric"` e máscara `mm/aaaa`;
  - descrição com dica "Ex: IPVA carro — 2ª parcela" (R6 — parcelas são lançamentos separados).
- **Lista** (`pages/DirectTaxList.tsx`): filtros na URL — período (padrão: mês atual, sobre a data de pagamento),
  pessoa (com "Casa (conjunto)"), tipo, esfera e busca por texto (CA-003-06, R8); totais do topo (principal, multa + juros, total);
  cada item: data `dd/mm/aaaa`, tipo, descrição, competência (se houver), quem pagou, principal e total (multa/juros
  indicados quando > 0). Toque abre a edição.
- **Excluir:** botão na edição → `ConfirmDialog` (já existe) → volta para a lista (CA-003-07).

## Código compartilhado (`packages/shared`)
Novo `directTaxes.ts`:
- `DIRECT_TAX_TYPES`, `TAX_SPHERES`, `PAYMENT_DOCUMENTS` com rótulos pt-BR (`…_LABELS`), na ordem do `docs/escopo.md` §2.
- `suggestedSphere(type): Sphere | null` — tabela do modelo de dados (DAS → federal, D-06; taxas/outro → `null`).
- `suggestedPaymentDocument(type): PaymentDocument | null` — `irrf`/`inss` → `retido_na_fonte`; demais → `null`
  (a spec só define R5; nenhuma outra sugestão é inventada).
- `directTaxInputSchema` + `validateDirectTaxInput` (mesmo padrão das compras, mensagens pt-BR por campo);
  multa/juros nulos → 0; recusa total acima do limite do `integer` ("Valor muito alto"), para a coluna gerada não
  estourar no banco.
- `directTaxTotal({ principal, fine, interest })` — usado pelo formulário (total ao vivo).
- `directTaxSchema` (resposta), `summarizeDirectTaxes(items)`.

Em `dates.ts`: `parseMonthYear("09/2026") → "2026-09-01"` (recusa mês 13, ano com 2 dígitos etc.) e
`formatMonthYear("2026-09-01") → "09/2026"`.

## Dependências novas
Nenhuma. Tudo cabe na stack atual (Drizzle já suporta coluna gerada com `generatedAlwaysAs`).

## Estratégia de testes
| Critério | Tipo de teste | Onde |
|---|---|---|
| CA-003-01 (IPVA → estadual) | Unitário `suggestedSphere` (tabela inteira, incl. DAS → federal e taxas/outro → nulo); e2e: escolher IPVA preenche "Estadual", e dá para trocar | `packages/shared/test/directTaxes.test.ts`, `apps/web/e2e/direct-tax-form.spec.ts` |
| CA-003-02 (1.000 + 20 + 5 = 1.025) | Unitário `directTaxTotal`; integração: POST grava e devolve `totalCents` 102500 da coluna gerada, e o total enviado no corpo é ignorado; e2e: "Total R$ 1.025,00" ao vivo | shared, `apps/api/test/direct-taxes-create.test.ts`, e2e |
| CA-003-03 (multa/juros vazios → 0) | Unitário do schema (nulo/ausente → 0); integração: colunas gravadas com 0 | shared, api |
| CA-003-04 (IRRF → retido na fonte) | Unitário `suggestedPaymentDocument` (IRRF e INSS); e2e: escolher IRRF seleciona "Retido na fonte" | shared, e2e |
| CA-003-05 (competência 09/2026, pago 15/10/2026 → outubro) | Unitário `parseMonthYear`; integração: filtro 01–31/10/2026 traz o lançamento e 01–30/09/2026 não | shared, `apps/api/test/direct-taxes-list.test.ts` |
| CA-003-06 (filtros período, pessoa, tipo, esfera e busca) | Integração: cada filtro isolado e combinados, `person=joint`, `q="ipva"` em descrição e em observações (maiúsculas ignoradas, `%` literal), ordem; filtro inválido → 400; e2e: filtros na URL | api, `apps/web/e2e/direct-tax-list.spec.ts` |
| CA-003-07 (editar e excluir como nas compras) | Integração: PUT reflete na lista e no `summary`; DELETE → some da lista/totais e a linha segue com `deleted_at`; 404 depois; e2e: edição e diálogo de confirmação | `apps/api/test/direct-taxes-edit.test.ts`, `apps/web/e2e/direct-tax-edit.spec.ts` |

Também: teste de schema da migração (colunas, CHECKs, coluna gerada, índice) em `apps/api/test/direct-taxes-schema.test.ts`;
e2e em 360 px sem rolagem horizontal e com `inputmode` nos valores (padrão P9, como CA-002-11).

- O e2e segue sem API real: `FakeApi` (`apps/web/e2e/fixtures.ts`) ganha tributos diretos em memória
  (GET/POST/PUT/DELETE, mesmo contrato `directTaxSchema`, `totalCents` calculado pela função do shared).
- Manual no fechamento: lançar um tributo real no celular (ex.: IRRF de um holerite) e uma parcela de IPVA.

## Riscos e alternativas descartadas
- **R1 — Estouro na coluna gerada:** principal, multa e juros válidos sozinhos podem somar mais que o `integer`.
  Mitigação: o shared recusa a soma acima de `MAX_CENTS` antes de gravar.
- **R2 — Sugestão que apaga a escolha do usuário:** trocar o tipo reaplica a esfera sugerida. Aceito: é o
  comportamento esperado por R2/R5 (o tipo manda, e o usuário corrige depois); abrir a edição não reaplica nada.
- **R3 — e2e com API simulada:** mesmo risco e mitigação da spec 002 (contrato único no shared; regras provadas na
  integração).
- **R4 — Busca sem acento:** como nas compras, `q` não ignora acentos. Aceito na v0.1 (backlog: `unaccent`).
- **Descartado — total digitado ou gravado pela aplicação:** R3 diz "calculado, nunca digitado"; a coluna gerada
  garante isso no próprio banco.
- **Descartado — competência como `text` "mm/aaaa":** `date` no dia 1 ordena e filtra direito e segue P5.
- **Descartado — valor negativo para restituição:** fora da v0.1 (Q1), valores ≥ 0.
- **Descartado — sugestões de forma além de IRRF/INSS** (ex.: IPVA → DAE, DAS → DAS): não estão na spec; a forma
  fica sem padrão para os demais tipos e o usuário escolhe.

## Decisões tomadas no planejamento (spec atualizada)
- **Busca por texto na lista** (R8, CA-003-06): acrescentada a pedido do usuário, em descrição e observações,
  alinhando a spec ao `docs/escopo.md` §3.
- **Forma sugerida só para IRRF/INSS**; trocar o tipo reaplica a esfera sugerida; soma acima do limite do
  `integer` é recusada com "Valor muito alto" — confirmados pelo usuário.

## Atualizações de contexto ao fechar
- [x] docs/modelo-de-dados.md (`direct_taxes` como implementada, enums, CHECKs, coluna gerada, competência no dia 1)
- [x] docs/arquitetura.md (rotas de tributos na API e no web; filtros)
- [x] docs/decisoes.md (D-06 confirmada: DAS federal único; registrar "nenhuma dependência nova" na spec 003)
- [x] CLAUDE.md (e2e com tributos diretos em memória na `FakeApi`; lógica de tributos em `directTaxes.ts` do shared)
- [x] docs/roadmap.md (003 → Concluída)
