# Spec 001 — Pessoas da casa (sem login)

| Campo | Valor |
|---|---|
| Status | Concluída |
| Depende de | 000 |
| Última atualização | 2026-11-01 |

## Contexto
O app é usado por duas pessoas da mesma casa. Foi decidido **não ter login nem senha** nesta fase (D-04).
Ainda assim, cada lançamento precisa dizer quem pagou e quem registrou.

## Objetivo
Cada aparelho sabe "quem está usando", com troca fácil, sem autenticação.

## Histórias de usuário
- **H1.** Como usuário, ao abrir o app pela primeira vez num aparelho, quero escolher quem sou.
- **H2.** Como usuário, quero trocar de pessoa a qualquer momento (ex.: no PC compartilhado).
- **H3.** Como usuário, quero que "quem pagou" já venha preenchido comigo, podendo trocar.
- **H4.** Como usuário, quero cadastrar os nomes das pessoas na primeira configuração.
- **H5.** Como usuário, quero marcar um gasto como da casa (conjunto), quando foi pago pela conta compartilhada.

## Regras de negócio
- **R1.** A escolha fica guardada no navegador do aparelho. **Não é um mecanismo de segurança.**
- **R2.** As pessoas são cadastradas pelo script de configuração inicial (seed), que pede os nomes na execução; sem tela de cadastro na v0.1. Os nomes ficam só no banco local, nunca no código nem nos documentos do repositório (Q2).
- **R3.** Todo lançamento grava `quem registrou` (pessoa atual) e `quem pagou` (escolhido no formulário).
- **R4.** A pessoa atual aparece sempre no cabeçalho.
- **R5.** Em "quem pagou", além das pessoas, existe a opção **"Casa (conjunto)"** para gastos da conta compartilhada (Q1). "Quem registrou" é sempre uma pessoa.
- **R6.** Em todas as visões por pessoa (painel, filtros das listas), "Casa (conjunto)" é uma **opção própria, ao lado das pessoas**. O valor **não é dividido** entre as pessoas: filtrar por uma pessoa mostra só o que ela pagou sozinha. O total geral inclui tudo.

## Critérios de aceite
- **CA-001-01** — Dado um aparelho sem pessoa escolhida, quando abro o app, então vejo a tela "Quem está usando?" com as pessoas da casa e nada mais.
- **CA-001-02** — Dado que escolhi "Usuário A", quando fecho e reabro o navegador, então continuo como "Usuário A".
- **CA-001-03** — Dado que estou como "Usuário A", quando clico no meu nome no cabeçalho e escolho outra pessoa, então passo a usar o app como ela.
- **CA-001-04** — Dado que executo o seed numa base vazia, quando informo os dois nomes, então a casa, as duas pessoas e as categorias padrão são criadas; executar de novo não duplica nada.
- **CA-001-05** — Dado uma pessoa escolhida que não existe mais na base, quando abro o app, então volto para a tela de escolha.
- **CA-001-06** — Dado que estou como "Usuário A", quando o campo "quem pagou" é montado, então ele vem com "Usuário A" e oferece também "Usuário B" e "Casa (conjunto)", nesta ordem. A verificação no formulário de compra fica na spec 002 (CA-002-12).
- **CA-001-07** — Dado a tela "Quem está usando?", então ela mostra só as pessoas (nunca "Casa (conjunto)").

## Fora de escopo
- Login, senha, permissões diferentes por pessoa. Tela de cadastro/edição de pessoas.

## Perguntas em aberto
- [x] **Q1.** Existe gasto "conjunto" (conta compartilhada)? Se sim, incluir a opção "Casa (conjunto)" em "quem pagou"? → **Sim.** Opção "Casa (conjunto)" em "quem pagou"; nas visões por pessoa é uma linha própria, sem dividir valores (R5, R6).
- [x] **Q2.** Nomes das duas pessoas para o seed. → Informados pelo usuário; são digitados ao rodar o seed e não ficam registrados no repositório (R2).

## Notas de implementação
**Onde está o código**
- Shared (`packages/shared/src/`): `people.ts` (`personSchema`, validação dos nomes), `categories.ts` (8 categorias padrão), `payer.ts` (`JOINT_PAYER`, "Casa (conjunto)", `payerSchema`, `payerOptions`).
- Banco: `apps/api/src/db/schema.ts` (`households`, `users`, `categories`) e a migração `apps/api/drizzle/0001_pessoas_da_casa.sql`.
- Seed: `apps/api/src/db/seed.ts` (função, em transação), `seed-run.ts` (lógica da linha de comando, testável) e `seed-cli.ts` (entrada). Em produção: `docker compose exec app node dist/db/seed-cli.js`.
- API: `routes/people.ts` + `services/people.ts` (`GET /api/people`), `services/household.ts` (casa única), `plugins/person.ts` (`X-Person-Id`, `app.requirePerson`).
- Web: `lib/person.ts`, `lib/api.ts`, `lib/useCurrentPerson.ts`, `pages/ChoosePerson.tsx`, `pages/Home.tsx`, `components/Header.tsx`, `components/PayerSelect.tsx`.
- Testes: `packages/shared/test/{people,payer}.test.ts`, `apps/api/test/{schema,seed,seed-cli,people,person-context}.test.ts`, `apps/web/e2e/{people,header}.spec.ts` (API simulada por `fixtures.ts`).

**O que mudou em relação ao plano**
- O seed foi dividido em `seed-run.ts` (lógica, com terminal simulado nos testes) e `seed-cli.ts` (só a ligação com o terminal), e ganhou o atalho `npm run db:seed` também na raiz.
- `findHousehold` ficou em `services/household.ts`, usado pela API e pelo seed.
- O plugin de pessoa é registrado direto na instância raiz (sem a dependência `fastify-plugin`), para que todas as rotas enxerguem `request.person` e `app.requirePerson`.
- A pessoa é resolvida só nas rotas que usam `requirePerson`, não em toda requisição.
- O cabeçalho mínimo com o nome entrou já na T9; a troca de pessoa, na T10.
- O e2e da spec 000 passou a simular a API e ter uma pessoa escolhida, porque a página inicial agora exige pessoa.
- **CA-001-06 reescrito no fechamento** (aprovado pelo usuário): a 001 entrega as opções e o padrão de "quem pagou"; o formulário de compra é conferido na spec 002 (CA-002-12).

**Limitações conhecidas**
- Rodar o seed de novo com outros nomes não renomeia nem acrescenta pessoas (sem tela de cadastro); ajuste só manual no banco.
- A escolha da pessoa identifica, não protege (D-04): qualquer aparelho no Wi-Fi pode escolher qualquer pessoa.
- Sem `localStorage` (aba privada, armazenamento bloqueado), a escolha vale só enquanto a página estiver aberta.
- `PayerSelect` ainda não é usado por nenhuma tela; entra nos formulários das specs 002 e 003.
- A spec 003 também tem "quem pagou" no formulário; vale incluir nela um critério equivalente ao CA-002-12 quando for revisada.

## Histórico
| Data | Mudança |
|---|---|
| 2026-10-30 | Criada no planejamento; decisão de não ter login |
| 2026-11-01 | Q1 e Q2 respondidas: opção "Casa (conjunto)" em "quem pagou" como linha própria nas visões por pessoa (R5, R6, H5, CA-001-06, CA-001-07); nomes digitados no seed (R2) |
| 2026-11-01 | Aprovada pelo usuário; status → Aprovada |
| 2026-11-01 | Plano aprovado (seed interativo no contêiner; "Casa (conjunto)" como booleano explícito; TanStack Query 5.104.5); status → Planejada |
| 2026-11-01 | Tarefas aprovadas (T1–T14); status → Em implementação |
| 2026-11-01 | CA-001-06 reescrito (verificação no formulário transferida para a spec 002, CA-002-12); todos os CA verificados; status → Concluída |
