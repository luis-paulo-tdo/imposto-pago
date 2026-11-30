# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Imposto Pago — instruções para o Claude Code

## O que é
Aplicação web de uso doméstico (dois usuários) para registrar **tudo o que pagamos** e ver, por período,
**quanto disso foi imposto**:
- **Impostos embutidos** em compras (notas, cupons, recibos): o usuário digita o valor da compra e o
  valor de tributos informado na nota (Lei 12.741/2012).
- **Impostos diretos** pagos por guia ou retidos: IRPF, IRPJ, DARF, DAS, IPVA, IPTU, IRRF etc.

Roda **apenas na rede local**, no computador Windows da casa, via Docker Desktop.
Sem login: cada pessoa só escolhe "quem está usando".

**Estado atual:** sempre em `docs/roadmap.md`.

## Desenvolvimento orientado a specs (SDD) — obrigatório
Este projeto segue **Spec-Driven Development**. Leia `specs/README.md` antes de qualquer tarefa.

Fluxo de cada funcionalidade: `spec-negocio.md` + `spec.md` → aprovação → `plan.md` → aprovação → `tasks.md` → implementação → fechamento.

Cada spec tem também um `spec-negocio.md` (D-13): explica o problema e o valor em linguagem para leigo.
É material de apoio; a `spec.md` continua sendo a fonte da verdade do comportamento.

Regras:
1. **Sem spec aprovada, sem código.** Se o pedido não tem spec, proponha criar uma (`/spec-nova`).
2. **A spec é a fonte da verdade.** Mudou o comportamento? Atualize a spec **antes** do código.
3. **Não decida regra de negócio sozinho.** Registre em "Perguntas em aberto" da spec e pergunte.
4. **Rastreabilidade:** cada critério de aceite tem um ID (`CA-002-03`); o teste que o cobre cita o ID no nome.
5. **Contexto vivo:** ao fechar uma spec, atualize `docs/` (modelo de dados, arquitetura, decisões),
   `docs/roadmap.md` e a seção "Comandos" abaixo. O próximo trabalho deve começar com contexto correto.
6. Uma spec em implementação por vez.

Comandos do projeto (em `.claude/commands/`):
`/spec-status`, `/spec-nova`, `/spec-planejar`, `/spec-tarefas`, `/spec-implementar`, `/spec-fechar`.

## Leitura de contexto
- `specs/constitution.md` — princípios inegociáveis (licenças, versões, dinheiro, datas, idioma)
- `specs/changes/NNN-*/` — specs ainda não concluídas · `specs/archive/NNN-*/` — specs concluídas (o `/spec-fechar` move de uma para a outra)
- `docs/escopo.md` — visão do produto e limites da v0.1
- `docs/arquitetura.md` — stack, pastas, API, rede local no Windows
- `docs/modelo-de-dados.md` — esquema do banco (fonte única)
- `docs/decisoes.md` — decisões tomadas e versões fixadas
- `docs/roadmap.md` — ordem das specs e status
- `PRIMEIROS-PASSOS.md` — preparar um computador novo (instalações e primeira execução)

## Invariantes ao escrever código
Derivados de `specs/constitution.md`; valem para toda mudança e raramente aparecem no pedido:
- **Dinheiro em centavos inteiros** (`*_cents`, nunca ponto flutuante). Valores ≥ 0.
- **Nulo ≠ zero.** "Não informado" (tributo nulo) é contado à parte nos totais do painel, nunca como 0.
- **Datas:** banco em `date`/`timestamptz` (UTC); tela em `dd/mm/aaaa`, fuso `America/Sao_Paulo`.
  Relatórios em **regime de caixa** (compra pela data da compra, tributo pela data de pagamento).
- **Exclusão lógica** (`deleted_at`), sempre com confirmação. Nunca `DELETE` físico de lançamentos.
- **`household_id` em todas as tabelas** desde já (futuro multi-família), mas sem outros recursos "para o futuro".
- **Só licenças permissivas** (MIT, Apache-2.0, BSD, ISC, 0BSD, PostgreSQL). Toda dependência nova vai em `docs/decisoes.md`.
- **100% local/offline:** nada de CDN, telemetria ou chamada externa; tudo empacotado no build.
- **O app registra, não estima:** nunca busca nem calcula imposto sozinho — só soma o que o usuário digitou.
- **TypeScript strict.** UI em pt-BR; código, tabelas e variáveis em inglês. Telas usáveis em 360 px e desktop.

## Stack e layout (monorepo npm workspaces)
Fastify + Zod + Drizzle ORM (PostgreSQL) na API; React + Vite + Tailwind/shadcn + TanStack Query no web;
um único contêiner `app` serve API e frontend compilado. Detalhes e versões em `docs/arquitetura.md` / `docs/decisoes.md`.
- `apps/api/` — Fastify: `routes/`, `services/` (regras de negócio isoladas), `db/` (schema + migrações), seed.
- `apps/web/` — React: `pages/`, `components/`, `lib/`.
- `packages/shared/` — esquemas Zod, enums, formatação BRL e **cálculos do painel** (com testes unitários).
- `scripts/` — `backup.ps1`, `restore.ps1`, `agendar-backup.ps1`, `liberar-rede.ps1` (PowerShell).
  Todos fazem dot-source de `_comum.ps1` (leitura do `.env`, erros em pt-BR com `exit 1`). Precisam rodar no
  **Windows PowerShell 5.1** e ficam salvos em **UTF-8 com BOM** (senão os acentos quebram).
  Testes em `scripts/test/` sobem um Compose isolado (`-p imposto-pago-ops-test`, `.env` temporário) — nunca
  tocam o projeto nem o volume reais.

Como as peças se ligam (exige ler vários arquivos para ver):
- `@imposto-pago/shared` é consumido pelo **`dist/` compilado** (via `exports`). Depois de mudar o
  shared, rode `npm run build -w @imposto-pago/shared` antes de api/web enxergarem a mudança.
- `apps/api/src/app.ts` exporta `buildApp({ db, webRoot? })` sem efeitos colaterais; `server.ts` lê o env
  (`env.ts`, validado com Zod), **aplica as migrações no boot** e sobe o servidor. Com `webRoot`, a API
  serve o frontend compilado com fallback SPA; rotas `/api/*` desconhecidas devolvem 404 JSON.
- Em dev, o Vite faz proxy de `/api` para `http://localhost:8080`.
- Testes de API: `apps/api/test/globalSetup.ts` sobe **um** Postgres via Testcontainers, aplica as
  migrações e entrega a URL por `inject("databaseUrl")`. Cada teste cria `createDb(...)` + `buildApp(...)`
  e usa `app.inject(...)` (sem porta real). Arquivos rodam em série (`fileParallelism: false`) porque
  compartilham o banco — os testes devem limpar/isolar os próprios dados.
- Migrações Drizzle ficam em `apps/api/drizzle/`; o schema em `apps/api/src/db/schema.ts`.
- Pessoa atual: o web manda `X-Person-Id`; rotas de escrita usam `{ preHandler: app.requirePerson }` e leem
  `request.person` (`apps/api/src/plugins/person.ts`, registrado sem encapsulamento). "Quem pagou" segue
  `payerSchema`/`payerOptions` do shared e as colunas `paid_by_user_id` + `paid_by_joint` (D-21).
- Testes de API limpam o domínio com `resetDomain(db)` (`apps/api/test/helpers.ts`); ao criar tabela nova,
  inclua-a no `truncate` de lá.
- O e2e roda só com `vite preview` (sem API): as rotas são simuladas com `page.route` em
  `apps/web/e2e/fixtures.ts` (`mockApi`, `presetPerson`). `mockApi` devolve uma `FakeApi` com compras
  (`add`, `active`, `purchases`), tributos diretos (`addTax`, `activeTaxes`, `directTaxes`) e `categories` em memória, e o
  `/api/dashboard` calculado com o `computeDashboard` do shared; ao criar rota nova na API, simule-a lá. Nomes de pessoas em testes/docs:
  "Usuário A"/"Usuário B".
- Compras: a lógica de valores fica no shared (`purchases.ts`: `validatePurchaseInput`, `normalizeTaxes`,
  `purchaseAmounts`, `summarizePurchases`; `documents.ts`: CNPJ/chave alfanuméricos). API e web só a chamam.
- Tributos diretos: o mesmo, em `directTaxes.ts` do shared (`validateDirectTaxInput`, `suggestedSphere`,
  `suggestedPaymentDocument`, `directTaxTotal`, `summarizeDirectTaxes`); competência `mm/aaaa` em `dates.ts`.
  O `total_cents` é coluna gerada no banco — nunca grave o total pela aplicação.
- Painel (tela inicial `/`): todos os números saem de `computeDashboard` (`dashboard.ts` do shared); a API
  (`GET /api/dashboard`) só busca com `listPurchases`/`listDirectTaxes` e chama a função. Períodos prontos e meses
  do gráfico em `dates.ts` (`periodPreset`, `monthsInRange`). Gráfico em SVG próprio (`MonthlyChart.tsx`), sem biblioteca.
- Categorias (spec 005): sem "arquivar"; apagar é lógico (`deleted_at`) e só sem compras não excluídas; "Outros" é fixa
  (`FIXED_CATEGORY`/`isFixedCategory` em `categories.ts` do shared). Gravar compra lê a categoria com `for share` dentro
  da transação; apagar trava com `for update`. O seed só cria a lista padrão numa casa sem categorias.
- Exportação CSV: `csv.ts` do shared (`toCsv`, `csvMoney`, `purchasesCsv`, `directTaxesCsv`, `csvFileName`); a API
  (`routes/export.ts`) reaproveita os esquemas de filtro das listas e `listPurchases`/`listDirectTaxes`. No e2e, a `FakeApi`
  simula categorias e exportação; o Chromium cancela download respondido por `page.route`, então o teste lê o arquivo
  pelo `href` do link.
- Erros de negócio da API: `DomainError`/`sendDomainError`/`isUniqueViolation` (`services/errors.ts`); busca por texto com
  `likePattern` (`services/search.ts`). Campos comuns do shared (centavos, texto opcional) em `fields.ts`.

## Ambiente
- Windows 10/11, Docker Desktop (backend WSL 2, com "Start Docker Desktop when you sign in" ligado — sem isso o app
  não volta sozinho após reiniciar), Node.js LTS (≥ 24, exigido em `engines`) nativo no Windows, Git for Windows.
- Scripts de operação em **PowerShell** (`scripts/*.ps1`).
- Comandos de terminal que você sugerir devem funcionar no PowerShell.
- Fins de linha controlados por `.gitattributes` (LF no código, CRLF nos `.ps1`).

## Comandos
Pré-requisitos: copiar `.env.example` para `.env`; Docker Desktop no ar. `npm install` na raiz.
- Subir tudo (prod local): `docker compose up -d` → http://localhost:8080 (banco não exposto fora do Docker)
- Desenvolvimento: `npm run dev` (compila o shared e sobe api em :8080 com `tsx watch` + web via Vite).
  **Não** sobe o `postgres`, e o `DATABASE_URL` do `.env` aponta para o host `postgres` (só existe dentro do
  Docker) — problema conhecido no backlog do roadmap; para rodar a api fora do Docker é preciso um Postgres
  acessível e um `DATABASE_URL` com `localhost`.
- Build: `npm run build` (shared → web → api)
- Testes (unit + integração): `npm test` — os testes de API usam Testcontainers (exigem Docker no ar)
- Um projeto só: `npx vitest run --project shared` (sem Docker) ou `--project api`
- Um arquivo/teste: `npx vitest run apps/api/test/health.test.ts` · por nome: `npx vitest run -t "CA-000-02"`
- Testes e2e: `npm run test:e2e` — na 1ª vez, `npx playwright install chromium`
  (o Playwright compila o web e sobe `vite preview` na porta 4173; testes em `apps/web/e2e/`)
- Não há script de lint; a checagem de tipos acontece no `npm run build` (`tsc` em cada workspace).
- Migrações: `npm run db:migrate` · gerar nova: `npm run db:generate -w @imposto-pago/api -- --name <nome>`
  (não interativo: se trocar uma coluna por outra, gere em dois passos — o `drizzle-kit` pergunta se é renomeação e falha sem TTY)
- Cadastro inicial (seed): em produção `docker compose exec app node dist/db/seed-cli.js` (pergunta os nomes;
  ou `-T ... --pessoa "X" --pessoa "Y"`); em dev `npm run db:seed` (exige `DATABASE_URL` acessível). Repetível.
- Testes dos scripts de operação: `npm run test:ops` — lentos, só Windows + Docker; ficam **fora** do `npm test`
- Operação (detalhes no `README.md`), sempre com `powershell -ExecutionPolicy Bypass -File ...`:
  - `scripts\backup.ps1` — `pg_dump` formato custom datado em `BACKUP_DIR`, remove os com mais de `BACKUP_KEEP_DAYS`
  - `scripts\agendar-backup.ps1 [-Horario 21:30]` — tarefa diária no Agendador (padrão 18:00); rodar de novo atualiza
  - `scripts\restore.ps1 <arquivo.dump>` — pede confirmação e faz backup antes de restaurar
  - `scripts\liberar-rede.ps1` — regra de firewall para acessar o app pela rede local (rodar como administrador)
