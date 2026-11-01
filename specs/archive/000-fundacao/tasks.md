# Tarefas — Spec 000 Fundação

Regras: tarefas pequenas (até ~1 hora), em ordem de execução, cada uma termina com testes passando.
Marque `[x]` ao concluir. Cite os critérios cobertos.

- [x] **T1.** Esqueleto do monorepo npm workspaces: `package.json` raiz (workspaces `apps/*`, `packages/*`), `tsconfig.base.json` strict, `.dockerignore`. Confirmar `.gitattributes` aplicando LF/CRLF (`git check-attr`). — cobre: CA-000-07
- [x] **T2.** `packages/shared`: pacote em TS com build, uma função trivial (ex.: `formatBRL`/helper de centavos) e seu teste Vitest. `npm test` roda e passa no workspace. — cobre: CA-000-04
- [x] **T3.** `apps/api` base: Fastify + `app.ts`/`server.ts`, carregamento de env com Zod (`DATABASE_URL`, `APP_PORT`, `TZ`), importando `packages/shared` para provar o encadeamento dos workspaces. — cobre: CA-000-04
- [x] **T4.** Banco com Drizzle: `db/client.ts` (driver `pg`), `drizzle.config.ts`, `db/schema.ts` com a tabela técnica `schema_health`, e `db/migrate.ts`. Gerar a migração inicial em `drizzle/`. — cobre: CA-000-05
- [x] **T5.** Script `npm run db:migrate` + teste de integração que roda a migração **duas vezes** e confirma idempotência (sem erro, `schema_health` com 1 linha). — cobre: CA-000-05
- [x] **T6.** Rota `GET /api/health`: faz `SELECT 1`, responde `200 {status,db,time}` (503 se o banco cair). Teste de integração com `fastify.inject` contra banco de teste. — cobre: CA-000-02
- [x] **T7.** `apps/web` com Vite + React: página inicial mínima em pt-BR ("Imposto Pago" + linha de status consultando `/api/health`). `npm run build` gera o estático. — cobre: CA-000-03
- [x] **T8.** `@fastify/static` servindo o build do `web` em `/` com fallback SPA; a API responde `/api/*` e o frontend o resto. — cobre: CA-000-03
- [x] **T9.** Teste e2e Playwright: abre a home servida pela API e verifica o texto em português. — cobre: CA-000-03
- [x] **T10.** `Dockerfile` multi-stage (build web → build api → runtime Node LTS) e `docker-compose.yml`: serviço `postgres` (healthcheck, **sem** publicar 5432) e `app` (publica 8080, `depends_on: service_healthy`, `restart: unless-stopped`, healthcheck em `/api/health`). — cobre: CA-000-01, CA-000-02
- [x] **T11.** Verificação de ponta a ponta no Windows: `docker compose up -d` com os dois contêineres saudáveis; `http://localhost:8080` abre a home; `http://localhost:8080/api/health` retorna 200. — cobre: CA-000-01, CA-000-02, CA-000-03
- [x] **T12.** Fixar versões estáveis vigentes e licenças de todas as dependências diretas em `docs/decisoes.md` (tabela "Versões fixadas"); confirmar que todas são permissivas (P1). — cobre: CA-000-06
- [x] **T13.** Fechamento: atualizar a seção "Comandos" do `CLAUDE.md`, `docs/arquitetura.md` (estrutura real) e `docs/modelo-de-dados.md` (tabela técnica `schema_health`). — apoio ao fechamento (sem CA próprio)

## Verificação final
- [x] Todos os critérios de aceite conferidos (lista abaixo)
- [x] `npm test` passando (4 testes: shared + api)
- [x] `npm run test:e2e` passando (1 teste)
- [x] Testado no navegador do PC via `docker compose up -d` (acesso pela rede local é escopo da spec 006)

| Critério | Verificado | Como |
|---|---|---|
| CA-000-01 | [x] | `docker compose up -d`: `postgres` e `app` ficaram `healthy` — T10, T11 |
| CA-000-02 | [x] | `GET /api/health` → 200 `{status:ok,db:ok}` (curl + teste `inject`) — T6, T10, T11 |
| CA-000-03 | [x] | Home em pt-BR em `http://localhost:8080` (curl `lang="pt-BR"` + e2e Playwright) — T7, T8, T9, T11 |
| CA-000-04 | [x] | `npm test` roda e passa — T2, T3 |
| CA-000-05 | [x] | migração idempotente, `schema_health` com 1 linha (teste roda 2x) — T4, T5 |
| CA-000-06 | [x] | Dependências com versão + licença permissiva em `docs/decisoes.md` — T12 |
| CA-000-07 | [x] | LF no código, CRLF nos `.ps1` via `.gitattributes` (`git check-attr`) — T1 |
