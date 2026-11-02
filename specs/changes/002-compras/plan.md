# Plano — Spec 002 Lançamento de compras

| Campo | Valor |
|---|---|
| Spec | ./spec.md (status: Aprovada) |
| Status do plano | Aprovado |

## Resumo da abordagem
Primeira funcionalidade de negócio de verdade. Entrega:
1. **Banco:** tabela `purchases` (com a convenção "quem pagou" da spec 001) e dois enums, por migração.
2. **Shared:** leitura de valores no formato brasileiro, validação de CNPJ e chave de acesso, regra dos tributos
   (esferas → total; vazio → "não informado") e o resumo da lista — tudo com testes unitários.
3. **API:** CRUD de compras com exclusão lógica, filtros e busca; leitura das categorias e dos estabelecimentos já
   usados (autocompletar).
4. **Web:** rotas (React Router), formulário de compra (novo e edição), lista com filtros, totais e exclusão com
   confirmação. Tudo usável em 360 px.

Princípios que guiam o plano: o app **registra, não estima** (P4) — só soma o que foi digitado; **nulo ≠ zero** (P5);
exclusão **lógica** com confirmação (P7).

## Impacto no banco
Migração `0002_compras`:

**Enums:** `document_type` (`nfce, nfe, nfse, cupom, recibo, sem_documento`) e
`tax_source` (`nota, consulta_usuario, desconhecido`).

**`purchases`** (conforme `docs/modelo-de-dados.md`):

| coluna | tipo | restrição |
|---|---|---|
| id | uuid PK | `gen_random_uuid()` |
| household_id | uuid FK households | not null |
| paid_by_user_id | uuid FK users null | + `paid_by_joint boolean not null default false`, com o CHECK de D-21 |
| created_by_user_id | uuid FK users | not null (pessoa do `X-Person-Id`) |
| purchase_date | date | not null |
| merchant_name | text | not null, sem espaços nas pontas, não vazio |
| merchant_cnpj | char(14) null | 12 caracteres `[0-9A-Z]` + 2 dígitos, gravado sem pontuação e em maiúsculas |
| document_type | document_type | not null |
| access_key | char(44) null | dígitos e letras maiúsculas (CNPJ alfanumérico), sem espaços |
| total_cents | integer | `> 0` |
| tax_total_cents | integer null | `>= 0` e `<= total_cents` |
| tax_federal_cents / tax_state_cents / tax_municipal_cents | integer null | `>= 0` |
| tax_source | tax_source | not null |
| category_id | uuid FK categories | not null |
| notes | text null | |
| created_at, updated_at, deleted_at | timestamptz | `deleted_at` null = ativa |

CHECKs no banco (defesa em profundidade; a validação principal fica no shared/API):
`total_cents > 0`, `tax_total_cents between 0 and total_cents`, esferas `>= 0`,
`tax_total_cents is null → tax_source = 'desconhecido'`.

Índices: `(household_id, purchase_date) where deleted_at is null`;
**único** `(household_id, access_key) where access_key is not null and deleted_at is null` (R5).

`resetDomain` dos testes passa a truncar `purchases`.

## API
Todas as rotas usam a casa única (D-22). Rotas de escrita usam `app.requirePerson` (spec 001).

| Método | Rota | Entrada | Saída | Erros |
|---|---|---|---|---|
| GET | `/api/categories` | — | `200 [{ id, name }]` não arquivadas, ordem alfabética | — |
| GET | `/api/merchants` | — | `200 ["Mercado X", …]` nomes distintos de compras ativas, mais recentes primeiro (até 200) | — |
| GET | `/api/purchases` | `from`, `to` (aaaa-mm-dd), `person` (uuid ou `joint`), `category`, `q` (texto) | `200 { items: Purchase[], summary }` — ordem: data desc, depois criação desc | 400 filtro inválido |
| GET | `/api/purchases/:id` | — | `200 Purchase` | 404 (inexistente ou excluída) |
| POST | `/api/purchases` | `PurchaseInput` | `201 Purchase` | 400 `{ error: "validation", fields }`; 409 `{ error: "duplicate_access_key", existingId }`; 400 `person_*` |
| PUT | `/api/purchases/:id` | `PurchaseInput` | `200 Purchase` | 400, 404, 409 (chave já usada por **outra** compra) |
| DELETE | `/api/purchases/:id` | — | `204` (grava `deleted_at`) | 404 |

- `PurchaseInput` (contrato no shared, valores já em **centavos inteiros**): data, estabelecimento, CNPJ, tipo de
  documento, chave, total, tributos (total e/ou esferas), origem, categoria, `payer` (`"joint"` ou uuid), observações.
- A API aplica a regra dos tributos do shared (`normalizeTaxes`) antes de gravar — o cliente não decide sozinho.
- `q` busca em estabelecimento e observações (sem diferenciar maiúsculas). `summary` = quantidade, soma dos totais,
  soma dos tributos informados e quantas estão "não informado" (os números da lista em CA-002-09/10).
- Mensagens de erro de campo em pt-BR, as mesmas exigidas nos critérios: "Tributos não podem ser maiores que o
  valor da compra", "Chave de acesso inválida", "CNPJ inválido".
- `/api/categories` (só leitura) nasce aqui porque o formulário precisa; criar/editar categorias segue na spec 005.

## Telas e componentes
- **React Router** com rotas: `/` (início), `/compras` (lista), `/compras/nova`, `/compras/:id` (edição).
  O cabeçalho ganha a navegação "Início · Compras" e o botão "Nova compra".
- **Formulário de compra** (`pages/PurchaseForm.tsx`, mesmo componente para novo e edição):
  - ordem pensada para lançar em < 30 s com a nota na mão (H1): data (hoje, fuso de São Paulo), valor total,
    tributos, estabelecimento, categoria, quem pagou (`PayerSelect`, já com a pessoa atual — CA-002-12);
    documento, chave, CNPJ, divisão por esfera e observações num bloco "Mais detalhes" recolhível;
  - campos de valor com `inputMode="decimal"`; CNPJ e chave com `inputMode="numeric"` (CA-002-11);
  - se alguma esfera for preenchida, o total de tributos vira a soma, somente leitura (R2, CA-002-02);
  - tributo vazio → mostra "Tributo não informado" e a origem fica "Não sei" travada (R4, CA-002-04);
  - estabelecimento com `<datalist>` alimentado por `/api/merchants` (R8);
  - erros exibidos ao lado do campo; chave duplicada → aviso com link "Ver compra existente" (CA-002-05).
- **Lista de compras** (`pages/PurchaseList.tsx`): filtros por período (padrão: mês atual), pessoa (inclui
  "Casa (conjunto)" como opção própria — spec 001, R6), categoria e busca; totais do filtro no topo; cada item
  mostra data `dd/mm/aaaa`, estabelecimento, quem pagou e os três valores de R10: **sem imposto**, **imposto (%)**
  e **total** (no celular, empilhados). Toque abre a edição.
- **Totais do topo**: total pago (todas as compras do filtro), impostos informados com % sobre o total **apenas das
  compras com tributo informado** (mesma regra da "carga de consumo" do painel, para não diluir) e quantas compras
  estão com tributo não informado.
- **Excluir**: botão na edição → diálogo de confirmação (`<dialog>` nativo) → volta para a lista (R9, CA-002-10).
- Estados de carregamento/erro simples; nada de biblioteca de componentes nesta spec (ver riscos).

## Código compartilhado (`packages/shared`)
- `money.ts`: `parseBRL("1.234,56") → 123456` (aceita `1234`, `1234,5`, `1.234,56`; recusa `1,234.56`, mais de 2
  casas decimais e negativos) e `formatBRLInput(cents)` para preencher o campo na edição.
- `documents.ts`: `normalizeCnpj` (tira pontuação, maiúsculas) + `isValidCnpj` (numérico e alfanumérico);
  `normalizeAccessKey` + `isValidAccessKey` (44 caracteres, DV módulo 11 com ASCII − 48).
- `dates.ts`: `todayInSaoPaulo()` (aaaa-mm-dd no fuso `America/Sao_Paulo`), `formatDateBR` (dd/mm/aaaa),
  `monthRange` (para o filtro padrão).
- `purchases.ts`: enums `DOCUMENT_TYPES`/`TAX_SOURCES` com rótulos pt-BR; `purchaseInputSchema` (Zod, com as
  mensagens dos critérios); `normalizeTaxes` (esferas → total; vazio → nulo e origem "desconhecido");
  `purchaseSchema` (resposta da API); `summarizePurchases` (totais da lista, ignorando nulos e contando-os à parte);
  `purchaseAmounts(total, tax)` → `{ net, tax, total, taxPercent }` (R10; `null` quando o tributo não foi informado)
  e `formatPercent` ("31,45%").

## Dependências novas
| Pacote | Versão | Licença | Motivo |
|---|---|---|---|
| react-router | 8.5.0 | MIT | Rotas do web (lista, nova, edição, link para a compra duplicada); já previsto na arquitetura. Versão de 19/10/2026 (a 8.5.1 tem menos de 2 semanas). Dependências: `cookie-es` 3.1.1 (MIT), `@remix-run/route-pattern` 0.22.1 (MIT) |

**Não** entram agora, embora listadas em `docs/arquitetura.md`: React Hook Form, shadcn/ui (Radix) e date-fns.
Um formulário só, com validação no shared, e datas resolvidas com `Intl` não justificam três dependências (P8).
O registro em `docs/decisoes.md` e o ajuste da tabela da arquitetura entram no fechamento.

## Estratégia de testes
| Critério | Tipo de teste | Onde |
|---|---|---|
| CA-002-01 (salva e aparece na lista) | Integração: POST cria e GET lista; e2e: preencher o formulário e ver a compra na lista | `apps/api/test/purchases.test.ts`, `apps/web/e2e/purchases.spec.ts` |
| CA-002-02 (esferas somam R$ 28,00) | Unitário `normalizeTaxes`; integração: grava 2800 e municipal nulo; e2e: total vira R$ 28,00 somente leitura | shared, api, e2e |
| CA-002-03 (tributos > total) | Unitário do schema (mensagem exata); integração 400; e2e mensagem no campo | shared, api, e2e |
| CA-002-04 (vazio ≠ R$ 0,00) | Unitário; integração: `tax_total_cents` nulo e origem `desconhecido`, e R$ 0,00 digitado continua 0 | shared, api |
| CA-002-05 (chave duplicada) | Integração: 409 com `existingId`; excluída não bloqueia; e2e: aviso com link para a existente | api, e2e |
| CA-002-06 (chave com DV inválido) | Unitário `isValidAccessKey` com chaves reais de exemplo; integração 400 | shared, api |
| CA-002-07 (CNPJ inválido) | Unitário `isValidCnpj` (com e sem pontuação); integração 400 | shared, api |
| CA-002-08 (filtros e busca, mais recente primeiro) | Integração: período, pessoa (incl. `joint`), categoria, `q="mercado"`, ordem | api |
| CA-002-09 (editar reflete na lista e totais) | Integração: PUT e GET com `summary`; unitário `summarizePurchases` | api, shared |
| CA-002-10 (excluir some, mas fica no banco) | Integração: DELETE → some da lista/totais e linha segue com `deleted_at`; e2e: diálogo de confirmação | api, e2e |
| CA-002-11 (360 px, teclado numérico) | e2e em 360 px: sem rolagem horizontal; `inputmode` dos campos de valor | e2e |
| CA-002-12 ("quem pagou" com a pessoa atual) | e2e: formulário novo com "Usuário A" selecionado e opções "Usuário B" e "Casa (conjunto)" | e2e |
| CA-002-13 (sem imposto, imposto %, total) | Unitário `purchaseAmounts`/`formatPercent` (100,00/31,45 → 68,55, 31,45%; não informado → nulos); e2e: valores na lista | shared, e2e |
| CA-002-14 (CNPJ alfanumérico) | Unitário `isValidCnpj` com "12.ABC.345/01DE-35" (válido) e "…-36" (inválido), minúsculas aceitas; integração: grava `12ABC34501DE35` | shared, api |
| CA-002-15 (CNPJ e chave vazios) | Integração: POST sem CNPJ/chave → 201 com ambos nulos; e2e do CA-002-01 já não os preenche | api, e2e |

- O e2e continua sem API real: `fixtures.ts` ganha uma API de compras **em memória** (POST/GET/PUT/DELETE) com o
  mesmo contrato (`purchaseSchema`). As regras de verdade são provadas nos testes de integração.
- Manual no fechamento: lançar uma compra real no celular cronometrando (< 30 s, H1), editar e excluir.

## Riscos e alternativas descartadas
- **R1 — e2e com API simulada:** pode divergir da API real. Mitigação: contrato único no shared, validado nas duas
  pontas; regras cobertas nos testes de integração. Subir API + banco no Playwright fica para quando o simulador
  ficar caro de manter (anotar no backlog se acontecer).
- **R2 — Fuso horário:** "hoje" calculado no navegador com `America/Sao_Paulo`; o banco guarda `date` puro, sem
  conversão. Compra lançada às 23h30 fica no dia certo.
- **R3 — Formato de valor:** `parseBRL` é estrito (formato brasileiro); entrada ambígua como `12.5` é recusada com
  "Valor inválido" em vez de adivinhar.
- **R4 — Busca sem acento:** `q` não ignora acentos ("farmacia" não acha "Farmácia"). Aceito na v0.1; a extensão
  `unaccent` fica no backlog se fizer falta.
- **Descartado — guardar só o total e calcular esferas:** o app não estima (P4); esfera não informada fica nula.
- **Descartado — exclusão física ou "lixeira" com restauração:** só exclusão lógica (P7); restaurar não está na spec.
- **Descartado — forma de pagamento:** fora de escopo (Q1).

## Decisões tomadas no planejamento (spec atualizada)
- **CNPJ e chave alfanuméricos** (R5, R6, CA-002-14): aceitos, com o cálculo oficial do dígito verificador (valor de
  cada caractere = código ASCII − 48, o que mantém o cálculo de sempre para números). O formato exato da chave de
  acesso com CNPJ alfanumérico é conferido na documentação oficial da NF-e/NFC-e durante a implementação, com
  exemplos dela nos testes. CNPJ e chave continuam **opcionais** (CA-002-15).
- **Valores na lista** (R10, CA-002-13): digita-se o **total pago**; a lista mostra sem imposto (total − tributos),
  imposto com % sobre o total pago e o total.

## Atualizações de contexto ao fechar
- [ ] docs/modelo-de-dados.md (`purchases` como implementada, enums, CHECKs, índices e CNPJ/chave alfanuméricos)
- [ ] docs/arquitetura.md (rotas de compras/categorias/estabelecimentos; rotas do web; tabela da stack sem RHF,
      shadcn e date-fns por enquanto)
- [ ] docs/decisoes.md (react-router 8.5.0; não usar RHF/shadcn/date-fns nesta fase; CNPJ/chave alfanuméricos; valores da lista)
- [ ] CLAUDE.md (Comandos, se mudarem; e2e com API de compras em memória)
- [ ] docs/roadmap.md (002 → Concluída)
