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
├── specs/                 # constitution.md, _templates/, NNN-nome/{spec,plan,tasks}.md
├── docs/                  # contexto global: escopo, arquitetura, modelo de dados, decisões, roadmap
├── apps/
│   ├── api/               # Fastify: routes/, services/, db/ (schema + migrations), seed
│   └── web/               # React + Vite: pages/, components/, lib/
├── packages/
│   └── shared/            # esquemas Zod, enums, formatação BRL, cálculos do painel
└── scripts/               # backup.ps1, restore.ps1, liberar-rede.ps1, seed
```

## Identificação sem login (D-04)
- Tela "Quem está usando?" lista as pessoas da casa (`GET /api/people`).
- A escolha fica no navegador (localStorage) e vai em cada requisição no cabeçalho `X-Person-Id`.
- A API valida que a pessoa existe e usa esse id como `created_by_user_id`.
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
- Docker Desktop iniciando com o Windows; contêineres com `restart: unless-stopped`.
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
- `scripts\backup.ps1`: `docker compose exec -T postgres pg_dump` compactado, nome com data, mantém 30 dias.
- Pasta de destino configurável no `.env` (`BACKUP_DIR`), ex.: pasta do OneDrive ou HD externo.
- Agendado diariamente pelo Agendador de Tarefas do Windows.
- `scripts\restore.ps1 <arquivo>` com confirmação.
