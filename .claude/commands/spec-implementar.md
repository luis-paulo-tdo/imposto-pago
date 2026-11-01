---
description: Implementa as tarefas de uma spec, uma a uma
argument-hint: <número da spec> [tarefa inicial, ex. T3]
---
Spec alvo: $ARGUMENTS

1. Leia `spec.md`, `plan.md` e `tasks.md` da spec (em `specs/changes/NNN-*/`), e `specs/constitution.md`.
2. Confirme que nenhuma outra spec está "Em implementação". Mude o status desta para **Em implementação**.
3. Para cada tarefa pendente, em ordem:
   - implemente apenas o que a tarefa pede;
   - escreva/atualize os testes; nomes de teste citam o `CA-*` coberto;
   - rode `npm test`; só marque `[x]` com os testes passando;
   - faça um commit pequeno com mensagem em português descrevendo a tarefa.
4. Se surgir algo não previsto na spec (regra nova, caso de borda, mudança de comportamento):
   **pare**, descreva o problema e proponha a alteração na spec antes de continuar.
5. Se for descobrir trabalho fora do escopo, anote no backlog de `docs/roadmap.md` e siga.

Ao terminar todas as tarefas, sugira `/spec-fechar`.
