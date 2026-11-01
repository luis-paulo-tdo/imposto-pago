# Spec 001 — Pessoas da casa (sem login)

| Campo | Valor |
|---|---|
| Status | Em implementação |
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
- **CA-001-06** — Dado que estou como "Usuário A", quando abro o formulário de um lançamento, então "quem pagou" vem com "Usuário A" e oferece também "Usuário B" e "Casa (conjunto)".
- **CA-001-07** — Dado a tela "Quem está usando?", então ela mostra só as pessoas (nunca "Casa (conjunto)").

## Fora de escopo
- Login, senha, permissões diferentes por pessoa. Tela de cadastro/edição de pessoas.

## Perguntas em aberto
- [x] **Q1.** Existe gasto "conjunto" (conta compartilhada)? Se sim, incluir a opção "Casa (conjunto)" em "quem pagou"? → **Sim.** Opção "Casa (conjunto)" em "quem pagou"; nas visões por pessoa é uma linha própria, sem dividir valores (R5, R6).
- [x] **Q2.** Nomes das duas pessoas para o seed. → Informados pelo usuário; são digitados ao rodar o seed e não ficam registrados no repositório (R2).

## Notas de implementação

## Histórico
| Data | Mudança |
|---|---|
| 2026-10-30 | Criada no planejamento; decisão de não ter login |
| 2026-11-01 | Q1 e Q2 respondidas: opção "Casa (conjunto)" em "quem pagou" como linha própria nas visões por pessoa (R5, R6, H5, CA-001-06, CA-001-07); nomes digitados no seed (R2) |
| 2026-11-01 | Aprovada pelo usuário; status → Aprovada |
| 2026-11-01 | Plano aprovado (seed interativo no contêiner; "Casa (conjunto)" como booleano explícito; TanStack Query 5.104.5); status → Planejada |
| 2026-11-01 | Tarefas aprovadas (T1–T14); status → Em implementação |
