# Registro de decisões

## Decididas
| # | Decisão | Motivo | Data |
|---|---|---|---|
| D-01 | Somente dependências com licença permissiva (constituição P1) | Liberdade para virar SaaS sem custo de licença nem obrigação de abrir o código | 2026-10-30 |
| D-02 | Roda só na rede local, via Docker, sem publicação | Uso doméstico; menor superfície de ataque | 2026-10-30 |
| D-03 | Entrada 100% manual; o usuário consulta os impostos por conta própria | Foco no funcionamento básico; QR Code fica para depois | 2026-10-30 |
| D-04 | **Sem login e sem senha.** Cada aparelho escolhe "quem está usando" | Uso por duas pessoas em casa. Risco aceito: qualquer aparelho no Wi-Fi de casa (inclusive de visitas) consegue abrir o app. Reavaliar se houver rede de visitantes compartilhada ou antes de qualquer acesso externo | 2026-10-30 |
| D-05 | Dinheiro em centavos inteiros; regime de caixa nos relatórios | Precisão e coerência com o que saiu do bolso | 2026-10-30 |
| D-06 | DAS tratado como tributo federal único na v0.1 | Simplicidade | 2026-10-30 (proposta, confirmar na spec 003) |
| D-07 | `household_id` em todas as tabelas desde o início | Evita migração grande se virar multi-família/SaaS | 2026-10-30 |
| D-08 | Fastify em vez de NestJS no protótipo | Mais simples; regras isoladas em `services/` | 2026-10-30 |
| D-09 | HTTP sem TLS na v0.1 | Rede doméstica e sem câmera; HTTPS entra com o QR Code | 2026-10-30 |
| D-10 | **Servidor = computador Windows de uso diário do Luis**, com Docker Desktop (WSL 2) | Máquina já disponível. Consequência: o app só fica acessível com o PC ligado e fora de suspensão | 2026-10-30 |
| D-11 | **Spec-Driven Development** com specs versionadas em `specs/` e comandos `/spec-*` | Nortear o desenvolvimento e manter o contexto do Claude Code sempre atualizado | 2026-10-30 |
| D-12 | Scripts de operação em PowerShell | Nativo no Windows, sem instalar nada a mais | 2026-10-30 |
| D-13 | Cada spec tem um `spec-negocio.md` (o problema e o valor, para leigo), além do `spec.md` técnico | Explicar o porquê de cada funcionalidade em linguagem acessível; a `spec.md` segue como fonte da verdade do comportamento | 2026-10-30 |
| D-14 | Monorepo com **npm workspaces** (não pnpm) | Já vem com o Node.js, sem ferramenta extra no Windows; suficiente para o tamanho do projeto. Resolve A-01 e a Q1 da spec 000 | 2026-10-30 |

## Em aberto
As perguntas de regra de negócio ficam nas specs ("Perguntas em aberto"). Aqui só as transversais:
| # | Pergunta | Proposta |
|---|---|---|
| A-01 | ~~npm workspaces ou pnpm? (spec 000)~~ Resolvida: npm workspaces (D-14) | npm workspaces |

## Versões fixadas (preencher na spec 000)
| Componente | Versão | Licença | Data da verificação |
|---|---|---|---|
| Node.js (LTS) | | MIT | |
| PostgreSQL (imagem Docker) | | PostgreSQL | |
| Fastify | | MIT | |
| Drizzle ORM / Kit | | Apache-2.0 | |
| React | | MIT | |
| Vite | | MIT | |
| Tailwind CSS | | MIT | |
| Apache ECharts | | Apache-2.0 | |
| Vitest / Playwright | | MIT / Apache-2.0 | |

## Dependências adicionadas
| Pacote | Licença | Spec | Para quê |
|---|---|---|---|
