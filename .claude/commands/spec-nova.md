---
description: Cria uma nova spec (o quê e por quê) a partir do template
argument-hint: <descrição da funcionalidade>
---
Funcionalidade pedida: $ARGUMENTS

1. Leia `specs/constitution.md`, `specs/README.md`, `docs/escopo.md` e as specs existentes.
2. Verifique se já existe uma spec que cobre isso. Se existir, proponha atualizá-la em vez de criar outra.
3. Escolha o próximo número livre (`NNN`) e um nome curto em kebab-case.
4. Crie `specs/NNN-nome/spec.md` a partir de `specs/_templates/spec.md`:
   - histórias de usuário, regras de negócio, critérios de aceite `CA-NNN-XX` (Dado/Quando/Então,
     com valores concretos quando houver cálculo), fora de escopo;
   - tudo o que não estiver claro vira item em "Perguntas em aberto". Não invente regra de negócio.
5. Status: **Rascunho**. Adicione a spec ao índice em `specs/README.md` e ao `docs/roadmap.md`.
6. Confira contra a constituição; aponte qualquer conflito.

Não escreva código. Ao final, liste as perguntas em aberto para eu responder.
