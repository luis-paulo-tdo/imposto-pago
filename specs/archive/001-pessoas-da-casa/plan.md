# Plano — Spec 001 Pessoas da casa (sem login)

| Campo | Valor |
|---|---|
| Spec | ./spec.md (status: Aprovada) |
| Status do plano | Aprovado |

## Resumo da abordagem
Primeira spec com tabelas de domínio. Entrega:
1. **Banco:** `households`, `users` (as pessoas) e `categories`, por migração Drizzle.
2. **Seed** (`seed.ts`, compilado no `dist/`): cria a casa, as duas pessoas (nomes digitados na hora) e as 8
   categorias padrão. Pode ser executado de novo sem duplicar nada (CA-001-04).
3. **API:** `GET /api/people` e um plugin que lê o cabeçalho `X-Person-Id` e valida a pessoa, deixando-a pronta
   para as specs 002/003 gravarem `created_by_user_id` (R3).
4. **Web:** tela "Quem está usando?", pessoa atual no cabeçalho com troca em um toque, escolha guardada no
   `localStorage` (R1, R4).
5. **Convenção de "quem pagou"** (R5, R6) definida em `packages/shared` (tipo, rótulo "Casa (conjunto)", opções
   do campo) e no modelo de dados. As colunas em `purchases`/`direct_taxes` nascem nas specs 002/003, que já
   seguirão essa convenção.

Nada de tela de cadastro de pessoas, roteador ou biblioteca de componentes: ainda não há formulário (P8).

## Impacto no banco
Migração `0001_*` (gerada com `npm run db:generate -w @imposto-pago/api`):

| Tabela | Colunas | Restrições |
|---|---|---|
| `households` | `id uuid PK default gen_random_uuid()`, `name text not null`, `created_at`, `updated_at` | — |
| `users` | `id uuid PK`, `household_id uuid FK not null`, `name text not null`, `active boolean not null default true`, `created_at`, `updated_at` | índice único `(household_id, lower(name))` |
| `categories` | `id uuid PK`, `household_id uuid FK not null`, `name text not null`, `archived boolean not null default false`, `created_at`, `updated_at` | índice único `(household_id, lower(name))` |

- `created_at`/`updated_at` são `timestamptz not null default now()`.
- Sem `deleted_at` aqui: pessoas e categorias não são lançamentos; "desativar" = `active = false` / `archived = true`.
- **Uma única casa na v0.1.** A API e o seed usam "a casa existente"; se houver mais de uma, é erro de
  configuração (P8: `household_id` existe, mas sem lógica multi-família).
- A tabela técnica `schema_health` continua como está.

**Convenção para "quem pagou" (aplicada nas specs 002 e 003):**
`paid_by_user_id uuid null` + `paid_by_joint boolean not null default false`, com
`CHECK ((paid_by_joint and paid_by_user_id is null) or (not paid_by_joint and paid_by_user_id is not null))`.
Um booleano explícito evita que "nulo" signifique "conjunto" de forma implícita, e facilita
`WHERE paid_by_joint` no painel. `created_by_user_id` é sempre `not null` (quem registrou é sempre uma pessoa).

## Seed
- Arquivo `apps/api/src/db/seed.ts` (função `seed(db, names?)`, testável) + `seed-cli.ts` (entrada pelo terminal).
- Compilado no `dist/`, então roda **dentro do contêiner `app`** (o banco não é exposto fora do Docker):
  `docker compose exec app node dist/db/seed-cli.js`. Em dev: `npm run db:seed -w @imposto-pago/api` (tsx).
- Comportamento:
  1. Garante a casa "Casa" (cria se não houver nenhuma).
  2. Se a casa **ainda não tem pessoas**, pede os dois nomes (ou lê `--pessoa "X" --pessoa "Y"`): sem espaços nas
     pontas, não vazios, até 40 caracteres, diferentes entre si (sem diferenciar maiúsculas). Inválido → mensagem
     em pt-BR e pergunta de novo (com argumentos: erro e `exit 1`).
  3. Se **já tem pessoas**, não pergunta nada e informa quem já está cadastrado (não duplica nem renomeia).
  4. Insere as 8 categorias padrão com `ON CONFLICT DO NOTHING`.
  5. Tudo numa transação; imprime um resumo do que criou e do que já existia.
- Os nomes reais **só** existem no banco local (R2). Testes e documentos usam "Usuário A"/"Usuário B".
- O README ganha o passo "Cadastrar as pessoas da casa" logo após "Subir o app".

## API
| Método | Rota | Entrada | Saída | Erros |
|---|---|---|---|---|
| GET | `/api/people` | — | `200 [{ id, name }]` — pessoas ativas da casa, ordem alfabética (pt-BR) | `200 []` se o seed ainda não rodou |

Plugin `personContext` (Fastify, `apps/api/src/plugins/person.ts`):
- Decora a requisição com `request.person` (`{ id, name, householdId }` ou `null`).
- Hook reutilizável `requirePerson` para as rotas de escrita das specs 002/003:
  sem cabeçalho `X-Person-Id` → `400 { error: "person_required" }`; id inválido, inexistente ou inativo →
  `400 { error: "person_unknown" }`. Mensagens para a tela ficam no web.
- `GET /api/people` **não** exige pessoa (é a rota usada para escolher).
- Isso identifica, não protege (R1, D-04).

## Telas e componentes
- `apps/web/src/lib/api.ts`: `fetch` com o cabeçalho `X-Person-Id` quando há pessoa escolhida.
- `apps/web/src/lib/person.ts`: ler/gravar a pessoa no `localStorage` (chave `imposto-pago.person-id`), com
  `try/catch` (navegador privado). Hook `useCurrentPerson()` que cruza o id guardado com `GET /api/people`:
  se o id não existe mais na lista, limpa e volta para a escolha (CA-001-05).
- **Tela "Quem está usando?"** (`pages/ChoosePerson.tsx`): título, um botão grande por pessoa e nada mais
  (CA-001-01, CA-001-07). Lista vazia → "Nenhuma pessoa cadastrada. Rode o cadastro inicial (veja o README)."
- **Cabeçalho** (`components/Header.tsx`): "Imposto Pago" + botão com o nome da pessoa atual. Ao tocar, abre uma
  lista com as outras pessoas; escolher troca na hora (CA-001-03). Funciona em 360 px.
- **Campo "quem pagou"** (`components/PayerSelect.tsx`): `<select>` nativo (bom no celular) com as opções de
  `payerOptions()` do shared; já vem com a pessoa atual (H3, CA-001-06). Fica pronto para o formulário da 002.
- `App.tsx`: sem pessoa → tela de escolha; com pessoa → cabeçalho + a página inicial atual (status do servidor),
  que as próximas specs substituem.
- Estado de servidor com **TanStack Query** (já previsto na arquitetura). Sem roteador: duas telas condicionais.
  shadcn/ui fica para a spec 002, quando surgirem formulários.

## Código compartilhado (`packages/shared`)
- `personSchema` (Zod: `{ id: uuid, name: string }`) e o tipo `Person` — contrato do `GET /api/people`.
- `JOINT_PAYER = "joint"` e `JOINT_PAYER_LABEL = "Casa (conjunto)"`.
- `payerSchema` = `"joint"` ou um uuid de pessoa (contrato de "quem pagou" nas specs 002/003).
- `payerOptions(people, currentPersonId)` → `{ options: [{ value, label }], defaultValue }`: pessoas em ordem
  alfabética, "Casa (conjunto)" por último, padrão = pessoa atual (R5, CA-001-06).
- `validatePersonName(name)` → nome normalizado ou erro em pt-BR (usado pelo seed).
- `DEFAULT_CATEGORIES` (as 8 categorias do modelo de dados).
- O `shared` passa a depender de `zod` (já usado na API; mesma versão `4.6.7`).

## Dependências novas
| Pacote | Versão | Licença | Motivo |
|---|---|---|---|
| @tanstack/react-query | 5.104.5 | MIT | Estado de servidor no web (`GET /api/people`); já previsto em `docs/arquitetura.md`. Versão estável de 19/10/2026 (a 5.105.1 saiu hoje; evitamos versão com menos de 2 semanas) |
| zod (no `packages/shared`) | 4.6.7 | MIT | Esquemas compartilhados; já é dependência da API, só passa a ser usado também no shared |

## Estratégia de testes
| Critério | Tipo de teste | Onde |
|---|---|---|
| CA-001-01 (sem pessoa → só a tela de escolha) | e2e Playwright com `page.route("/api/people")` simulando a API | `apps/web/e2e/people.spec.ts` |
| CA-001-02 (escolha persiste ao reabrir) | e2e: escolhe "Usuário A", abre nova página no mesmo contexto → continua "Usuário A" | idem |
| CA-001-03 (troca pelo cabeçalho) | e2e: toca no nome, escolhe "Usuário B" → cabeçalho mostra "Usuário B" | idem |
| CA-001-04 (seed cria tudo; repetir não duplica) | Integração (Testcontainers): `seed(db, ["Usuário A","Usuário B"])` cria 1 casa, 2 pessoas, 8 categorias; rodar de novo mantém as contagens; nomes inválidos/repetidos são recusados | `apps/api/test/seed.test.ts` |
| CA-001-05 (pessoa que sumiu → volta à escolha) | e2e: `localStorage` com id que a API simulada não devolve → tela de escolha | `apps/web/e2e/people.spec.ts` |
| CA-001-06 ("quem pagou" já vem com a pessoa atual + outras opções) | Unitário de `payerOptions` (ordem, rótulo "Casa (conjunto)", padrão); o formulário completo é conferido no e2e da spec 002 | `packages/shared/test/payer.test.ts` |
| CA-001-07 (escolha nunca mostra "Casa (conjunto)") | e2e na tela de escolha | `apps/web/e2e/people.spec.ts` |

Testes de apoio (sem CA próprio):
- `GET /api/people`: só ativas, ordem alfabética, `[]` sem seed — `apps/api/test/people.test.ts`.
- `requirePerson`: sem cabeçalho, id inexistente e inativo → 400; válido → `request.person` preenchido
  (rota registrada só no teste) — mesmo arquivo.
- `validatePersonName` e `payerSchema` — unitários no shared.
- Os testes de API limpam as próprias tabelas (`TRUNCATE ... CASCADE`) porque compartilham o banco.
- Manual no fechamento: tela de escolha e troca no celular (360 px) pela rede; seed real no contêiner com os nomes.

## Riscos e alternativas descartadas
- **R1 — e2e sem API real:** o Playwright sobe só o `vite preview`; a API é simulada com `page.route`. O contrato
  fica protegido pelo `personSchema` do shared (o mesmo usado na API e no teste de integração).
- **R2 — Seed interativo no Docker:** precisa de `docker compose exec` com terminal (padrão do `exec`). Para uso não
  interativo há `--pessoa`. Documentado no README.
- **R3 — Rodar o seed com nomes diferentes depois:** não renomeia nem acrescenta (a casa já tem pessoas); renomear
  fica fora de escopo (sem tela de cadastro). Se necessário, ajuste manual no banco.
- **R4 — `localStorage` indisponível** (aba privada): a escolha vale só enquanto a página estiver aberta; sem erro.
- **Descartado — "Casa (conjunto)" como uma linha na tabela `users`:** apareceria na tela de escolha e em
  "quem registrou", exigindo exceções em todo lugar (CA-001-07).
- **Descartado — `paid_by_user_id` nulo significando "conjunto":** nulo já significa "não informado" no projeto (P5);
  um booleano explícito evita a ambiguidade.
- **Descartado — roteador (React Router/TanStack Router) e shadcn/ui agora:** só há duas telas condicionais;
  entram quando a spec 002 trouxer páginas e formulários.
- **Descartado — cookie em vez de `localStorage`:** a arquitetura já define `localStorage` + `X-Person-Id`; cookie
  não traz ganho sem login.

## Atualizações de contexto ao fechar
- [x] docs/modelo-de-dados.md (`households`, `users`, `categories` com timestamps e índices `lower(name)`;
      convenção `paid_by_user_id` + `paid_by_joint` em `purchases`/`direct_taxes`)
- [x] docs/arquitetura.md (`GET /api/people`, plugin `X-Person-Id`/`requirePerson`, comando do seed)
- [x] docs/decisoes.md (`@tanstack/react-query` 5.104.5; `zod` no shared; decisão sobre "Casa (conjunto)" como
      booleano explícito; uma casa só na v0.1)
- [x] CLAUDE.md (Comandos: seed em produção e em dev)
- [x] README.md (passo "Cadastrar as pessoas da casa")
- [x] docs/roadmap.md (001 → Concluída)
