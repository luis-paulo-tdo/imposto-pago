# Spec 000 — Fundação

| Campo | Valor |
|---|---|
| Status | Em implementação |
| Depende de | — |
| Última atualização | 2026-10-30 |

## Contexto
Antes de qualquer funcionalidade, o projeto precisa de uma base que rode no computador Windows da casa
e que siga a constituição (licenças, versões estáveis, offline).

## Objetivo
Projeto vazio, mas completo de ponta a ponta: banco, API, frontend, testes e Docker funcionando no Windows.

## Histórias de usuário
- **H1.** Como Luis, quero subir o app com um único comando para não depender de configuração manual.
- **H2.** Como Luis, quero saber que versões e licenças estão em uso para evitar surpresas no futuro SaaS.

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

## Histórico
| Data | Mudança |
|---|---|
| 2026-10-30 | Criada no planejamento |
| 2026-10-30 | Q1 resolvida (npm workspaces); Status → Aprovada |
| 2026-10-30 | Plano aprovado (R3: tabela técnica schema_health); Status → Planejada |
| 2026-10-30 | tasks.md aprovado (13 tarefas); Status → Em implementação |
