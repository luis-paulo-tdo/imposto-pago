# Spec 000 — Fundação

| Campo | Valor |
|---|---|
| Status | Concluída |
| Depende de | — |
| Última atualização | 2026-10-30 |

## Contexto
Antes de qualquer funcionalidade, o projeto precisa de uma base que rode no computador Windows da casa
e que siga a constituição (licenças, versões estáveis, offline).

## Objetivo
Projeto vazio, mas completo de ponta a ponta: banco, API, frontend, testes e Docker funcionando no Windows.

## Histórias de usuário
- **H1.** Como usuário, quero subir o app com um único comando para não depender de configuração manual.
- **H2.** Como usuário, quero saber que versões e licenças estão em uso para evitar surpresas no futuro SaaS.

## Regras de negócio
- **R1.** Versões estáveis vigentes verificadas na data da implementação e registradas em `docs/decisoes.md`.
- **R2.** Estrutura de pastas conforme `docs/arquitetura.md`.
- **R3.** O banco não fica acessível fora da rede interna do Docker.

## Critérios de aceite
- **CA-000-01** — Dado um Windows com Docker Desktop, quando executo `docker compose up -d` na pasta do projeto, então os contêineres `postgres` e `app` sobem e ficam saudáveis.
- **CA-000-02** — Dado o app rodando, quando acesso `http://localhost:8080/api/health`, então recebo HTTP 200 informando que o banco está acessível.
- **CA-000-03** — Dado o app rodando, quando acesso `http://localhost:8080`, então vejo a página inicial do app em português.
- **CA-000-04** — Quando executo `npm test`, então os testes rodam e passam.
- **CA-000-05** — Quando executo `npm run db:migrate`, então as migrações são aplicadas sem erro e de forma repetível.
- **CA-000-06** — Dado o arquivo `docs/decisoes.md`, então todas as dependências diretas estão listadas com versão e licença permissiva.
- **CA-000-07** — Dado o repositório clonado no Windows, então os arquivos de código têm fim de linha LF e os `.ps1` CRLF (via `.gitattributes`).

## Fora de escopo
- Qualquer tela de negócio. Acesso por outros aparelhos (spec 006). Backup (spec 006).

## Perguntas em aberto
- [x] **Q1.** npm workspaces (proposto) ou pnpm (MIT, mais rápido)? → **npm workspaces** (D-14).

## Notas de implementação
Monorepo npm workspaces: `packages/shared` (ex.: `formatBRL`), `apps/api` (Fastify + Drizzle + `pg`),
`apps/web` (React + Vite + Tailwind v4). TypeScript strict em todos. Um contêiner `app` (build
multi-stage) serve a API e o frontend compilado (`@fastify/static` com fallback SPA); `postgres` fica
só na rede interna do Docker. `GET /api/health` faz `SELECT 1`. Migrações com Drizzle; a migração
inicial cria a tabela técnica `schema_health` (R3).

Diferenças em relação ao plano:
- **Versões mais novas que a estável proposta**, verificadas na data: Vitest 5, `@fastify/static` 10
  (compatível com Fastify 5), Node 24 LTS, Postgres 18. Mantido `pg` (MIT) em vez do driver `postgres`
  (Unlicense, fora da P1), como já previa o plano.
- **Testes de integração com Testcontainers** (Postgres descartável), não com o compose de produção —
  mantém o banco fechado e torna `npm test` autossuficiente (exige Docker no ar).
- **Dois ajustes de infra** descobertos na verificação: volume do Postgres 18 em `/var/lib/postgresql`
  (nova convenção 18+); healthcheck do `app` via `node fetch` (busybox wget do Alpine não aceita as
  flags do GNU wget).

Limitações conhecidas:
- Acesso pela rede local, backup e firewall são escopo da **spec 006** (não entram aqui).
- Risco residual aceito: `esbuild@0.18.20` (moderado, dev-only) via `@esbuild-kit` interno do
  `drizzle-kit`; detalhe em `docs/decisoes.md`.
- O e2e valida o frontend em pt-BR via preview do Vite; a verificação do stack completo em `:8080` foi
  manual (`docker compose up -d` + `curl`).

Onde está: `apps/`, `packages/`, `Dockerfile`, `docker-compose.yml`, `apps/api/drizzle/`.

## Histórico
| Data | Mudança |
|---|---|
| 2026-10-30 | Criada no planejamento |
| 2026-10-30 | Q1 resolvida (npm workspaces); Status → Aprovada |
| 2026-10-30 | Plano aprovado (R3: tabela técnica schema_health); Status → Planejada |
| 2026-10-30 | tasks.md aprovado (13 tarefas); Status → Em implementação |
| 2026-10-30 | Implementada e verificada (7/7 critérios); Status → Concluída |
