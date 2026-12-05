# Plano — Spec 005 Categorias e exportação

| Campo | Valor |
|---|---|
| Spec | ./spec.md (status: Em implementação) |
| Status do plano | Aprovado (2026-11-30, revisado em 2026-11-29 com as respostas P-1 a P-5) |

## Resumo da abordagem
Duas partes independentes, sem dependência nova:

1. **Categorias (H1, R1, R2, R5–R8):** sai o "arquivar" (Q3) e entra "apagar" categoria sem uso. Pela constituição
   (P7, exclusão sempre lógica) apagar é marcar `deleted_at` — por isso **uma migração**: `categories` ganha
   `deleted_at`, perde `archived` e o índice único de nome passa a valer só entre as não apagadas (assim "Vestuário"
   apagada pode ser criada de novo — CA-005-05). Entram as rotas de escrita (criar, renomear, apagar), uma tela
   `/categorias` e a regra fixa de "Outros".
2. **Exportação CSV (H2, R3, R4, R9):** a geração do CSV é função pura no shared (`csv.ts`), com testes unitários; a
   API expõe `GET /api/export/purchases.csv` e `GET /api/export/direct-taxes.csv` com **os mesmos filtros** das
   listas, reaproveitando `listPurchases`/`listDirectTaxes`; nas telas de lista, um link "Exportar CSV" monta a URL
   com os filtros atuais da própria URL. O download é um `<a href download>` comum — sem JavaScript de arquivo.

## Impacto no banco
Migrações `0004_categorias_apagar` (coluna e índice) e `0005_categorias_sem_arquivar` (remove `archived`), geradas
pelo `db:generate` em dois passos — num passo só o `drizzle-kit` pergunta no terminal se é renomeação:
- `categories.deleted_at timestamptz null` (exclusão lógica, P7).
- `drop column archived` — sem uso fora da validação de compra; nenhuma tela arquivava. Se houver alguma
  arquivada no banco real (só possível por SQL manual), ela volta a aparecer — conferido no backup da verificação.
- Índice único `(household_id, lower(name))` recriado **parcial**, `where deleted_at is null`.
- Renomear atualiza `updated_at`. Compras (inclusive as excluídas) continuam apontando para a categoria apagada; a
  FK não muda.
- Nenhuma tabela nova → `resetDomain` não muda.

"Outros" é reconhecida pelo nome (`lower(name) = 'outros'`): como não pode ser renomeada nem apagada (R6) e o nome é
único, a identificação é estável — sem coluna nova.

**Seed (repetível):** hoje ele recria as categorias padrão que faltarem, o que traria de volta uma categoria apagada
ou renomeada. Passa a criar a lista padrão **só se a casa não tiver nenhuma categoria**; e sempre garante "Outros".

## API
| Método | Rota | Entrada | Saída | Erros |
|---|---|---|---|---|
| GET | `/api/categories` | — | não apagadas `[{ id, name }]`, ordem alfabética (formulário e filtro; comportamento atual) | — |
| GET | `/api/categories?usage=true` | — | idem com `purchaseCount` (compras não excluídas) e `fixed` (true só em "Outros") | 400 `invalid_filter` |
| POST | `/api/categories` (exige `X-Person-Id`) | `{ name }` | 201 categoria | 400 `fields.name` (vazio/longo); 409 `duplicate_category` + `fields.name` "Categoria já existe" |
| PUT | `/api/categories/:id` (exige `X-Person-Id`) | `{ name }` | 200 categoria | 400 `fields`; 404; 409 `duplicate_category`; 409 `fixed_category` |
| DELETE | `/api/categories/:id` (exige `X-Person-Id`) | — | 204 (marca `deleted_at`) | 404; 409 `category_in_use` "Categoria em uso em N compras"; 409 `fixed_category` "A categoria Outros não pode ser alterada" |
| GET | `/api/export/purchases.csv` | `from, to, person, category, q` (os mesmos de `/api/purchases`) | `text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="compras_<from>_a_<to>.csv"` | 400 `invalid_filter` (JSON) |
| GET | `/api/export/direct-taxes.csv` | `from, to, person, type, sphere, q` (os mesmos de `/api/direct-taxes`) | idem, `tributos_<from>_a_<to>.csv` | 400 `invalid_filter` |

- Rotas de categorias em `routes/catalog.ts` + `services/catalog.ts` (já é o lugar das categorias); exportação em
  `routes/export.ts` + `services/export.ts`, registrada no `app.ts`.
- Duplicado detectado pela violação do índice único (código 23505 do Postgres), como a chave de acesso na spec 002 —
  sem condição de corrida entre "conferir" e "gravar".
- **Apagar × lançar compra ao mesmo tempo:** o DELETE roda numa transação que trava a linha da categoria
  (`select … for update`), conta as compras não excluídas e só então marca `deleted_at`. Criar/editar compra passa a
  ler a categoria com `for share` dentro da transação da gravação; assim uma espera a outra e nunca sobra compra ativa
  numa categoria apagada.
- Validação da compra: a categoria precisa existir e não estar apagada (sai a exceção da "arquivada que já era da
  compra" — uma compra ativa nunca fica com categoria apagada).
- Leitura e exportação não exigem `X-Person-Id` (como as listas). Sem período na URL, o nome do arquivo usa
  `compras.csv`/`tributos.csv`.
- "Quem pagou" no CSV precisa dos nomes das pessoas, inclusive inativas: reaproveita a busca de nomes que o
  `services/dashboard.ts` já faz (extraída para uma função comum).

## Telas e componentes
- **`/categorias` (`pages/Categories.tsx`)** — lista em ordem alfabética com "N compras" ao lado do nome; campo
  "Nova categoria" + botão "Adicionar"; em cada linha "Renomear" (edição na própria linha) e "Apagar". "Apagar" só
  aparece em categoria sem uso; na em uso aparece o texto "em uso" (a API recusa de qualquer jeito — CA-005-02).
  Apagar pede confirmação ("Apagar a categoria Vestuário?"). "Outros" aparece sem botões, com a nota "fixa"
  (CA-005-06). Erros "Categoria já existe" e "Categoria em uso em N compras" junto do campo/linha. Usável em 360 px.
- **Acesso à tela (R8):** link "Categorias" ao lado do filtro de categoria na lista de Compras e no menu da pessoa
  do cabeçalho — o menu principal não ganha item (em 360 px ele já está no limite, D-27).
- **Formulário e filtro de compra:** continuam usando `GET /api/categories`; depois de criar, renomear ou apagar, o
  cache do TanStack Query das categorias é invalidado.
- **Botão "Exportar CSV"** nas listas de Compras e de Tributos: `<a download href="/api/export/...csv?<filtros da URL>">`.
  Desabilitado quando a lista está vazia ou o filtro é inválido.
- Painel: nada muda — `byCategory` já usa o nome vindo das compras (nome atual, R7).

## Código compartilhado (`packages/shared`)
- `categories.ts`: `categoryNameSchema` (trim, espaços repetidos viram um, 1–40 caracteres, mensagens pt-BR),
  `FIXED_CATEGORY = "Outros"` e `isFixedCategory(name)`, mensagens `DUPLICATE_CATEGORY = "Categoria já existe"`,
  `FIXED_CATEGORY_MESSAGE = "A categoria Outros não pode ser alterada"` e `categoryInUseMessage(n)` ("… em 1 compra" /
  "… em 2 compras"), `categoryInputSchema` (`{ name }`), `categoryUsageSchema` (`{ id, name, purchaseCount, fixed }`)
  e a lista correspondente.
- `csv.ts` (novo), funções puras:
  - `toCsv(header, rows)`: separador `;`, quebra de linha `\r\n`, **BOM** `﻿` no início, campo entre aspas
    quando tem `;`, `"`, quebra de linha ou começa com espaço (aspas dobradas por dentro); campo de texto que
    começa com `=`, `+`, `-` ou `@` ganha um `'` na frente (evita fórmula no Excel).
  - `csvMoney(cents | null)`: `123456` → `1.234,56` (reusa `formatBRLInput`, sem "R$"); `null` → célula **vazia**
    (nulo ≠ zero, P5).
  - `purchasesCsv(items, peopleNames)` e `directTaxesCsv(items, peopleNames)` com as colunas de R9, datas via
    `formatDateBR`, competência via `formatMonthYear`, rótulos dos enums em pt-BR (`DOCUMENT_TYPE_LABELS`,
    `TAX_SOURCE_LABELS`, `DIRECT_TAX_TYPE_LABELS`, `TAX_SPHERE_LABELS`, `PAYMENT_DOCUMENT_LABELS`) e
    "Casa (conjunto)" para o conjunto.
  - A ordem das linhas é a mesma da lista na tela (mais recente primeiro).
- Exportar tudo no `index.ts`. API e web só chamam; o e2e (`FakeApi`) usa as mesmas funções.

## Dependências novas
| Pacote | Versão | Licença | Motivo |
|---|---|---|---|
| — | — | — | Nenhuma: CSV gerado por código próprio (formato simples, coberto por testes) |

## Estratégia de testes
| Critério | Tipo de teste | Onde |
|---|---|---|
| CA-005-01 | Unitário `categoryNameSchema`; integração POST "mercado" com "Mercado" existente → 409 "Categoria já existe" (também no renomear); e2e mensagem no campo | `shared/test/categories.test.ts`, `api/test/categories.test.ts`, `web/e2e/categories.spec.ts` |
| CA-005-02 | Unitário `categoryInUseMessage`; integração DELETE com 2 compras → 409 "Categoria em uso em 2 compras" e categoria intacta; e2e linha "em uso" sem botão | idem |
| CA-005-03 | Unitário `toCsv`/`purchasesCsv`: BOM, `;`, `\r\n`, aspas, `1.234,56`, `dd/mm/aaaa`, acentos, tributo nulo vazio. Integração: compras de outubro/2026 → corpo começa com BOM, cabeçalho em pt-BR, só as do período, `Content-Type`/`Content-Disposition`. e2e: botão com `download` e os filtros da URL, conteúdo lido pelo mesmo endereço (o Chromium cancela download respondido por `page.route`). Manual: abrir no Excel do PC | `shared/test/csv.test.ts`, `api/test/export.test.ts`, `web/e2e/export.spec.ts` |
| CA-005-04 | Unitário `directTaxesCsv` (principal, multa, juros, total). Integração: filtro `type=ipva` → só IPVA do período. e2e: exportar com filtro IPVA | idem |
| CA-005-05 | Integração: DELETE sem compras → 204, some de `GET /api/categories`; com só compras excluídas → 204; recriar o nome → 201; compra nova com a apagada → 400. e2e: apagar com confirmação → some da tela e do formulário | `api/test/categories.test.ts`, `web/e2e/categories.spec.ts` |
| CA-005-06 | Unitário `isFixedCategory` ("outros", " Outros "); integração DELETE e PUT em "Outros" → 409; e2e "Outros" sem botões | idem |
| CA-005-07 | Integração: renomear "Mercado" → lista de compras e `GET /api/dashboard` mostram "Supermercado" com 150,00; e2e renomear e ver na lista | `api/test/categories.test.ts`, `web/e2e/categories.spec.ts` |
| R4 (apoio) | Integração: mesmos filtros de pessoa/conjunto/categoria/busca da lista; excluídos não entram; filtro inválido → 400 | `api/test/export.test.ts` |
| Seed (apoio) | Integração: rodar o seed de novo não recria categoria apagada nem renomeada; casa sem categorias recebe a lista padrão | `api/test/seed.test.ts` |

## Perguntas para o usuário — respondidas em 2026-11-29 (já na spec)
- **P-1. Onde fica a tela de categorias?** Link na lista de Compras e no menu da pessoa → spec R8 (Q2).
- **P-2. Dá para desarquivar?** Não existe arquivar → spec R2 (Q3).
- **P-3. Categoria sem uso pode ser apagada?** Sim; compras excluídas não contam → spec R5 (Q4, Q6).
- **P-4. Pode ficar sem categoria?** Só "Outros" é protegida, e com nome fixo → spec R6 (Q5, Q8).
- **P-5. Colunas do CSV.** Proposta aceita → spec R9 (Q7).

## Riscos e alternativas descartadas
- **Excel abrindo errado:** sem BOM o Excel do Windows lê como ANSI e quebra os acentos; com `;` e vírgula decimal ele
  separa as colunas e reconhece os números no Excel em pt-BR. Conferido no Excel real na verificação manual.
- **Fórmula embutida no CSV:** texto começando com `=`/`+`/`-`/`@` vira fórmula no Excel; o `'` na frente neutraliza.
  Risco baixo (dados da própria casa), custo mínimo.
- **Biblioteca de CSV (ex.: papaparse, csv-stringify):** descartada — o formato é fixo e pequeno; uma dependência a
  mais não compensa (P8).
- **Gerar o CSV no navegador** a partir da lista já carregada: descartado — a API é a fonte única, o arquivo sai
  igual de qualquer aparelho e é testável por integração; o link comum funciona também no celular.
- **`DELETE` físico de categoria sem uso:** descartado — a constituição (P7) exige exclusão lógica, e compras
  excluídas ainda apontam para a categoria.
- **Coluna `fixed` no banco para "Outros":** descartada — com o nome fixo e único, reconhecer pelo nome basta.
- **Migração derrubando `archived`:** irreversível pelo Drizzle; o backup antes do `up --build` na verificação cobre.
- **`.xlsx` nativo:** fora de escopo pela spec.
- **Tamanho:** volume doméstico (centenas de linhas por ano); gerar em memória, sem streaming.

## Atualizações de contexto ao fechar
- [x] docs/modelo-de-dados.md (categories: `deleted_at`, sem `archived`, índice parcial, "Outros" fixa, seed; seção "Exportação CSV" com o formato)
- [x] docs/arquitetura.md (rotas de categorias e de exportação; tela `/categorias`; links de exportar nas listas)
- [x] docs/decisoes.md (D-29: CSV próprio, formato Excel pt-BR; "Spec 005: nenhuma dependência nova")
- [x] docs/escopo.md (categoria "editável" → criar, renomear, apagar sem uso; "Outros" fixa)
- [x] CLAUDE.md (`csv.ts` no shared; rotas novas simuladas na `FakeApi`; categoria apagada = `deleted_at`)
- [x] docs/roadmap.md (005 → Concluída)
