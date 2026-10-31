# Spec 001 — Pessoas da casa (sem login)

| Campo | Valor |
|---|---|
| Status | Rascunho |
| Depende de | 000 |
| Última atualização | 2026-10-30 |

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

## Regras de negócio
- **R1.** A escolha fica guardada no navegador do aparelho. **Não é um mecanismo de segurança.**
- **R2.** As pessoas são cadastradas pelo script de configuração inicial (seed); sem tela de cadastro na v0.1.
- **R3.** Todo lançamento grava `quem registrou` (pessoa atual) e `quem pagou` (escolhido no formulário).
- **R4.** A pessoa atual aparece sempre no cabeçalho.

## Critérios de aceite
- **CA-001-01** — Dado um aparelho sem pessoa escolhida, quando abro o app, então vejo a tela "Quem está usando?" com as pessoas da casa e nada mais.
- **CA-001-02** — Dado que escolhi "Usuário A", quando fecho e reabro o navegador, então continuo como "Usuário A".
- **CA-001-03** — Dado que estou como "Usuário A", quando clico no meu nome no cabeçalho e escolho outra pessoa, então passo a usar o app como ela.
- **CA-001-04** — Dado que executo o seed numa base vazia, quando informo os dois nomes, então a casa, as duas pessoas e as categorias padrão são criadas; executar de novo não duplica nada.
- **CA-001-05** — Dado uma pessoa escolhida que não existe mais na base, quando abro o app, então volto para a tela de escolha.

## Fora de escopo
- Login, senha, permissões diferentes por pessoa. Tela de cadastro/edição de pessoas.

## Perguntas em aberto
- [ ] **Q1.** Existe gasto "conjunto" (conta compartilhada)? Se sim, incluir a opção "Casa (conjunto)" em "quem pagou"?
- [ ] **Q2.** Nomes das duas pessoas para o seed.

## Notas de implementação

## Histórico
| Data | Mudança |
|---|---|
| 2026-10-30 | Criada no planejamento; decisão de não ter login |
