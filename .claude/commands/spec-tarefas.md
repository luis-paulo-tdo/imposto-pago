---
description: Quebra o plano aprovado em tarefas pequenas e testáveis
argument-hint: <número da spec, ex. 002>
---
Spec alvo: `specs/changes/$ARGUMENTS-*/`

1. Exija `plan.md` aprovado; se não houver, pare e avise.
2. Crie `tasks.md` a partir de `specs/_templates/tasks.md`:
   - tarefas de até ~1 hora, em ordem de execução, cada uma terminando com testes passando;
   - cada tarefa cita os critérios `CA-*` que cobre;
   - todo critério de aceite deve aparecer em pelo menos uma tarefa (aponte se algum ficar descoberto);
   - inclua a tabela de verificação final com todos os critérios.

Não escreva código. Mostre a lista e espere minha aprovação.
