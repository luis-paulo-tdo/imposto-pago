# Como usamos specs neste projeto

Cada funcionalidade vive numa pasta `NNN-nome/` com até quatro arquivos, dentro de uma de duas pastas:

- **`specs/changes/`** — specs ainda não concluídas (Rascunho, Aprovada, Planejada ou Em implementação).
- **`specs/archive/`** — specs **Concluídas**. O `/spec-fechar` move a pasta de `changes/` para `archive/` (`git mv`).

A numeração `NNN` é única entre as duas pastas e não muda ao arquivar.


| Arquivo | Responde | Quem escreve | Quem aprova |
|---|---|---|---|
| `spec-negocio.md` | **Para leigo** — o problema de negócio e o valor, sem termos técnicos | Claude + usuário | Usuário |
| `spec.md` | **O quê e por quê** — histórias, regras, critérios de aceite | Usuário + Claude | Usuário |
| `plan.md` | **Como** — arquivos, migrações, rotas, telas, testes, riscos | Claude | Usuário |
| `tasks.md` | **Em que ordem** — checklist de tarefas pequenas e testáveis | Claude | Usuário |

O `spec-negocio.md` é material de apoio em linguagem acessível; a `spec.md` continua sendo a **fonte da verdade** do comportamento. Se os dois divergirem, vale a `spec.md`.

Princípios globais ficam em `constitution.md` e valem para todas as specs.

## Ciclo de vida (campo "Status" no topo da spec)
```
Rascunho ──► Aprovada ──► Planejada ──► Em implementação ──► Concluída
    ▲                                         │
    └──────── mudança de comportamento ◄──────┘   (volta para Rascunho só na parte alterada)
```

## Passo a passo
1. **`/spec-nova <descrição>`** — cria `spec-negocio.md` (o porquê, para leigo) e `spec.md` a partir dos templates. Perguntas em aberto ficam listadas.
2. O usuário revisa, responde as perguntas e muda o status para **Aprovada**.
3. **`/spec-planejar NNN`** — gera `plan.md`. O usuário aprova → **Planejada**.
4. **`/spec-tarefas NNN`** — gera `tasks.md`; cada tarefa cita os critérios de aceite que cobre.
5. **`/spec-implementar NNN`** — executa as tarefas em ordem, marcando `[x]`, com testes. Status **Em implementação**.
6. **`/spec-fechar NNN`** — confere todos os critérios, preenche "Notas de implementação",
   atualiza `docs/` e o roadmap. Status **Concluída**; a pasta vai para `specs/archive/`.

## Regras de escrita
- Critérios de aceite no formato **Dado / Quando / Então**, numerados `CA-NNN-XX`.
- Valores de exemplo concretos (R$, datas) sempre que houver cálculo.
- "Fora de escopo" explícito: evita que a implementação cresça sozinha.
- Spec descreve comportamento, não implementação. Nomes de tabelas e rotas vão no `plan.md`.
- Specs concluídas não são apagadas; uma mudança futura gera nova spec ou uma seção "Histórico".

## Índice
| Spec | Status |
|---|---|
| [000 — Fundação](archive/000-fundacao/spec.md) | Concluída |
| [001 — Pessoas da casa](archive/001-pessoas-da-casa/spec.md) | Concluída |
| [002 — Compras](archive/002-compras/spec.md) | Concluída |
| [003 — Tributos diretos](archive/003-tributos-diretos/spec.md) | Concluída |
| [004 — Painel](archive/004-painel/spec.md) | Concluída |
| [005 — Categorias e exportação](changes/005-categorias-e-exportacao/spec.md) | Em implementação |
| [006 — Operação no Windows](archive/006-operacao-no-windows/spec.md) | Concluída |
| [007 — Nome do app na rede de casa](changes/007-nome-na-rede/spec.md) | Rascunho |
