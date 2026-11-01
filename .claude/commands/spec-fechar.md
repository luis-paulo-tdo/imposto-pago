---
description: Verifica os critérios de aceite e atualiza o contexto do projeto
argument-hint: <número da spec, ex. 002>
---
Spec alvo: `specs/changes/$ARGUMENTS-*/`

1. Rode `npm test`. Preencha a tabela de verificação de `tasks.md`, critério por critério,
   dizendo como cada um foi verificado (teste automatizado, teste manual no PC, no celular).
   Critério não atendido = a spec não fecha; me diga o que falta.
2. Preencha "Notas de implementação" da `spec.md`: o que mudou em relação ao plano, onde está o código,
   limitações conhecidas. Adicione uma linha no "Histórico".
3. Atualize o contexto vivo, conforme a seção final do `plan.md`:
   `docs/modelo-de-dados.md`, `docs/arquitetura.md`, `docs/decisoes.md` (dependências e versões),
   seção "Comandos" do `CLAUDE.md`.
4. Mude o status para **Concluída** na spec, no índice de `specs/README.md` e em `docs/roadmap.md`.
   Mova a pasta da spec para `specs/archive/` com `git mv` e corrija os links no índice e no roadmap.
5. Faça o commit de fechamento e mostre um resumo do que foi entregue e qual é a próxima spec.
