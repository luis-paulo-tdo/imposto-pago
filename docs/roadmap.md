# Roadmap

O roadmap Ã© a **ordem** das specs. O detalhe de cada uma estÃ¡ em `specs/changes/NNN-*/spec.md` (em andamento) ou `specs/archive/NNN-*/spec.md` (concluÃ­das).
Atualizado pelo `/spec-fechar` ao concluir cada spec.

## v0.1 â€” protÃ³tipo domÃ©stico
| Ordem | Spec | Depende de | Status |
|---|---|---|---|
| 1 | [000 â€” FundaÃ§Ã£o](../specs/archive/000-fundacao/spec.md) | â€” | ConcluÃ­da |
| 2 | [006 â€” OperaÃ§Ã£o no Windows](../specs/archive/006-operacao-no-windows/spec.md) | 000 | ConcluÃ­da |
| 3 | [001 â€” Pessoas da casa](../specs/archive/001-pessoas-da-casa/spec.md) | 000 | ConcluÃ­da |
| 4 | [002 â€” Compras](../specs/archive/002-compras/spec.md) | 001 | ConcluÃ­da |
| 5 | [003 â€” Tributos diretos](../specs/changes/003-tributos-diretos/spec.md) | 001 | Em implementaÃ§Ã£o |
| 6 | [004 â€” Painel](../specs/changes/004-painel/spec.md) | 002, 003 | Rascunho |
| 7 | [005 â€” Categorias e exportaÃ§Ã£o](../specs/changes/005-categorias-e-exportacao/spec.md) | 002, 003 | Rascunho |

A spec 006 vem cedo de propÃ³sito: com acesso pela rede e backup prontos, os usuÃ¡rios testam desde as primeiras telas
e nenhum dado lanÃ§ado se perde.

**v0.1 pronta quando:** as sete specs estiverem ConcluÃ­das e os usuÃ¡rios usarem o app por uma semana sem bloqueios.

## Backlog (sem spec ainda)
- Ambiente de dev: `npm run dev` nÃ£o sobe o `postgres` e o `DATABASE_URL` do `.env` aponta para o host `postgres` (sÃ³ existe no Docker) â€” anotado na spec 006 (concluÃ­da em 2026-11-01)
- Leitura de QR Code da NFC-e pela cÃ¢mera (exige HTTPS na rede local)
- ImportaÃ§Ã£o de XML de NF-e/NFC-e (campo `vTotTrib`)
- Itens individuais de cada nota
- Leitura de fotos de recibos (OCR/IA, com custo)
- Login e senha (se o app sair do uso domÃ©stico)
- Acesso fora de casa via VPN (WireGuard/Headscale)
- Campos de IBS/CBS/IS da Reforma TributÃ¡ria
- RestituiÃ§Ã£o de IR como abatimento
- Multi-famÃ­lia e preparaÃ§Ã£o para SaaS
