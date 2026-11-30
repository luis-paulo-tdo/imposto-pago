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
| Formulários | Estado próprio em strings + validação Zod do shared (`apps/web/src/lib/purchaseForm.ts`) | — |
| UI | Tailwind CSS (componentes próprios em `components/`) | MIT |
| Gráficos | SVG próprio (`apps/web/src/components/MonthlyChart.tsx`), sem biblioteca (D-28) | — |
| Datas | Funções próprias no shared (`dates.ts`, `Intl` com `America/Sao_Paulo`) | — |

React Hook Form, shadcn/ui e date-fns ficaram **fora** por enquanto (spec 002): os formulários e telas atuais
não precisam deles. Entram por spec, se uma tela justificar (D-23).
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
| GET | `/purchases?from&to&person&category&q` (lista + `summary`) · GET `/purchases/:id` | 002 |
| POST | `/purchases` · PUT/DELETE `/purchases/:id` (exigem `X-Person-Id`) | 002 |
| GET | `/categories` (não apagadas) · `/categories?usage=true` (com `purchaseCount` e `fixed`) · `/merchants` (nomes já usados) | 002, 005 |
| GET | `/direct-taxes?from&to&person&type&sphere&q` (lista + `summary`) · GET `/direct-taxes/:id` | 003 |
| POST | `/direct-taxes` · PUT/DELETE `/direct-taxes/:id` (exigem `X-Person-Id`) | 003 |
| GET | `/dashboard?from&to&person` (totais, indicadores, divisões e série mensal) | 004 |
| POST | `/categories` · PUT/DELETE `/categories/:id` (exigem `X-Person-Id`) | 005 |
| GET | `/export/purchases.csv` · `/export/direct-taxes.csv` (mesmos filtros das listas) | 005 |

Compras (`apps/api/src/routes/purchases.ts` → `services/purchases.ts`):
- Filtro inválido → 400 `invalid_filter`; corpo inválido → 400 com `fields` (mensagens pt-BR do shared);
  compra inexistente ou excluída → 404; chave de acesso repetida → 409 `duplicate_access_key` com `existingId`.
- `DELETE` é lógico (preenche `deleted_at`) e devolve 204. A busca `q` usa `ILIKE` com escape de `%`/`_`.

Tributos diretos (`apps/api/src/routes/directTaxes.ts` → `services/directTaxes.ts`):
- Período (`from`/`to`) sobre a **data de pagamento**; filtro inválido → 400 `invalid_filter`; corpo inválido → 400
  com `fields`; inexistente ou excluído → 404. `DELETE` lógico, 204. O total vem da coluna gerada do banco.
Painel (`apps/api/src/routes/dashboard.ts` → `services/dashboard.ts`):
- `from` e `to` obrigatórios (`from ≤ to`), `person` opcional (uuid ou `joint`); inválido → 400 `invalid_filter`.
  Reaproveita `listPurchases`/`listDirectTaxes` e calcula com `computeDashboard` do shared; leitura não exige `X-Person-Id`.

Categorias (`apps/api/src/routes/catalog.ts` → `services/catalog.ts`):
- Nome inválido → 400 `fields.name`; repetido → 409 `duplicate_category` (pelo índice único, 23505); "Outros" → 409
  `fixed_category` com `message`; em uso → 409 `category_in_use` com `message` e `purchaseCount`; `DELETE` lógico, 204.

Exportação (`apps/api/src/routes/export.ts` → `services/export.ts`):
- Valida com os mesmos esquemas das listas (`purchaseListQuery`, `directTaxListQuery`), reaproveita
  `listPurchases`/`listDirectTaxes`, gera com `purchasesCsv`/`directTaxesCsv` do shared; `text/csv; charset=utf-8` e
  `Content-Disposition: attachment; filename="compras_<from>_a_<to>.csv"`. Leitura: não exige `X-Person-Id`.
- Nomes de quem pagou (inclusive pessoas inativas) por `listAllPeople` (`services/people.ts`), também usada no painel.

- Peças comuns às duas: `services/errors.ts` (`DomainError`, `NOT_FOUND`, `sendDomainError`, `isUniqueViolation`),
  `requireHousehold` em `services/household.ts` e `likePattern` em `services/search.ts` (escapa `%`, `_` e `\`).

## Telas (web, React Router — `apps/web/src/App.tsx`)
| Rota | Tela | Spec |
|---|---|---|
| `/` | Painel (tela inicial): atalhos, filtros na URL (`periodo`, `from`/`to` no personalizado, `person`), números, indicadores, gráfico mensal e divisões | 004 |
| `/compras` | Lista com filtros na URL (padrão: mês atual), três valores por compra, totais e "Exportar CSV" | 002, 005 |
| `/compras/nova` | Formulário de compra | 002 |
| `/compras/:id` | Edição e exclusão (com confirmação) | 002 |
| `/tributos` | Lista com filtros na URL (padrão: mês atual pela data de pagamento; pessoa, tipo, esfera, busca), totais (principal, multa + juros, total) e "Exportar CSV" | 003, 005 |
| `/tributos/novo` | Formulário de tributo direto: sugestões pelo tipo, total ao vivo, "Mais detalhes" | 003 |
| `/tributos/:id` | Edição e exclusão (com confirmação) | 003 |
| `/categorias` | Criar, renomear e apagar (só sem compras, com confirmação); "Outros" fixa. Aberta pelo link ao lado do filtro de categoria em Compras e pelo menu da pessoa | 005 |
| `*` | Volta para `/` | 002 |

Cabeçalho: navegação "Início · Compras · Tributos" e botão "Nova compra". No celular (< 640 px) os links ficam mais
juntos e o botão da pessoa e o "Nova compra" têm 128 px (144 px no desktop), sempre iguais entre si, para caber em 360 px (D-27).
O menu da pessoa traz, abaixo das outras pessoas, o link "Categorias" (o menu principal não ganha item — spec 005).

"Exportar CSV" é um `<a download>` comum para `/api/export/...csv` com os filtros da URL (`exportUrl` em `lib/api.ts`);
fica desabilitado com a lista vazia ou o filtro inválido.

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
- **e2e** do frontend com Playwright (`npm run test:e2e`), servindo o build com o preview do Vite, **sem API**:
  `apps/web/e2e/fixtures.ts` simula as rotas com `page.route` e uma API de compras e de tributos diretos em memória (`FakeApi`);
  o `/api/dashboard` simulado usa o mesmo `computeDashboard` do shared.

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
