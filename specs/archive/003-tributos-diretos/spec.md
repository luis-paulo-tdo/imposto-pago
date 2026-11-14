# Spec 003 — Lançamento de tributos diretos

| Campo | Valor |
|---|---|
| Status | Concluída |
| Depende de | 001 |
| Última atualização | 2026-11-14 |

## Contexto
Parte relevante dos impostos não aparece em notas: IRPF, IRRF retido no salário, INSS, IPVA, IPTU,
DARF de ganho de capital, DAS/IRPJ de empresa etc.

## Objetivo
Registrar manualmente cada pagamento ou retenção de tributo, separando principal de multa e juros.

## Histórias de usuário
- **H1.** Quero lançar um DARF, DAS, IPVA ou IPTU pago, com valor e data.
- **H2.** Quero lançar o IRRF e o INSS retidos no meu salário (do holerite ou informe de rendimentos).
- **H3.** Quero separar multa e juros, para que não inflem o "imposto" de verdade.
- **H4.** Quero listar, filtrar, corrigir e excluir esses lançamentos.

## Regras de negócio
- **R1.** Campos e tipos conforme `docs/escopo.md` §2 e `docs/modelo-de-dados.md`.
- **R2.** A esfera é sugerida pelo tipo e pode ser alterada.
- **R3.** Total = principal + multa + juros (calculado, nunca digitado).
- **R4.** A data usada nos relatórios é a data de pagamento; a competência é informativa (mm/aaaa).
- **R5.** Tipo "IRRF" ou "INSS" sugere a forma "retido na fonte".
- **R6.** Parcelas (ex.: IPVA em 3x) são lançamentos separados; a descrição ajuda a identificar.
- **R7.** DAS é tratado como tributo federal único na v0.1 (D-06).
- **R8.** A lista tem busca por texto na descrição e nas observações, sem diferenciar maiúsculas (como na lista de compras).

## Critérios de aceite
- **CA-003-01** — Dado o tipo "IPVA", então a esfera é preenchida como "estadual".
- **CA-003-02** — Dado principal R$ 1.000,00, multa R$ 20,00 e juros R$ 5,00, quando salvo, então o total é R$ 1.025,00.
- **CA-003-03** — Dado multa e juros vazios, quando salvo, então são gravados como R$ 0,00.
- **CA-003-04** — Dado o tipo "IRRF", então a forma é sugerida como "retido na fonte".
- **CA-003-05** — Dado competência 09/2026 e pagamento em 15/10/2026, então o lançamento entra nos relatórios de outubro/2026.
- **CA-003-06** — Dado a lista, quando filtro por período, pessoa, tipo ou esfera, ou busco um texto da descrição ou das observações (ex.: "ipva"), então vejo só os lançamentos correspondentes.
- **CA-003-07** — Edição e exclusão seguem o mesmo comportamento das compras (CA-002-09 e CA-002-10).

## Fora de escopo
- Geração de guias, cálculo de imposto devido, lembretes de vencimento, integração com a Receita.
- Restituição de IR (valor que volta) como abatimento — fica no backlog do roadmap (Q1).

## Perguntas em aberto
- [x] **Q1.** Restituição de IR (dinheiro que volta) deve ser lançada como valor negativo para abater? **Resposta (2026-11-04): fora da v0.1**, conforme a proposta; valores continuam sempre ≥ 0.

## Notas de implementação
**Onde está o código**
- Shared (`packages/shared/src/`): `directTaxes.ts` (enums e rótulos, `suggestedSphere`, `suggestedPaymentDocument`,
  `validateDirectTaxInput`, `directTaxTotal`, `summarizeDirectTaxes`), `dates.ts` (`parseMonthYear`/`formatMonthYear`),
  `fields.ts` (campos comuns de centavos e texto opcional).
- API: `apps/api/src/routes/directTaxes.ts` + `services/directTaxes.ts`; base comum extraída das compras em
  `services/errors.ts` (`DomainError`/`sendDomainError`), `household.ts` e `services/search.ts` (`likePattern`);
  migração `drizzle/0003_tributos_diretos.sql` (`total_cents` como coluna gerada).
- Web: `pages/DirectTaxForm.tsx`, `pages/DirectTaxList.tsx`, `lib/directTaxForm.ts`; rotas `/tributos`, `/tributos/novo`,
  `/tributos/:id` em `App.tsx`; "Tributos" no cabeçalho e atalhos no Início.
- e2e: `direct-tax-form.spec.ts`, `direct-tax-list.spec.ts`, `direct-tax-edit.spec.ts`; tributos em memória na `FakeApi`.

**O que mudou em relação ao plano**
- T5: o `likePattern` antigo das compras não escapava `%` e `_`; corrigido no módulo comum, com testes (comportamento já
  previsto no plano 002).
- T10: com "Tributos" no menu, a barra passava 31 px em 360 px; no celular os links ficaram mais juntos e os botões da
  pessoa e "Nova compra" com 128 px (D-27). Menu com ícones foi para o backlog.

**Detalhes e limitações conhecidas**
- Esfera e forma de pagamento são só sugestões do tipo; a API aceita qualquer combinação válida (D-26).
- O total nunca é gravado pela aplicação: é coluna gerada no banco (principal + multa + juros).
- A competência é opcional e só informativa; os relatórios usam a data de pagamento (regime de caixa).
- Valores sempre ≥ 0; restituição de IR fica fora da v0.1 (Q1, backlog).
- Limites: código de receita até 20 caracteres; descrição até 200; observações até 1000.

## Histórico
| Data | Mudança |
|---|---|
| 2026-10-30 | Criada no planejamento |
| 2026-11-04 | Revisada e aprovada pelo usuário; Q1 respondida (restituição de IR fora da v0.1); status → Aprovada |
| 2026-11-04 | Planejamento: busca por texto na lista (R8, CA-003-06) acrescentada a pedido do usuário; plano aprovado; status → Planejada |
| 2026-11-05 | Tarefas (`tasks.md`, T1–T15) aprovadas pelo usuário |
| 2026-11-05 | Início da implementação; status → Em implementação |
| 2026-11-14 | Implementada (T1–T15), testada no celular pela rede local (competência, "Casa (conjunto)", multa e juros, edição e exclusão); status → Concluída |
