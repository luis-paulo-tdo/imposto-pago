# Modelo de dados (PostgreSQL)

Convenções: chaves `uuid`; dinheiro em `integer` de centavos (`*_cents`, sempre ≥ 0);
`created_at`, `updated_at` (`timestamptz`) em todas as tabelas; `deleted_at` nos lançamentos.
`household_id` existe desde já para facilitar uma futura versão multi-família (SaaS) sem migração dolorosa.

## schema_health (técnica — spec 000)
Tabela **não** de domínio, criada na fundação para dar um alvo verificável ao pipeline de migração
(CA-000-05 / decisão R3 do plano 000). Mantém sempre uma única linha.

| coluna | tipo | |
|---|---|---|
| id | smallint PK | sempre 1 |
| applied_at | timestamptz | default now() |

## households (spec 001)
| coluna | tipo | |
|---|---|---|
| id | uuid PK | default `gen_random_uuid()` |
| name | text | o seed cria "Casa" |
| created_at, updated_at | timestamptz | default now() |

**Uma única casa na v0.1** (D-22): API e seed usam "a casa existente"; mais de uma é erro de configuração.

## users (spec 001 — as pessoas da casa)
| coluna | tipo | |
|---|---|---|
| id | uuid PK | default `gen_random_uuid()` |
| household_id | uuid FK households | not null |
| name | text | único por household **sem diferenciar maiúsculas** (índice `lower(name)`) |
| active | boolean | default true; inativa some de `GET /api/people` e não é aceita em `X-Person-Id` |
| created_at, updated_at | timestamptz | default now() |

Sem e-mail nem senha na v0.1 (D-04). Se o login entrar no futuro, as colunas chegam por migração.
Criadas pelo seed (`seed-cli`), com os nomes digitados na hora; os nomes reais nunca entram no repositório.

## categories (spec 001; gestão na 005, migrações `0004_categorias_apagar` e `0005_categorias_sem_arquivar`)
| coluna | tipo | |
|---|---|---|
| id | uuid PK | default `gen_random_uuid()` |
| household_id | uuid FK households | not null |
| name | text | único por household sem diferenciar maiúsculas **entre as não apagadas** (índice parcial `lower(name)`) |
| created_at, updated_at | timestamptz | default now() |
| deleted_at | timestamptz null | exclusão lógica (P7) |

Seed: Mercado, Farmácia, Combustível, Restaurante, Vestuário, Serviços, Contas de consumo, Outros — só numa casa sem
categorias; rodar de novo não recria apagada nem renomeada, só garante "Outros".

Regras (spec 005): não existe arquivar; apagar só categoria **sem compras não excluídas** (as excluídas continuam
apontando para ela); "Outros" (`FIXED_CATEGORY`, reconhecida pelo nome) não pode ser apagada nem renomeada.
Apagar trava a categoria (`for update`) e gravar compra a lê com `for share`, então nunca sobra compra ativa numa
categoria apagada. Renomear muda o nome em todo lugar (as compras guardam só o `category_id`).

## purchases (compras — spec 002, migração `0002_compras`)
| coluna | tipo | regra |
|---|---|---|
| id | uuid PK | default `gen_random_uuid()` |
| household_id | uuid FK households | not null |
| paid_by_user_id | uuid FK users null | ver "Quem pagou" abaixo |
| paid_by_joint | boolean | default false — "Casa (conjunto)" |
| created_by_user_id | uuid FK users | not null (pessoa do `X-Person-Id`) |
| purchase_date | date | not null; o formulário sugere hoje (`America/Sao_Paulo`) |
| merchant_name | text | not null, não vazio; até 200 caracteres (shared) |
| merchant_cnpj | char(14) null | opcional; **alfanumérico** (IN RFB 2.229/2024): 12 posições `[0-9A-Z]` + 2 DV numéricos, DV válido |
| document_type | enum `nfce, nfe, nfse, cupom, recibo, sem_documento` | not null |
| access_key | char(44) null | opcional; posições 7–18 (CNPJ do emitente) alfanuméricas, DV mod 11 válido; único por household entre não excluídos |
| total_cents | integer | > 0 — **valor total pago** (já inclui os tributos) |
| tax_total_cents | integer null | 0 ≤ valor ≤ total_cents; nulo = não informado |
| tax_federal_cents | integer null | ≥ 0 |
| tax_state_cents | integer null | ≥ 0 |
| tax_municipal_cents | integer null | ≥ 0 |
| tax_source | enum `nota, consulta_usuario, desconhecido` | not null; `desconhecido` obrigatório quando o tributo é nulo |
| category_id | uuid FK categories | not null |
| notes | text null | até 1000 caracteres (shared) |
| created_at, updated_at | timestamptz | default now() |
| deleted_at | timestamptz null | exclusão lógica |

CHECKs no banco: `purchases_paid_by_check` (quem pagou), `purchases_total_positive`, `purchases_tax_within_total`,
`purchases_spheres_non_negative`, `purchases_untaxed_source`, `purchases_merchant_not_blank`,
`purchases_cnpj_format` (`^[0-9A-Z]{12}[0-9]{2}$`), `purchases_access_key_format` (`^[0-9]{6}[0-9A-Z]{12}[0-9]{26}$`).
O DV do CNPJ e da chave é conferido no shared (`documents.ts`); o banco só garante o formato.

Regras:
- Se alguma esfera for informada, `tax_total_cents` = soma das esferas informadas (`normalizeTaxes`, no shared).
- `tax_total_cents` nulo significa "não informado" — **diferente de zero**. O painel conta essas compras à parte.
- Valores mostrados na lista (`purchaseAmounts`, no shared): **sem imposto** = `total_cents − tax_total_cents`;
  **imposto (%)** = `tax_total_cents ÷ total_cents` (percentual sobre o total pago); **total** = `total_cents`.
- Categoria apagada nunca é aceita (compra ativa nunca fica com categoria apagada). Pessoa inativa não é aceita
  em compra nova; na edição, continua válida só se já era a da própria compra.

## direct_taxes (tributos diretos — spec 003, migração `0003_tributos_diretos`)
| coluna | tipo | regra |
|---|---|---|
| id | uuid PK | default `gen_random_uuid()` |
| household_id | uuid FK households | not null |
| paid_by_user_id | uuid FK users null | ver "Quem pagou" abaixo |
| paid_by_joint | boolean | default false — "Casa (conjunto)" |
| created_by_user_id | uuid FK users | not null (pessoa do `X-Person-Id`) |
| tax_type | enum `direct_tax_type` (ver abaixo) | not null |
| sphere | enum `tax_sphere`: `federal, estadual, municipal` | not null; **sugerida** pelo tipo no formulário, a API aceita qualquer uma (R2) |
| payment_document | enum `payment_document`: `darf, das, gps, dae, dam, boleto, carne, debito_automatico, retido_na_fonte, outro` | not null; IRRF/INSS sugerem `retido_na_fonte` (R5) |
| revenue_code | text null | até 20 caracteres (shared); ex.: 0211, 4600 |
| reference_period | date null | competência, **sempre dia 1** do mês (tela `mm/aaaa`); informativa (R4) |
| payment_date | date | not null — **base dos relatórios** (regime de caixa) |
| principal_cents | integer | > 0 |
| fine_cents | integer | not null, default 0, ≥ 0; vazio na entrada vira 0 (CA-003-03) |
| interest_cents | integer | not null, default 0, ≥ 0; idem |
| total_cents | integer | **coluna gerada** `STORED` = principal + multa + juros; nunca vem da entrada (R3) |
| description | text null | até 200 caracteres (shared); ex.: "IPVA carro — 2ª parcela" (R6: parcelas são lançamentos separados) |
| notes | text null | até 1000 caracteres (shared) |
| created_at, updated_at | timestamptz | default now() |
| deleted_at | timestamptz null | exclusão lógica |

CHECKs no banco: `direct_taxes_paid_by_check` (quem pagou), `direct_taxes_principal_positive`,
`direct_taxes_fine_non_negative`, `direct_taxes_interest_non_negative`, `direct_taxes_reference_period_first_day`.
O shared recusa principal + multa + juros acima do limite do `integer` ("Valor muito alto"), para a coluna gerada
não estourar. Valores sempre ≥ 0: restituição de IR fica fora da v0.1 (backlog).

`tax_type` e esfera sugerida (`suggestedSphere`, no shared):
| tax_type | esfera |
|---|---|
| irpf, irpf_carne_leao, ir_ganho_capital, ir_renda_variavel, irrf, inss, irpj, csll, pis, cofins | federal |
| das | federal (unificado; decisão D-06, confirmada na spec 003) |
| ipva, itcmd | estadual |
| iptu, itbi, iss | municipal |
| taxas_licenciamento, outro | sem sugestão — o usuário escolhe |

Regras:
- Lista padrão pela data de pagamento; a busca `q` olha descrição e observações.
- Pessoa inativa não é aceita em lançamento novo; na edição continua válida só se já era a do lançamento.

## Quem pagou (convenção da spec 001, aplicada em purchases e direct_taxes)
- Uma pessoa **ou** a casa em conjunto (conta compartilhada), nunca os dois:
  `CHECK ((paid_by_joint and paid_by_user_id is null) or (not paid_by_joint and paid_by_user_id is not null))`.
- Booleano explícito em vez de "nulo = conjunto", porque nulo já significa "não informado" no projeto (D-21).
- Na API trafega como `payerSchema` do shared: `"joint"` ou o uuid da pessoa; rótulo "Casa (conjunto)".
- Nas visões por pessoa, "Casa (conjunto)" é uma linha/opção própria e **não é dividida** entre as pessoas.

## Cálculos do painel (`packages/shared/src/dashboard.ts` — `computeDashboard`, spec 004, com testes unitários)
Para um período [from, to] (e pessoa, se filtrada), considerando apenas registros com `deleted_at` nulo. A API
(`GET /api/dashboard`) busca as compras e os tributos com as consultas das listas e entrega à função; o simulador do
e2e chama a mesma função.
- `gasto_compras` = Σ purchases.total_cents onde purchase_date no período
- `impostos_embutidos` = Σ purchases.tax_total_cents (ignora nulos)
- `compras_sem_tributo` = contagem de purchases com tax_total_cents nulo
- `impostos_diretos` = Σ direct_taxes.principal_cents onde payment_date no período
- `multas_juros` = Σ (fine_cents + interest_cents) — à parte, **fora** do total de impostos
- `total_impostos` = impostos_embutidos + impostos_diretos
- `saiu_do_bolso` = gasto_compras (todas, inclusive sem tributo) + impostos_diretos + multas_juros
- `carga_consumo` = impostos_embutidos ÷ Σ total_cents **apenas das compras com tributo informado**
  (para não diluir o percentual com compras sem informação)
- `imposto_sobre_saiu_do_bolso` = total_impostos ÷ saiu_do_bolso
- Percentuais com 1 casa, calculados sobre centavos inteiros; sem base (divisor 0) → nulo, exibido como "—".
- Quebras:
  - **esfera**: esferas informadas nas compras + principal dos tributos diretos da esfera; "embutido sem esfera" =
    tributo das compras sem nenhuma esfera informada;
  - **pessoa**: `paid_by_user_id` (pessoas ativas sempre; inativas só com lançamento), com `paid_by_joint` como
    "Casa (conjunto)" à parte, sem dividir valores;
  - **categoria**: só compras (impostos só dos informados, com contagem dos não informados);
  - **tax_type**: só tributos diretos (principal; multas e juros à parte);
  - **mês**: de `from` até o menor entre `to` e o mês atual (São Paulo); coluna do gráfico = saiu_do_bolso, com
    embutidos e diretos empilhados na base.

Critério de data: regime de caixa — compra pela data da compra, tributo pela data de pagamento.

## Exportação CSV (spec 005 — `csv.ts` do shared)
- Formato do Excel em pt-BR: BOM UTF-8, separador `;`, linhas `\r\n`, valores `1.234,56` sem "R$", datas
  `dd/mm/aaaa`, competência `mm/aaaa`; aspas quando o texto tem `;`, `"`, quebra de linha ou começa com espaço;
  `'` na frente de texto que começa com `=`, `+`, `-` ou `@` (evita fórmula).
- Nulo vira célula **vazia**, nunca 0 (tributo não informado; "Sem imposto" também fica vazio).
- Colunas e ordem na spec 005 (R9); linhas na ordem da lista; sem linha de totais.

## Índices
- unique users (household_id, lower(name)) · unique categories (household_id, lower(name)) where deleted_at is null
- purchases (household_id, purchase_date) where deleted_at is null
- direct_taxes (household_id, payment_date) where deleted_at is null
- unique purchases (household_id, access_key) where access_key is not null and deleted_at is null
