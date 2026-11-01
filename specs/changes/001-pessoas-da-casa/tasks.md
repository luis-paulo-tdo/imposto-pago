# Tarefas — Spec 001 Pessoas da casa (sem login)

Regras: tarefas pequenas (até ~1 hora), em ordem de execução, cada uma termina com testes passando.
Marque `[x]` ao concluir. Cite os critérios cobertos.

- [x] **T1.** Shared — pessoas e categorias: adicionar `zod` 4.6.7 ao `packages/shared`; `personSchema`/`Person`, `validatePersonName` (normaliza espaços nas pontas; recusa vazio, mais de 40 caracteres e, para a dupla, nomes iguais sem diferenciar maiúsculas; mensagens em pt-BR) e `DEFAULT_CATEGORIES` (as 8 do modelo de dados). Testes unitários. `npm run build -w @imposto-pago/shared`. Registrar `zod` no shared em `docs/decisoes.md`. — apoio a CA-001-04
- [x] **T2.** Shared — "quem pagou": `JOINT_PAYER`, `JOINT_PAYER_LABEL = "Casa (conjunto)"`, `payerSchema` (`"joint"` ou uuid) e `payerOptions(people, currentPersonId)` (pessoas em ordem alfabética pt-BR, "Casa (conjunto)" por último, padrão = pessoa atual). Testes unitários com "Usuário A"/"Usuário B" em `packages/shared/test/payer.test.ts`. — cobre: CA-001-06 (parte do shared)
- [x] **T3.** Banco: tabelas `households`, `users`, `categories` no `schema.ts` (uuid `gen_random_uuid()`, `created_at`/`updated_at`, `active`/`archived`, índices únicos `(household_id, lower(name))`); gerar a migração `0001_*` com `db:generate` e revisar o SQL. Teste de integração: migração aplica no Testcontainers, índice recusa nome repetido com outra caixa. — apoio a CA-001-04
- [x] **T4.** Seed — função: `apps/api/src/db/seed.ts` com `seed(db, names?)` em transação: garante a casa "Casa"; sem pessoas → cria as duas a partir dos nomes (validados pelo shared); com pessoas → não cria nem renomeia; categorias com `ON CONFLICT DO NOTHING`; devolve um resumo (criado/já existia). Testes em `apps/api/test/seed.test.ts` (limpam as tabelas): base vazia → 1 casa, 2 pessoas, 8 categorias; rodar de novo mantém as contagens; nomes inválidos/repetidos são recusados sem gravar nada. — cobre: CA-001-04
- [x] **T5.** Seed — linha de comando: `seed-cli.ts` (lê `DATABASE_URL`; `--pessoa "X" --pessoa "Y"` ou pergunta os nomes pelo terminal, repetindo a pergunta se inválido; com argumento inválido → erro em pt-BR e `exit 1`; imprime o resumo). Script `db:seed` no `apps/api` (tsx) e conferir que `dist/db/seed-cli.js` sai no build e no contêiner. Teste: CLI com `--pessoa` contra o banco de teste. — cobre: CA-001-04
- [x] **T6.** API — `GET /api/people` (`routes/people.ts`): pessoas ativas da única casa, ordem alfabética, formato validado por `personSchema`; `[]` sem seed. Testes em `apps/api/test/people.test.ts`: só ativas, ordem, lista vazia. — apoio a CA-001-01, CA-001-05
- [x] **T7.** API — plugin `personContext` (`plugins/person.ts`): lê `X-Person-Id`, decora `request.person`, hook `requirePerson` (sem cabeçalho → 400 `person_required`; id inválido/inexistente/inativo → 400 `person_unknown`). Testes no mesmo arquivo com uma rota registrada só no teste. — apoio a R3 (usado nas specs 002/003)
- [x] **T8.** Web — base: `@tanstack/react-query` 5.104.5 (exata) com `QueryClientProvider` no `main.tsx`; `lib/api.ts` (fetch com `X-Person-Id` quando há pessoa); `lib/person.ts` (`localStorage` com `try/catch`, chave `imposto-pago.person-id`) e hook `useCurrentPerson()` que cruza o id guardado com `GET /api/people` e limpa o id que sumiu. Registrar a dependência em `docs/decisoes.md`. Build passando; e2e da 000 continua verde. — apoio a CA-001-02, CA-001-05
- [x] **T9.** Web — tela "Quem está usando?" (`pages/ChoosePerson.tsx`) e `App.tsx` condicional (sem pessoa → escolha; com pessoa → cabeçalho + página inicial atual); lista vazia → mensagem para rodar o cadastro inicial. e2e em `apps/web/e2e/people.spec.ts` com `page.route("/api/people")`: tela só com as pessoas; nunca "Casa (conjunto)"; escolha persiste ao reabrir; id guardado que sumiu volta à escolha. Ajustar o e2e da 000 para simular `/api/people`. — cobre: CA-001-01, CA-001-02, CA-001-05, CA-001-07
- [x] **T10.** Web — cabeçalho (`components/Header.tsx`) com a pessoa atual sempre visível e troca em um toque (lista das outras pessoas), usável em 360 px; e2e: troca de "Usuário A" para "Usuário B" e o cabeçalho reflete. — cobre: CA-001-03 (e R4)
- [x] **T11.** Web — `components/PayerSelect.tsx` (`<select>` nativo com `payerOptions()`, já com a pessoa atual). Sem tela que o use ainda: build/tipos passando; o uso no formulário é conferido no e2e da spec 002. — cobre: CA-001-06 (componente)
- [x] **T12.** README: passo "Cadastrar as pessoas da casa" logo após "Subir o app" (`docker compose exec app node dist/db/seed-cli.js`, o que acontece ao rodar de novo, como trocar de pessoa no aparelho). — apoio a CA-001-04
- [x] **T13.** Verificação real no PC (roteiro manual): `docker compose up -d --build`, rodar o seed no contêiner digitando os dois nomes; rodar de novo e conferir que nada duplica; abrir no PC e no celular (360 px): escolher, reabrir, trocar pelo cabeçalho. — cobre: CA-001-01, CA-001-02, CA-001-03, CA-001-04, CA-001-07
  - Progresso (01/11/2026): imagem reconstruída, migração aplicada no boot; seed real no contêiner criou 1 casa, 2 pessoas e 8 categorias; 2ª execução não perguntou nem duplicou ✔. PC e celular (escolher, reabrir, trocar pelo cabeçalho, 360 px) ✔ — confirmado pelo usuário.
- [x] **T14.** Fechamento: `docs/modelo-de-dados.md` (tabelas e convenção `paid_by_user_id` + `paid_by_joint`), `docs/arquitetura.md` (`/api/people`, `X-Person-Id`/`requirePerson`, seed), `docs/decisoes.md` ("Casa (conjunto)" como booleano explícito; uma casa só na v0.1), `CLAUDE.md` (Comandos: seed), `docs/roadmap.md`. — apoio ao fechamento (sem CA próprio)

## Verificação final
- [ ] Todos os critérios de aceite conferidos (lista abaixo)
- [ ] `npm test` passando
- [ ] `npm run test:e2e` passando
- [ ] Testado no navegador do PC e no celular pela rede local

| Critério | Verificado | Como |
|---|---|---|
| CA-001-01 | [ ] | e2e: sem pessoa → só a tela "Quem está usando?" — T9; manual no PC/celular — T13 |
| CA-001-02 | [ ] | e2e: escolha persiste ao reabrir — T9; manual — T13 |
| CA-001-03 | [ ] | e2e: troca pelo cabeçalho — T10; manual no celular — T13 |
| CA-001-04 | [ ] | Integração do seed (cria tudo, repetir não duplica) — T4, T5; seed real no contêiner — T13 |
| CA-001-05 | [ ] | e2e: id guardado que não existe mais → volta à escolha — T9 |
| CA-001-06 | [ ] | Unitário de `payerOptions` — T2; componente — T11; formulário completo no e2e da spec 002 |
| CA-001-07 | [ ] | e2e: tela de escolha sem "Casa (conjunto)" — T9; manual — T13 |
