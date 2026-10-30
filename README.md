# Imposto Pago

Registro doméstico de compras e tributos para saber quanto do que pagamos virou imposto.
Roda no computador Windows de casa e é acessado pela rede local.

> Status: **planejamento concluído, código ainda não iniciado.**
> Comece por `PRIMEIROS-PASSOS.md`.

## Como o projeto é organizado
- `specs/` — **Spec-Driven Development**: cada funcionalidade tem spec (o quê), plano (como) e tarefas.
- `docs/` — contexto global, mantido atualizado ao fechar cada spec.
- `CLAUDE.md` — instruções que o Claude Code lê automaticamente.
- `.claude/commands/` — comandos `/spec-*` do fluxo.

## Uso (será completado na spec 006)
1. Copiar `.env.example` para `.env` e ajustar.
2. `docker compose up -d`
3. No PC: `http://localhost:8080`. Em outros aparelhos da casa: `http://IP-DO-PC:8080`.
