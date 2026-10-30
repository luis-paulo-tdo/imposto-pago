# Plano — Spec 000 Fundação

| Campo | Valor |
|---|---|
| Spec | ./spec.md (status: Aprovada) |
| Status do plano | Aprovado |

## Resumo da abordagem
Montar o monorepo **npm workspaces** (D-14) com três pacotes — `apps/api`, `apps/web`,
`packages/shared` — em TypeScript strict, e um `docker-compose.yml` que sobe `postgres` (só na rede
interna do Docker) e um único contêiner `app` (build multi-stage: compila o `web`, compila a `api`,
e a `api` serve o frontend estático). A fundação "liga" o app de ponta a ponta — banco, migrações,
API com `/api/health`, uma página inicial em português e os três tipos de teste — **sem nenhuma tela
de negócio** e **sem tabelas de domínio** (essas chegam nas specs 001+).

Princípio P8 (não antecipar): a fundação instala só o necessário para rodar. Libs de funcionalidade
(TanStack Query, React Hook Form, ECharts, shadcn/ui) entram nas specs que as usarem.

## Estrutura de pastas criada
```
package.json                 # raiz: workspaces [apps/*, packages/*], scripts agregadores
tsconfig.base.json           # strict compartilhado
docker-compose.yml
Dockerfile                   # multi-stage: build web + build api → runtime node
.dockerignore
apps/
  api/   package.json  tsconfig.json  src/{server.ts,app.ts,routes/health.ts,db/{client.ts,schema.ts,migrate.ts}}  drizzle.config.ts  drizzle/  test/
  web/   package.json  tsconfig.json  vite.config.ts  index.html  src/{main.tsx,App.tsx}  e2e/
packages/
  shared/ package.json  tsconfig.json  src/index.ts  test/
```

## Impacto no banco
- Configura o **pipeline de migrações** com Drizzle Kit (`drizzle/` + journal). `apps/api/src/db/schema.ts`
  começa **sem tabelas de domínio** (elas pertencem à spec 001+).
- Para `npm run db:migrate` ser verificável e repetível (CA-000-05) sem inventar tabela de negócio,
  a migração inicial cria apenas uma tabela técnica `schema_health (id smallint primary key default 1,
  applied_at timestamptz not null default now())` com uma linha. Serve de prova viva de que a migração
  rodou; permanece como marcador quando a 001 trouxer o schema real. **Decidido (R3).**
- `postgres` **não publica a porta 5432 no host** (P3 / R3): só a rede interna do Compose a enxerga.

## API
| Método | Rota | Entrada | Saída | Erros |
|---|---|---|---|---|
| GET | `/api/health` | — | `200 {status:"ok", db:"ok", time:<ISO>}` após `SELECT 1` no banco | `503 {status:"error", db:"down"}` se o banco não responder |

- Fastify + `@fastify/static` servindo o build do `web` a partir de `/`, com fallback SPA para `index.html`.
- `TZ=America/Sao_Paulo` e `DATABASE_URL` lidos do ambiente (`.env` já existe).

## Telas e componentes
- Página inicial mínima em **pt-BR** (`App.tsx`): título "Imposto Pago" e uma linha de status que
  consulta `/api/health`. Sem navegação nem telas de negócio (CA-000-03).

## Código compartilhado (`packages/shared`)
- Esqueleto do pacote com build e uma função trivial de exemplo **com teste** (ex.: `formatBRL` ou um
  `cents` helper), só para validar que o workspace compartilhado compila, é importado pela `api`/`web`
  e tem cobertura de teste. As funções reais de cálculo chegam com as specs 002/004.

## Dependências novas
Versões fixadas **na implementação** (CA-000-06 / R1), verificando a estável vigente na data e a licença.
Abaixo a proposta (major) e a licença já conhecida — todas permissivas (P1):

| Pacote | Versão (proposta) | Licença | Motivo |
|---|---|---|---|
| typescript | 5.x | Apache-2.0 | Linguagem (strict) |
| Node.js (imagem base) | LTS ativa (ex.: 22/24) | MIT | Runtime |
| postgres (imagem Docker) | 17 ou 18 | PostgreSQL | Banco |
| fastify | 5.x | MIT | API |
| @fastify/static | 8.x | MIT | Servir o frontend compilado |
| drizzle-orm | 0.3x | Apache-2.0 | ORM |
| drizzle-kit | 0.3x | Apache-2.0 | Migrações |
| pg (node-postgres) | 8.x | MIT | Driver PostgreSQL (MIT; evita o driver `postgres` sob Unlicense, fora da P1) |
| zod | 3.x | MIT | Validação de env/contratos |
| react + react-dom | 19.x | MIT | Frontend |
| vite + @vitejs/plugin-react | 6.x/7.x | MIT | Build/dev do web |
| tailwindcss | 4.x | MIT | Estilo (base; shadcn/ui só quando houver tela de negócio) |
| tsx | 4.x | MIT | Rodar TS em dev/migração |
| vitest | 3.x | MIT | Testes unitários e de API |
| @playwright/test | 1.x | Apache-2.0 | Teste e2e da página inicial |

> `react-router` e libs de dados/UI de funcionalidade **não** entram na 000 (P8).

## Scripts (raiz)
- `npm run dev` — sobe `postgres` no Docker + `api` (tsx watch) + `web` (vite) em paralelo.
- `npm run build` — build do `web` e da `api`.
- `npm test` — Vitest nos workspaces (CA-000-04).
- `npm run test:e2e` — Playwright.
- `npm run db:migrate` — aplica migrações Drizzle (CA-000-05).
- `docker compose up -d` — sobe `postgres` + `app` (CA-000-01).

## Estratégia de testes
| Critério | Tipo de teste | Onde |
|---|---|---|
| CA-000-01 (contêineres saudáveis) | Healthcheck no Compose + verificação manual/smoke | `docker-compose.yml` (healthcheck de `postgres` e `app`) |
| CA-000-02 (`/api/health` 200 + db ok) | Integração (Fastify `inject`) contra banco de teste | `apps/api/test/health.test.ts` — nome cita `CA-000-02` |
| CA-000-03 (home em pt-BR) | e2e | `apps/web/e2e/home.spec.ts` — cita `CA-000-03` |
| CA-000-04 (`npm test` passa) | O próprio setup Vitest | `packages/shared/test/*`, `apps/api/test/*` |
| CA-000-05 (migrar é repetível) | Integração: rodar migrate 2x e conferir idempotência | `apps/api/test/migrate.test.ts` — cita `CA-000-05` |
| CA-000-06 (deps com versão+licença) | Checklist no fechamento + preenchimento de `docs/decisoes.md` | manual (sem teste automatizado) |
| CA-000-07 (LF/CRLF) | `.gitattributes` já existe; conferência no fechamento | manual / `git check-attr` |

## Riscos e alternativas descartadas
- **R1 — Versão do Node LTS:** em out/2026 pode haver nova LTS. Fixar a ativa na implementação e registrar em `docs/decisoes.md`.
- **R2 — Timing do healthcheck do `postgres`:** a `api` precisa esperar o banco. Usar `depends_on: condition: service_healthy` e retry na conexão.
- **R3 — Migração inicial sem domínio (resolvido):** adotada a tabela técnica `schema_health` para tornar CA-000-05 verificável. Alternativa descartada: baseline vazia (só o journal do Drizzle).
- **R4 — Perf de I/O no WSL2:** manter o código no sistema de arquivos do Windows é aceitável para dev; `node_modules` no contêiner para o runtime.
- **Descartado:** driver `postgres` (porsager) por estar sob Unlicense, fora da lista da P1 — usamos `pg` (MIT). NestJS descartado na D-08.

## Atualizações de contexto ao fechar
- [ ] docs/modelo-de-dados.md (registrar a tabela técnica `schema_health`, se adotada)
- [ ] docs/arquitetura.md (confirmar estrutura real criada)
- [ ] docs/decisoes.md (versões fixadas + licenças)
- [ ] CLAUDE.md (seção "Comandos" com os comandos reais)
