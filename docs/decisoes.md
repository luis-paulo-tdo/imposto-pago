# Registro de decisões

## Decididas
| # | Decisão | Motivo | Data |
|---|---|---|---|
| D-01 | Somente dependências com licença permissiva (constituição P1) | Liberdade para virar SaaS sem custo de licença nem obrigação de abrir o código | 2026-10-30 |
| D-02 | Roda só na rede local, via Docker, sem publicação | Uso doméstico; menor superfície de ataque | 2026-10-30 |
| D-03 | Entrada 100% manual; o usuário consulta os impostos por conta própria | Foco no funcionamento básico; QR Code fica para depois | 2026-10-30 |
| D-04 | **Sem login e sem senha.** Cada aparelho escolhe "quem está usando" | Uso por duas pessoas em casa. Risco aceito: qualquer aparelho no Wi-Fi de casa (inclusive de visitas) consegue abrir o app. Reavaliar se houver rede de visitantes compartilhada ou antes de qualquer acesso externo | 2026-10-30 |
| D-05 | Dinheiro em centavos inteiros; regime de caixa nos relatórios | Precisão e coerência com o que saiu do bolso | 2026-10-30 |
| D-06 | DAS tratado como tributo federal único na v0.1 | Simplicidade; confirmado na spec 003 (R7) | 2026-10-30 (confirmada em 2026-11-05) |
| D-07 | `household_id` em todas as tabelas desde o início | Evita migração grande se virar multi-família/SaaS | 2026-10-30 |
| D-08 | Fastify em vez de NestJS no protótipo | Mais simples; regras isoladas em `services/` | 2026-10-30 |
| D-09 | HTTP sem TLS na v0.1 | Rede doméstica e sem câmera; HTTPS entra com o QR Code | 2026-10-30 |
| D-10 | **Servidor = computador Windows de uso diário do usuário**, com Docker Desktop (WSL 2) | Máquina já disponível. Consequência: o app só fica acessível com o PC ligado e fora de suspensão | 2026-10-30 |
| D-11 | **Spec-Driven Development** com specs versionadas em `specs/` e comandos `/spec-*` | Nortear o desenvolvimento e manter o contexto do Claude Code sempre atualizado | 2026-10-30 |
| D-12 | Scripts de operação em PowerShell | Nativo no Windows, sem instalar nada a mais | 2026-10-30 |
| D-13 | Cada spec tem um `spec-negocio.md` (o problema e o valor, para leigo), além do `spec.md` técnico | Explicar o porquê de cada funcionalidade em linguagem acessível; a `spec.md` segue como fonte da verdade do comportamento | 2026-10-30 |
| D-14 | Monorepo com **npm workspaces** (não pnpm) | Já vem com o Node.js, sem ferramenta extra no Windows; suficiente para o tamanho do projeto. Resolve A-01 e a Q1 da spec 000 | 2026-10-30 |
| D-15 | Backup com `pg_dump` **formato custom** (`-Fc`), gerado dentro do contêiner e copiado com `docker compose cp` | Já compactado e aceito pelo `pg_restore`; mesma versão do servidor; evita o pipe binário do PowerShell 5.1, que corrompe o arquivo (spec 006) | 2026-10-31 |
| D-16 | Backup diário às **18:00** pelo Agendador, "só quando conectado", com **StartWhenAvailable** | Horário em que o PC costuma estar ligado; se perder o horário (desligado/suspenso), roda quando o PC volta. Docker Desktop só roda com sessão aberta (spec 006) | 2026-10-31 |
| D-17 | Destino padrão do backup: **pasta do OneDrive** (`BACKUP_DIR`, configurável) | Cópia fora do PC sem ferramenta extra. Os dados passam a ter cópia na nuvem da conta Microsoft — escolha do usuário; o app em si continua sem chamada externa (spec 006, Q1) | 2026-10-31 |
| D-18 | `restore.ps1` faz **backup automático do estado atual** antes de restaurar e restaura em transação única | Uma restauração errada também tem volta; falha no meio não deixa o banco pela metade (spec 006) | 2026-10-31 |
| D-19 | Docker Desktop com "Start Docker Desktop when you sign in" ligado | Sem isso o app não volta sozinho após reiniciar (medido: ~4 min 50 s abrindo à mão vs. ~1 min automático) (spec 006, CA-006-03) | 2026-11-01 |
| D-20 | Specs separadas em `specs/changes/` (não concluídas) e `specs/archive/` (concluídas); o `/spec-fechar` move a pasta com `git mv` | Ver de relance o que está em andamento; o número `NNN` não muda ao arquivar | 2026-11-01 |
| D-21 | "Quem pagou" = pessoa **ou** "Casa (conjunto)": `paid_by_user_id` nulo + `paid_by_joint` booleano com CHECK; nas visões por pessoa o conjunto é linha própria, sem dividir valores | Existe gasto pela conta compartilhada (spec 001, Q1). Nulo já significa "não informado" (P5); "Casa" como pessoa apareceria na tela de escolha | 2026-11-01 |
| D-22 | **Uma única casa** na v0.1: API e seed usam a casa existente; mais de uma é erro | `household_id` existe para o futuro (D-07), mas sem lógica multi-família agora (P8) | 2026-11-01 |
| D-23 | Web **sem** React Hook Form, shadcn/ui e date-fns por enquanto; roteamento com **react-router** 8.5.0 | Formulário e telas da spec 002 cabem em estado próprio + Zod do shared e componentes Tailwind; menos dependências (P8). Entram por spec, se uma tela justificar | 2026-11-02 |
| D-24 | CNPJ e chave de acesso **alfanuméricos** e **opcionais** na compra | CNPJ alfanumérico vale a partir de jul/2026 (IN RFB 2.229/2024; chave na NT Conjunta 2025.001). Muitos recibos não têm CNPJ nem chave (spec 002, R5/R6) | 2026-11-02 |
| D-25 | O valor digitado na compra é o **total pago**; a lista mostra **sem imposto** (total − tributos), **imposto com %** (sobre o total pago) e **total** | É o número impresso na nota; o percentual da Lei 12.741 também é sobre o total (spec 002, R10) | 2026-11-02 |
| D-26 | Tributo direto: **total como coluna gerada** no banco (principal + multa + juros); esfera e forma são só **sugestões** do tipo no formulário, a API aceita qualquer valor válido | R3 ("calculado, nunca digitado") garantido pelo próprio banco; R2/R5 e P4 (o app não decide pelo usuário). Multa e juros vazios viram 0; soma acima do `integer` é recusada no shared (spec 003) | 2026-11-05 |
| D-27 | No celular, cabeçalho compacto: links com menos espaçamento e botões da pessoa e "Nova compra" com 128 px (144 px no desktop), iguais entre si | Com "Tributos" no menu a barra passava 31 px em 360 px; escolha do usuário. Menu com ícones ficou no backlog (spec 003) | 2026-11-05 |
| D-28 | Gráfico do painel em **SVG próprio**, sem Apache ECharts (previsto antes na arquitetura) | Um único gráfico de barras; ECharts pesaria centenas de KB no celular, desenha em `<canvas>` (o e2e não lê os valores) e traria duas dependências (P8). Reavaliar numa spec se houver vários gráficos ou interações ricas (spec 004) | 2026-11-14 |
| D-29 | Exportação **CSV gerada por código próprio** no shared (`csv.ts`), no formato do Excel em pt-BR (BOM, `;`, vírgula decimal), servida pela API e baixada por link comum | Formato fixo e pequeno: biblioteca não compensa (P8); a API é a fonte única e o arquivo sai igual em qualquer aparelho (spec 005) | 2026-11-30 |
| D-30 | Categoria **sem arquivar**: apagar (lógico, `deleted_at`) só a sem compras não excluídas; "Outros" fixa, reconhecida pelo nome; índice único de nome parcial (`where deleted_at is null`) | Escolha do usuário (spec 005, Q3–Q8); P7 exige exclusão lógica; com o nome fixo e único, coluna de "protegida" seria redundante | 2026-11-30 |

## Em aberto
As perguntas de regra de negócio ficam nas specs ("Perguntas em aberto"). Aqui só as transversais:
| # | Pergunta | Proposta |
|---|---|---|
| A-01 | ~~npm workspaces ou pnpm? (spec 000)~~ Resolvida: npm workspaces (D-14) | npm workspaces |

## Versões fixadas (spec 000 — verificadas em 2026-10-30)
Node.js LTS ativa é a 24 (Krypton). Imagens Docker: `node:24-alpine`, `postgres:18-alpine`.

| Componente | Versão | Licença |
|---|---|---|
| Node.js (runtime/imagem) | 24 (`node:24-alpine`; local 24.19.0) | MIT |
| PostgreSQL (imagem Docker) | 18 (`postgres:18-alpine`) | PostgreSQL |
| TypeScript | 5.9.3 | Apache-2.0 |
| Fastify | 5.12.7 | MIT |
| @fastify/static | 10.1.8 | MIT |
| Drizzle ORM | 0.45.4 | Apache-2.0 |
| Drizzle Kit | 0.31.11 | Apache-2.0 |
| pg (node-postgres) | 8.23.1 | MIT |
| Zod | 4.6.7 | MIT |
| React / React DOM | 19.3.1 | MIT |
| Vite | 8.3.5 | MIT |
| @vitejs/plugin-react | 5.2.0 | MIT |
| Tailwind CSS / @tailwindcss/vite | 4.3.3 | MIT |
| tsx | 4.23.15 | MIT |
| Vitest | 5.0.5 | MIT |
| @playwright/test | 1.56.x | Apache-2.0 |
| @testcontainers/postgresql | 12.2.1 | MIT |
| concurrently | 9.x | MIT |
| @tanstack/react-query | 5.104.5 (exata; spec 001, verificada em 2026-11-01) | MIT |
| react-router | 8.5.0 (exata; spec 002, verificada em 2026-11-02) | MIT |

Notas de segurança (npm audit em 2026-10-30):
- Fixados `@fastify/static` 10.1.8 (compatível com Fastify 5) e `drizzle-orm` 0.45.4 para eliminar vulnerabilidades **altas**.
- `@testcontainers/postgresql` 12.2.1 elimina a moderada do `uuid` (via dockerode).
- **Risco residual aceito:** `esbuild@0.18.20` (moderado, GHSA-67mh-4wv8-2f99) entra via `@esbuild-kit`, dependência **interna do drizzle-kit** (última versão, 0.31.11). É ferramenta só de desenvolvimento e o advisory afeta apenas o *dev server* do esbuild, que o drizzle-kit não usa. Reavaliar quando o drizzle-kit atualizar essa cadeia.

## Dependências adicionadas
| Pacote | Licença | Spec | Para quê |
|---|---|---|---|
| fastify, @fastify/static | MIT | 000 | API HTTP e servir o frontend compilado |
| drizzle-orm, drizzle-kit | Apache-2.0 | 000 | ORM e migrações |
| pg, @types/pg | MIT | 000 | Driver PostgreSQL (escolhido no lugar do `postgres`/porsager, que é Unlicense, fora da P1) |
| zod | MIT | 000 | Validação de variáveis de ambiente e contratos |
| react, react-dom | MIT | 000 | Frontend |
| vite, @vitejs/plugin-react | MIT | 000 | Build e dev server do web |
| tailwindcss, @tailwindcss/vite | MIT | 000 | Estilo |
| typescript, tsx | Apache-2.0 / MIT | 000 | Linguagem e execução de TS em dev/migração |
| vitest | MIT | 000 | Testes unitários e de integração |
| @playwright/test | Apache-2.0 | 000 | Teste e2e |
| @testcontainers/postgresql | MIT | 000 | Postgres descartável nos testes de integração |
| concurrently | MIT | 000 | Rodar api e web juntas em `npm run dev` |
| zod (em `packages/shared`) | MIT | 001 | Esquemas compartilhados entre API e web (contrato de pessoas e de "quem pagou"); mesma versão 4.6.7 da API |
| @tanstack/react-query (+ @tanstack/query-core) | MIT | 001 | Estado de servidor no web (`GET /api/people`), já previsto em `docs/arquitetura.md`. Fixada a 5.104.5 (19/10/2026) em vez da 5.105.1, publicada no mesmo dia da escolha |
| react-router (+ cookie-es 3.1.1, @remix-run/route-pattern 0.22.1) | MIT | 002 | Rotas do web (lista, nova, edição, link para a compra duplicada); já previsto em `docs/arquitetura.md`. Fixada a 8.5.0 (19/10/2026) em vez da 8.5.1, com menos de 2 semanas |

Spec 005: nenhuma dependência nova (CSV próprio — D-29).

Spec 004: nenhuma dependência nova (gráfico em SVG próprio — D-28).

Spec 003: nenhuma dependência nova (coluna gerada já suportada pelo Drizzle 0.45.4 com `generatedAlwaysAs`).

Spec 006: nenhuma dependência nova (`pg_dump`/`pg_restore` vêm na imagem `postgres:18-alpine`; `NetSecurity` e `ScheduledTasks` são módulos nativos do Windows).
