# Roadmap

O roadmap é a **ordem** das specs. O detalhe de cada uma está em `specs/changes/NNN-*/spec.md` (em andamento) ou `specs/archive/NNN-*/spec.md` (concluídas).
Atualizado pelo `/spec-fechar` ao concluir cada spec.

## v0.1 — protótipo doméstico
| Ordem | Spec | Depende de | Status |
|---|---|---|---|
| 1 | [000 — Fundação](../specs/archive/000-fundacao/spec.md) | — | Concluída |
| 2 | [006 — Operação no Windows](../specs/archive/006-operacao-no-windows/spec.md) | 000 | Concluída |
| 3 | [001 — Pessoas da casa](../specs/archive/001-pessoas-da-casa/spec.md) | 000 | Concluída |
| 4 | [002 — Compras](../specs/archive/002-compras/spec.md) | 001 | Concluída |
| 5 | [003 — Tributos diretos](../specs/archive/003-tributos-diretos/spec.md) | 001 | Concluída |
| 6 | [004 — Painel](../specs/archive/004-painel/spec.md) | 002, 003 | Concluída |
| 7 | [005 — Categorias e exportação](../specs/changes/005-categorias-e-exportacao/spec.md) | 002, 003 | Em implementação |
| 8 | [007 — Nome do app na rede de casa](../specs/changes/007-nome-na-rede/spec.md) | 006 | Rascunho |

A spec 006 vem cedo de propósito: com acesso pela rede e backup prontos, os usuários testam desde as primeiras telas
e nenhum dado lançado se perde.

**v0.1 pronta quando:** as oito specs estiverem Concluídas e os usuários usarem o app por uma semana sem bloqueios.

## Backlog (sem spec ainda)
- Ambiente de dev: `npm run dev` não sobe o `postgres` e o `DATABASE_URL` do `.env` aponta para o host `postgres` (só existe no Docker) — anotado na spec 006 (concluída em 2026-11-01)
- Menu com ícones em vez de textos (Início, Compras, Tributos, Nova compra) — sugerido pelo usuário ao apertar a barra em 360 px na spec 003 (05/11/2026)
- Leitura de QR Code da NFC-e pela câmera (exige HTTPS na rede local)
- Importação de XML de NF-e/NFC-e (campo `vTotTrib`)
- Itens individuais de cada nota
- Leitura de fotos de recibos (OCR/IA, com custo)
- Login e senha (se o app sair do uso doméstico)
- Acesso fora de casa via VPN (WireGuard/Headscale)
- Campos de IBS/CBS/IS da Reforma Tributária
- Restituição de IR como abatimento
- Multi-família e preparação para SaaS
