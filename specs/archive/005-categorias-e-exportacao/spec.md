# Spec 005 — Categorias e exportação

| Campo | Valor |
|---|---|
| Status | Concluída |
| Depende de | 002, 003 |
| Última atualização | 2026-12-05 |

## Objetivo
Ajustar as categorias ao jeito da casa e levar os dados para planilha ou para a declaração de IR.

## Histórias de usuário
- **H1.** Quero criar, renomear e apagar categorias.
- **H2.** Quero baixar as compras e os tributos de um período em CSV que abra certo no Excel.

## Regras de negócio
- **R1.** Nome de categoria único na casa (sem diferenciar maiúsculas).
- **R2.** Não existe categoria arquivada: toda categoria que existe aparece no formulário de compra (Q3).
- **R3.** CSV: separador `;`, decimal com vírgula, datas `dd/mm/aaaa`, UTF-8 com BOM, cabeçalho em português.
- **R4.** O CSV respeita o período e os filtros da lista de onde foi gerado.
- **R5.** Categoria **em uso** (com pelo menos uma compra não excluída) não pode ser apagada. Categoria sem uso pode
  ser apagada, sempre com confirmação. Compras excluídas não contam como uso (Q4, Q6).
- **R6.** A categoria "Outros" não pode ser apagada nem renomeada — garante que sempre exista categoria para lançar
  compras (Q5, Q8).
- **R7.** Renomear muda o nome em todo lugar: lista de compras, painel e CSV passam a mostrar o nome novo.
- **R8.** A tela de categorias é aberta por um link "Categorias" na lista de Compras e no menu da pessoa no
  cabeçalho; o menu principal não ganha item novo (Q2).
- **R9.** Colunas do CSV, nesta ordem, com valores sem "R$" (`1.234,56`) e sem linha de totais (Q7):
  - Compras: Data · Estabelecimento · CNPJ · Documento · Chave de acesso · Categoria · Quem pagou · Valor total ·
    Tributos (total) · Tributo federal · Tributo estadual · Tributo municipal · Sem imposto · Origem do tributo ·
    Observações. Tributo não informado = célula vazia (nunca 0).
  - Tributos: Data de pagamento · Tipo · Esfera · Forma de pagamento · Código da receita · Competência (mm/aaaa) ·
    Descrição · Quem pagou · Principal · Multa · Juros · Total · Observações.

## Critérios de aceite
- **CA-005-01** — Dado a categoria "Mercado" existente, quando tento criar "mercado", então vejo "Categoria já existe".
- **CA-005-02** — Dado a categoria "Restaurante" com 2 compras não excluídas, quando tento apagá-la, então vejo
  "Categoria em uso em 2 compras" e ela continua na tela de categorias e no formulário.
- **CA-005-03** — Dado a lista de compras de outubro/2026, quando exporto, então o arquivo abre no Excel com acentos corretos e valores como `1.234,56`.
- **CA-005-04** — Dado a lista de tributos filtrada por tipo "IPVA", quando exporto, então o CSV contém só os IPVA do período, com principal, multa, juros e total.
- **CA-005-05** — Dado a categoria "Vestuário" sem compras, ou só com compras excluídas, quando apago e confirmo,
  então ela some da tela de categorias e do formulário de compra; e depois consigo criar "Vestuário" de novo.
- **CA-005-06** — Dado a categoria "Outros", quando abro a tela de categorias, então ela não tem as opções de apagar
  nem de renomear; e se a API receber o pedido mesmo assim, responde "A categoria Outros não pode ser alterada".
- **CA-005-07** — Dado a categoria "Mercado" com uma compra de R$ 150,00 em outubro/2026, quando a renomeio para
  "Supermercado", então a lista de compras e o painel de outubro/2026 mostram "Supermercado" com R$ 150,00.

## Fora de escopo
- Importação de CSV, exportação em PDF ou Excel nativo.
- Arquivar ou reativar categoria (Q3).
- Mover as compras de uma categoria para outra antes de apagá-la.

## Perguntas em aberto
- [x] **Q1.** A lista inicial de categorias está boa? (Mercado, Farmácia, Combustível, Restaurante, Vestuário, Serviços, Contas de consumo, Outros) — **Resposta (25/11/2026):** sim, a lista fica como está.
- [x] **Q2.** Onde fica a tela de categorias? — **Resposta (29/11/2026):** link "Categorias" na lista de Compras e no
  menu da pessoa no cabeçalho (R8).
- [x] **Q3.** Dá para arquivar e reativar categoria? — **Resposta (29/11/2026):** não; se a categoria existe, ela
  aparece no sistema (R2).
- [x] **Q4.** Categoria sem nenhuma compra pode ser apagada? — **Resposta (29/11/2026):** sim (R5).
- [x] **Q5.** E a última categoria que sobrar? — **Resposta (29/11/2026):** só a categoria "Outros" não pode ser
  apagada (R6).
- [x] **Q6.** Compras excluídas contam como uso? — **Resposta (29/11/2026):** não (R5).
- [x] **Q7.** Quais colunas no CSV? — **Resposta (29/11/2026):** as da proposta do plano (R9).
- [x] **Q8.** "Outros" pode ser renomeada? — **Resposta (29/11/2026):** não, o nome é fixo (R6).

## Notas de implementação
- **Onde está o código:** regras de nome e de "Outros" em `packages/shared/src/categories.ts` (`categoryNameSchema`,
  `FIXED_CATEGORY`, `isFixedCategory`, `categoryInUseMessage`, `categoryUsageSchema`); CSV em `packages/shared/src/csv.ts`
  (`toCsv`, `csvMoney`, `purchasesCsv`, `directTaxesCsv`, `csvFileName`). API em `apps/api/src/routes/catalog.ts` +
  `services/catalog.ts` (criar, renomear, apagar, `?usage=true`) e `routes/export.ts` + `services/export.ts`
  (`/api/export/purchases.csv` e `/direct-taxes.csv`, com os esquemas de filtro das listas); nomes de pessoas em
  `services/people.ts` (`listAllPeople`). Tela em `apps/web/src/pages/Categories.tsx` (`/categorias`) e botão
  `components/ExportCsvLink.tsx` nas listas; simulador do e2e em `apps/web/e2e/fixtures.ts`.
- **Mudanças em relação ao plano:** nenhuma de comportamento. A troca de `archived` por `deleted_at` virou **duas**
  migrações (`0004_categorias_apagar` e `0005_categorias_sem_arquivar`), porque o `drizzle-kit` pergunta se é renomeação
  e falha sem terminal; o resultado no banco é o mesmo. O seed passou a criar a lista padrão só numa casa sem
  categorias (e sempre garante "Outros"), para não recriar categoria apagada ou renomeada.
- **Concorrência:** gravar compra lê a categoria com `for share` dentro da transação e apagar trava com `for update`
  antes de contar as compras — uma compra lançada no mesmo instante não deixa a categoria apagada com uso.
- **Verificação:** `npm test` (265 testes) e `npm run test:e2e` (91 testes) passando em 05/12/2026; migrações aplicadas
  no app real em 30/11/2026 (com backup antes); CSVs abertos no Excel do PC e tela de categorias testada no celular
  pelo usuário em 05/12/2026.
- **Limitações conhecidas:** o e2e não testa o download de verdade (o Chromium cancela download respondido por
  `page.route`); ele confere o link e lê o arquivo pelo mesmo endereço — o download real foi conferido à mão.
  "Outros" é reconhecida pelo nome (sem coluna própria). Não há como mover as compras de uma categoria antes de
  apagá-la (fora de escopo).

## Histórico
| Data | Mudança |
|---|---|
| 2026-10-30 | Criada no planejamento |
| 2026-11-25 | Q1 respondida (lista de categorias mantida); aprovada pelo usuário; status → Aprovada |
| 2026-11-29 | Q2–Q8 respondidas no planejamento: sem arquivar; apagar categoria sem uso; "Outros" fixa. H1, R2 e CA-005-02 reescritos; R5–R9 e CA-005-05 a 07 novos |
| 2026-11-30 | Plano e tarefas aprovados; status → Em implementação |
| 2026-12-05 | Verificação manual (Excel e celular) feita pelo usuário; todos os critérios atendidos; status → Concluída |
