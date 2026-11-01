---
description: Gera o plan.md (como) de uma spec aprovada
argument-hint: <número da spec, ex. 002>
---
Spec alvo: `specs/changes/$ARGUMENTS-*/`

1. Leia a `spec.md`. Se o status não for **Aprovada** ou houver perguntas em aberto sem resposta, pare e me diga o que falta.
2. Leia `specs/constitution.md`, `docs/arquitetura.md`, `docs/modelo-de-dados.md`, `docs/decisoes.md` e o código atual relevante.
3. Crie `plan.md` a partir de `specs/_templates/plan.md`: migrações, rotas, telas, código compartilhado,
   dependências novas (com versão estável e licença verificada), estratégia de testes mapeando cada `CA-*`, riscos.
4. Se precisar de dependência nova, confirme que a licença está permitida pela constituição (P1).

Não escreva código. Mostre um resumo do plano e espere minha aprovação.
Depois que eu aprovar, marque o plano como Aprovado e a spec como **Planejada**.
