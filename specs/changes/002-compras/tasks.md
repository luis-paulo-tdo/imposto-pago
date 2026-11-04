# Tarefas — Spec 002 Lançamento de compras

Regras: tarefas pequenas (até ~1 hora), em ordem de execução, cada uma termina com testes passando.
Marque `[x]` ao concluir. Cite os critérios cobertos.

- [x] **T1.** Shared — valores: `parseBRL` (aceita `1234`, `1234,5`, `1.234,56`; recusa `1,234.56`, `12.5`, mais de 2 casas e negativos, com "Valor inválido"), `formatBRLInput(cents)` (para a edição) e `formatPercent` ("31,45%"). Testes unitários. — apoio a CA-002-01, CA-002-13
- [x] **T2.** Shared — documentos: `normalizeCnpj`/`isValidCnpj` (numérico e alfanumérico, com ou sem pontuação, minúsculas aceitas) e `normalizeAccessKey`/`isValidAccessKey` (44 caracteres, DV módulo 11 com ASCII − 48). Conferir na documentação oficial da NF-e/NFC-e o formato da chave com CNPJ alfanumérico e usar exemplos dela; se divergir do plano, **parar e ajustar a spec**. Testes unitários. — cobre: CA-002-06, CA-002-07, CA-002-14
- [x] **T3.** Shared — datas: `todayInSaoPaulo()` (aaaa-mm-dd no fuso `America/Sao_Paulo`, inclusive perto da meia-noite UTC), `formatDateBR` (dd/mm/aaaa) e `monthRange` (primeiro e último dia do mês). Testes unitários com data fixa. — apoio a CA-002-01, CA-002-08
- [x] **T4.** Shared — compras: enums `DOCUMENT_TYPES`/`TAX_SOURCES` com rótulos pt-BR; `normalizeTaxes` (esferas → total; vazio → nulo e origem "desconhecido"; R$ 0,00 digitado continua 0); `purchaseInputSchema` (mensagens exatas dos critérios); `purchaseSchema` (resposta); `purchaseAmounts` (sem imposto, imposto, %, total; nulos quando não informado) e `summarizePurchases` (% só sobre compras com tributo informado; conta as não informadas). Testes unitários. — cobre: CA-002-02, CA-002-03, CA-002-04, CA-002-09, CA-002-13
- [x] **T5.** Banco: enums `document_type`/`tax_source` e tabela `purchases` no `schema.ts` (convenção "quem pagou" com CHECK de D-21, CHECKs de valores, `tax_total_cents` nulo → origem `desconhecido`), índices (data; chave única entre não excluídas); migração `0002_compras` revisada; `resetDomain` passa a truncar `purchases`. Testes de integração: CHECKs recusam tributo > total, "quem pagou" duplo/vazio; chave repetida só é recusada entre não excluídas. — apoio a CA-002-03, CA-002-04, CA-002-05, CA-002-10
- [x] **T6.** API — leitura de apoio: `GET /api/categories` (não arquivadas, ordem alfabética) e `GET /api/merchants` (nomes distintos de compras ativas, mais recentes primeiro, até 200). Testes de integração. — apoio a CA-002-01 (R8)
- [x] **T7.** API — criar e ler: `services/purchases.ts` + `POST /api/purchases` (`requirePerson`; valida com o schema do shared; aplica `normalizeTaxes`; mapeia `payer` ↔ `paid_by_user_id`/`paid_by_joint`; categoria e pessoa da casa; 400 `validation` com `fields` em pt-BR; 409 `duplicate_access_key` com `existingId`) e `GET /api/purchases/:id` (404 se inexistente ou excluída). Testes de integração. — cobre: CA-002-01, CA-002-02, CA-002-03, CA-002-04, CA-002-05, CA-002-06, CA-002-07, CA-002-14, CA-002-15
- [x] **T8.** API — listar: `GET /api/purchases` com `from`/`to`, `person` (uuid ou `joint`), `category`, `q` (estabelecimento e observações, sem diferenciar maiúsculas), ordem data desc + criação desc, só não excluídas, e `summary` (via `summarizePurchases`). Testes de integração com várias compras. — cobre: CA-002-08, CA-002-09 (totais)
- [x] **T9.** API — editar e excluir: `PUT /api/purchases/:id` (mesmas validações; 409 só se a chave for de **outra** compra ativa) e `DELETE /api/purchases/:id` (grava `deleted_at`; 204; 404 se já excluída). Testes: editar reflete na lista e no `summary`; excluída some da lista/totais, segue no banco e libera a chave. — cobre: CA-002-05, CA-002-09, CA-002-10
- [x] **T10.** Web — rotas: `react-router` 8.5.0 (exata; registrar em `docs/decisoes.md`), rotas `/`, `/compras`, `/compras/nova`, `/compras/:id`; cabeçalho com navegação "Início · Compras" e botão "Nova compra"; página inicial com atalhos. e2e das specs 000 e 001 continuam verdes. — apoio a CA-002-01
- [x] **T11.** e2e — API de compras em memória em `fixtures.ts` (`/api/categories`, `/api/merchants`, `/api/purchases` GET/POST/PUT/DELETE, 409 de chave duplicada), validada pelo `purchaseSchema` do shared; um teste de fumaça do simulador. — apoio a CA-002-01, CA-002-05, CA-002-08, CA-002-09, CA-002-10, CA-002-13
- [x] **T12.** Web — formulário de nova compra (`pages/PurchaseForm.tsx`): data (hoje), total, tributos, estabelecimento (`<datalist>`), categoria, `PayerSelect`; "Mais detalhes" com documento, chave, CNPJ, esferas, origem e observações; `inputMode` decimal/numérico; esferas → total somente leitura; tributo vazio → "Tributo não informado" e origem "Não sei"; validação no cliente com o schema do shared; salvar volta para a lista. e2e: salvar e ver na lista; R$ 28,00 pela soma; erro de tributos > total; quem pagou com "Usuário A"; 360 px sem rolagem e `inputmode`. — cobre: CA-002-01, CA-002-02, CA-002-03, CA-002-11, CA-002-12, CA-002-15
- [x] **T13.** Web — erros vindos da API no formulário: mensagens por campo ("Chave de acesso inválida", "CNPJ inválido") e chave duplicada com aviso e link "Ver compra existente" (salvamento bloqueado). e2e com o simulador. — cobre: CA-002-05, CA-002-06, CA-002-07
- [x] **T14.** Web — lista (`pages/PurchaseList.tsx`): filtros (período com padrão no mês atual, pessoa com "Casa (conjunto)", categoria, busca), itens com data, estabelecimento, quem pagou e os três valores (sem imposto · imposto (%) · total, empilhados no celular), totais do topo e contagem de "não informado". e2e: valores de CA-002-13; filtro e busca aplicados; 360 px sem rolagem. — cobre: CA-002-08, CA-002-13
- [x] **T15.** Web — edição e exclusão: `/compras/:id` reaproveita o formulário com os dados (valores com `formatBRLInput`); salvar atualiza lista e totais; "Excluir" abre diálogo de confirmação (`<dialog>`), cancelar não exclui, confirmar volta para a lista sem a compra. e2e. — cobre: CA-002-09, CA-002-10
- [x] **T16.** Verificação real no PC (roteiro manual): backup, `docker compose up -d --build`; no celular, lançar uma compra real com a nota na mão cronometrando (< 30 s, H1); conferir lista com os três valores; editar; excluir com confirmação e conferir no banco que a linha ficou com `deleted_at`; lançar uma compra "Casa (conjunto)". — cobre: CA-002-01, CA-002-10, CA-002-11, CA-002-12, CA-002-13
  - Progresso (02/11/2026): backup feito; imagem reconstruída; migração 0002 aplicada no boot (3 migrações); `/api/categories` (8), `/api/purchases` (vazia) e rota `/compras/nova` respondendo ✔. Teste no celular (02/11/2026): compra real lançada e conferida na lista; banco com 3 compras ativas, 1 em "Casa (conjunto)". Em 04/11/2026: lançamento em menos de 30 s, tela coube no celular, exclusão com confirmação e `deleted_at` conferido no banco (1 excluída, linha mantida) ✔. Ajustes pedidos no teste: "Nova compra" do mesmo tamanho do botão da pessoa e sem placeholder/dica no campo Tributos.
- [x] **T17.** Fechamento: `docs/modelo-de-dados.md` (`purchases` como implementada, CNPJ/chave alfanuméricos), `docs/arquitetura.md` (rotas da API e do web; stack sem RHF/shadcn/date-fns por enquanto), `docs/decisoes.md` (react-router; dependências adiadas; CNPJ/chave alfanuméricos; valores da lista), `CLAUDE.md` (e2e com API em memória), `docs/roadmap.md`. — apoio ao fechamento (sem CA próprio)
    - Feito (02/11/2026): modelo de dados, arquitetura (rotas e telas), decisões D-23 a D-25 e CLAUDE.md. O roadmap muda no `/spec-fechar`.

## Verificação final
- [ ] Todos os critérios de aceite conferidos (lista abaixo)
- [ ] `npm test` passando
- [ ] `npm run test:e2e` passando
- [ ] Testado no navegador do PC e no celular pela rede local

| Critério | Verificado | Como |
|---|---|---|
| CA-002-01 | [ ] | Integração POST/GET — T7; e2e salvar e ver na lista — T12; manual no celular — T16 |
| CA-002-02 | [ ] | Unitário `normalizeTaxes` — T4; integração grava 2800 e municipal nulo — T7; e2e soma somente leitura — T12 |
| CA-002-03 | [ ] | Unitário (mensagem exata) — T4; integração 400 — T7; e2e mensagem no campo — T12 |
| CA-002-04 | [ ] | Unitário — T4; integração: nulo + origem `desconhecido`, R$ 0,00 continua 0 — T7 |
| CA-002-05 | [ ] | Índice único — T5; integração 409 com `existingId`, excluída libera — T7, T9; e2e aviso com link — T13 |
| CA-002-06 | [ ] | Unitário com chaves oficiais — T2; integração 400 — T7; e2e mensagem — T13 |
| CA-002-07 | [ ] | Unitário — T2; integração 400 — T7; e2e mensagem — T13 |
| CA-002-08 | [ ] | Integração: período, pessoa (incl. `joint`), categoria, busca, ordem — T8; e2e filtros — T14 |
| CA-002-09 | [ ] | Unitário `summarizePurchases` — T4; integração PUT + `summary` — T8, T9; e2e edição — T15 |
| CA-002-10 | [ ] | Integração DELETE lógico — T9; e2e confirmação — T15; manual + conferência no banco — T16 |
| CA-002-11 | [ ] | e2e 360 px e `inputmode` — T12, T14; manual no celular — T16 |
| CA-002-12 | [ ] | e2e formulário novo com a pessoa atual — T12; manual — T16 |
| CA-002-13 | [ ] | Unitário `purchaseAmounts`/`formatPercent` — T1, T4; e2e valores na lista — T14; manual — T16 |
| CA-002-14 | [ ] | Unitário CNPJ alfanumérico — T2; integração grava `12ABC34501DE35` — T7 |
| CA-002-15 | [ ] | Integração sem CNPJ/chave → 201 — T7; e2e sem preencher — T12 |
