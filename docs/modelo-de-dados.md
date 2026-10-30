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

## households
| coluna | tipo | |
|---|---|---|
| id | uuid PK | |
| name | text | ex.: "Casa" |

## users
| coluna | tipo | |
|---|---|---|
| id | uuid PK | |
| household_id | uuid FK | |
| name | text | único por household |
| active | boolean | default true |

Sem e-mail nem senha na v0.1 (D-04). Se o login entrar no futuro, as colunas chegam por migração.

## categories
| coluna | tipo | |
|---|---|---|
| id | uuid PK | |
| household_id | uuid FK | |
| name | text | único por household |
| archived | boolean | default false |

Seed: Mercado, Farmácia, Combustível, Restaurante, Vestuário, Serviços, Contas de consumo, Outros.

## purchases (compras)
| coluna | tipo | regra |
|---|---|---|
| id | uuid PK | |
| household_id | uuid FK | |
| paid_by_user_id | uuid FK users | |
| created_by_user_id | uuid FK users | |
| purchase_date | date | |
| merchant_name | text | |
| merchant_cnpj | char(14) null | só dígitos, DV válido |
| document_type | enum `nfce, nfe, nfse, cupom, recibo, sem_documento` | |
| access_key | char(44) null | único por household entre não excluídos |
| total_cents | integer | > 0 |
| tax_total_cents | integer null | ≤ total_cents |
| tax_federal_cents | integer null | |
| tax_state_cents | integer null | |
| tax_municipal_cents | integer null | |
| tax_source | enum `nota, consulta_usuario, desconhecido` | |
| category_id | uuid FK | |
| notes | text null | |
| deleted_at | timestamptz null | |

Regras:
- Se alguma esfera for informada, `tax_total_cents` = soma das esferas informadas (calculado na API).
- `tax_total_cents` nulo significa "não informado" — **diferente de zero**. O painel conta essas compras à parte.

## direct_taxes (tributos diretos)
| coluna | tipo | regra |
|---|---|---|
| id | uuid PK | |
| household_id | uuid FK | |
| paid_by_user_id | uuid FK | |
| created_by_user_id | uuid FK | |
| tax_type | enum (ver abaixo) | |
| sphere | enum `federal, estadual, municipal` | sugerido pelo tipo |
| payment_document | enum `darf, das, gps, dae, dam, boleto, carne, debito_automatico, retido_na_fonte, outro` | |
| revenue_code | text null | |
| reference_period | date null | primeiro dia do mês de competência |
| payment_date | date | base dos relatórios |
| principal_cents | integer | > 0 |
| fine_cents | integer | default 0 |
| interest_cents | integer | default 0 |
| total_cents | integer | coluna gerada = principal + multa + juros |
| description | text null | |
| notes | text null | |
| deleted_at | timestamptz null | |

`tax_type` e esfera sugerida:
| tax_type | esfera |
|---|---|
| irpf, irpf_carne_leao, ir_ganho_capital, ir_renda_variavel, irrf, inss, irpj, csll, pis, cofins | federal |
| das | federal (unificado; ver decisão D-06) |
| ipva, itcmd | estadual |
| iptu, itbi, iss | municipal |
| taxas_licenciamento, outro | escolher |

## Cálculos do painel (`packages/shared`, com testes unitários)
Para um período [from, to], considerando apenas registros com `deleted_at` nulo:
- `gasto_compras` = Σ purchases.total_cents onde purchase_date no período
- `impostos_embutidos` = Σ purchases.tax_total_cents (ignora nulos)
- `compras_sem_tributo` = contagem de purchases com tax_total_cents nulo
- `impostos_diretos` = Σ direct_taxes.principal_cents onde payment_date no período
- `multas_juros` = Σ (fine_cents + interest_cents)
- `total_impostos` = impostos_embutidos + impostos_diretos
- `carga_consumo` = impostos_embutidos ÷ Σ total_cents **apenas das compras com tributo informado**
  (para não diluir o percentual com compras sem informação)
- Quebras: por esfera, por mês, por pessoa (`paid_by`), por categoria, por tax_type

Critério de data: regime de caixa — compra pela data da compra, tributo pela data de pagamento.

## Índices
- purchases (household_id, purchase_date) where deleted_at is null
- direct_taxes (household_id, payment_date) where deleted_at is null
- unique purchases (household_id, access_key) where access_key is not null and deleted_at is null
