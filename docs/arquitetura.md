# Arquitetura — protótipo v0.1

## Visão geral
```
 Celular / notebook da casa ──(Wi-Fi, http://IP-do-PC:8080)──┐
                                                              ▼
 Computador Windows do usuário (http://localhost:8080)
 ┌──────────────────────────────────────────────────────────────┐
 │ Docker Desktop (WSL 2)                                        │
 │   ┌──────────────────┐        ┌──────────────────┐            │
 │   │ app :8080        │ ─────► │ postgres :5432   │ (só rede   │
 │   │ API + web pronta │        │ volume persistente│ interna)  │
 │   └──────────────────┘        └──────────────────┘            │
 │ Agendador de Tarefas ─► scripts\backup.ps1 ─► pasta de backup │
 └──────────────────────────────────────────────────────────────┘
```
Um único contêiner `app` serve a API e o frontend compilado. O banco não é exposto fora do Docker.

## Stack (todas com licença permissiva)
| Camada | Escolha | Licença |
|---|---|---|
| Linguagem | TypeScript | Apache-2.0 |
| Runtime | Node.js (LTS ativa) | MIT |
| Monorepo | npm workspaces | (ferramenta) |
| API | Fastify + @fastify/static | MIT |
| Validação | Zod | MIT |
| ORM / migrações | Drizzle ORM + Drizzle Kit | Apache-2.0 |
| Banco | PostgreSQL | PostgreSQL License |
| Frontend | React + Vite + React Router | MIT |
| Estado de servidor | TanStack Query | MIT |
| Formulários | React Hook Form | MIT |
| UI | Tailwind CSS + shadcn/ui (Radix) | MIT |
| Gráficos | Apache ECharts (`echarts-for-react`) | Apache-2.0 / MIT |
| Datas | date-fns | MIT |
| Testes | Vitest, Playwright | MIT / Apache-2.0 |
| Contêineres | Docker Desktop (gratuito para uso pessoal) ou Podman Desktop | — / Apache-2.0 |

Todas as fontes, ícones e bibliotecas são empacotados no build (constituição P3: nada de CDN).

## Estrutura de pastas
```
imposto-pago/
├── CLAUDE.md
├── README.md
├── PRIMEIROS-PASSOS.md
├── docker-compose.yml
├── .env.example
├── .gitattributes
├── .claude/commands/      # /spec-status, /spec-nova, /spec-planejar, /spec-tarefas, /spec-implementar, /spec-fechar
├── specs/                 # constitution.md, _templates/, changes/NNN-nome/ (em andamento), archive/NNN-nome/ (concluídas)
├── docs/                  # contexto global: escopo, arquitetura, modelo de dados, decisões, roadmap
├── apps/
│   ├── api/               # Fastify: routes/, services/, plugins/, db/ (schema, migrações, seed)
│   └── web/               # React + Vite: pages/, components/, lib/
├── packages/
│   └── shared/            # esquemas Zod, enums, formatação BRL, cálculos do painel
└── scripts/               # _comum.ps1, backup.ps1, restore.ps1, agendar-backup.ps1, liberar-rede.ps1; test/ (npm run test:ops)
```

## Identificação sem login (D-04)
- Tela "Quem está usando?" lista as pessoas da casa (`GET /api/people`).
- A escolha fica no navegador (`localStorage`, chave `imposto-pago.person-id`; sem armazenamento, só na memória)
  e vai em cada requisição no cabeçalho `X-Person-Id` (`apps/web/src/lib/api.ts`). Se a pessoa guardada sumir
  da lista, o web limpa a escolha e volta para a tela (`useCurrentPerson`).
- A API (`apps/api/src/plugins/person.ts`, registrado na instância raiz) expõe `app.requirePerson`: `preHandler`
  das rotas de escrita que exige pessoa ativa da casa e preenche `request.person` (vira `created_by_user_id`).
  Sem cabeçalho → 400 `person_required`; inválida/inexistente/inativa → 400 `person_unknown`.
- Cadastro inicial: `seed-cli` (`apps/api/src/db/`), compilado no `dist/` e rodado dentro do contêiner
  (`docker compose exec app node dist/db/seed-cli.js`); cria a casa, as duas pessoas e as categorias, sem duplicar.
- Isso **identifica**, não **protege**. Login entra no backlog se o uso mudar.

## API (REST, prefixo `/api`) — referência; o detalhe final fica em cada `plan.md`
| Método | Rota | Spec |
|---|---|---|
| GET | `/health` | 000 |
| GET | `/people` | 001 |
| GET/POST | `/purchases` · GET/PUT/DELETE `/purchases/:id` | 002 |
| GET/POST | `/direct-taxes` · GET/PUT/DELETE `/direct-taxes/:id` | 003 |
| GET | `/dashboard/summary?from&to&person` · `/dashboard/monthly` | 004 |
| GET/POST/PUT | `/categories` | 005 |
| GET | `/export/purchases.csv` · `/export/direct-taxes.csv` | 005 |

## Rede local no Windows
- O contêiner publica a porta `8080`.
- No próprio PC: `http://localhost:8080`. `localhost` sempre aponta para o próprio aparelho,
  então os outros aparelhos usam o IP do PC (ver com `ipconfig`), ex.: `http://192.168.0.50:8080`.
- IP fixo via reserva DHCP no roteador.
- O Wi-Fi precisa estar como rede **Privada** no Windows; regra de firewall de entrada TCP 8080 só no perfil Privado
  (`scripts\liberar-rede.ps1`, executado como administrador).
- Nenhuma porta aberta no roteador.
- Docker Desktop com **"Start Docker Desktop when you sign in"** ligado (sem isso o app não volta sozinho após
  reiniciar); contêineres com `restart: unless-stopped` e projeto Compose com nome fixo `imposto-pago`.
  Medido em 01/11/2026: app responde ~1 min após o login.
- Com o PC desligado ou suspenso, o app fica indisponível (consequência aceita em D-10).

## Testes
- **Unitários** (`packages/shared`) e **integração da API** (`apps/api`) rodam no Vitest (`npm test`).
- Os testes de integração sobem um **Postgres descartável via Testcontainers** (precisa do Docker no ar);
  não dependem do `docker-compose.yml` de produção, que mantém o banco fechado.
- **e2e** do frontend com Playwright (`npm run test:e2e`), servindo o build com o preview do Vite.

## Desenvolvimento no Windows
- Node.js e Git instalados no Windows; Postgres de desenvolvimento roda no Docker.
- `.gitattributes`: LF para código e scripts usados nos contêineres, CRLF para `.ps1`.
- Nenhum script de projeto depende de bash; comandos documentados funcionam no PowerShell.

## Backup
- Scripts PowerShell (Windows PowerShell 5.1, UTF-8 com BOM) que fazem dot-source de `scripts\_comum.ps1`
  (lê o `.env`, chama `docker compose --project-directory <raiz>`, erros em pt-BR com `exit 1`).
- `scripts\backup.ps1`: `pg_dump -Fc` (formato custom, já compactado) **dentro** do contêiner `postgres` →
  `docker compose cp` para `%TEMP%` → move para `BACKUP_DIR\imposto-pago_AAAA-MM-DD_HHmmss.dump`. Evita o pipe binário
  do PowerShell 5.1 e o OneDrive sincronizar arquivo pela metade. Remove `imposto-pago_*.dump` e
  `antes-de-restaurar_*.dump` mais antigos que `BACKUP_KEEP_DAYS` (padrão 30).
- `BACKUP_DIR` no `.env`; padrão escolhido: pasta do OneDrive (D-17).
- `scripts\agendar-backup.ps1`: tarefa `ImpostoPago-Backup` no Agendador do usuário atual, diária às 18:00
  (`-Horario`), "só quando conectado" e com StartWhenAvailable (roda quando o PC volta, se perdeu o horário).
- `scripts\restore.ps1 <arquivo>`: pede para digitar **RESTAURAR**, faz `antes-de-restaurar_*.dump`, para o `app`,
  converte o dump em SQL (`pg_restore -f`) e aplica com `psql --single-transaction` depois de apagar os schemas e
  recriar o `public` — o banco volta exatamente ao estado do backup, e uma falha desfaz tudo. Religa o `app` sempre.
- `scripts\liberar-rede.ps1` (administrador): regra `ImpostoPago-TCP-<APP_PORT>` de entrada, só perfil Privado,
  criada ou atualizada sem duplicar.
- Testes: `npm run test:ops` (só Windows + Docker) sobe um Compose isolado `-p imposto-pago-ops-test` com `.env`
  temporário; nunca toca o projeto nem o volume reais.
