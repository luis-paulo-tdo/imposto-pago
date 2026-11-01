# Spec 004 — Painel por período

| Campo | Valor |
|---|---|
| Status | Rascunho |
| Depende de | 002, 003 |
| Última atualização | 2026-10-30 |

## Contexto
É o motivo do app existir: ver quanto do que a casa pagou virou imposto.

## Objetivo
Para qualquer período, mostrar os totais e as divisões que explicam o peso dos impostos.

## Histórias de usuário
- **H1.** Quero ver, para o mês, quanto gastei e quanto disso foi imposto.
- **H2.** Quero comparar meses e ver o ano inteiro.
- **H3.** Quero ver por pessoa, por esfera (federal/estadual/municipal), por categoria e por tipo de tributo.
- **H4.** Quero saber quantas compras ficaram sem imposto informado, para não me iludir com o percentual.

## Regras de negócio
- **R1.** Fórmulas em `docs/modelo-de-dados.md`, seção "Cálculos do painel".
- **R2.** Carga sobre consumo usa só as compras com tributo informado.
- **R3.** Multas e juros aparecem à parte e **não** entram no "total de impostos".
- **R4.** Períodos prontos: este mês, mês anterior, este ano, ano anterior; e intervalo personalizado.
- **R5.** Filtro opcional por pessoa aplica-se a todos os números da tela. "Casa (conjunto)" é uma opção própria do filtro e da quebra por pessoa, sem dividir valores entre as pessoas (spec 001, R6).
- **R6.** Período sem dados mostra zeros e uma mensagem convidando a lançar, sem erro.

## Critérios de aceite
Massa de teste (outubro/2026):
- Compra A: total R$ 100,00, tributos R$ 30,00 (federal 12,00 · estadual 18,00), categoria Mercado, paga pelo Usuário A
- Compra B: total R$ 50,00, tributos não informados, categoria Restaurante, paga pelo Usuário B
- Tributo C: IPVA, principal R$ 1.000,00, multa R$ 20,00, juros R$ 5,00, pago em 10/10/2026 pelo Usuário A

- **CA-004-01** — Dado a massa acima e o período outubro/2026, então: gasto em compras R$ 150,00; impostos embutidos R$ 30,00; impostos diretos R$ 1.000,00; multas e juros R$ 25,00; total de impostos R$ 1.030,00.
- **CA-004-02** — Dado a massa acima, então a carga sobre consumo é 30,0% (30 ÷ 100) e aparece o aviso "1 compra sem tributo informado".
- **CA-004-03** — Dado a massa acima, então a divisão por esfera mostra federal R$ 12,00, estadual R$ 1.018,00, municipal R$ 0,00 e "embutido sem esfera" R$ 0,00.
- **CA-004-04** — Dado o filtro pessoa = Usuário A, então gasto R$ 100,00, impostos embutidos R$ 30,00, impostos diretos R$ 1.000,00.
- **CA-004-05** — Dado o período "este ano", então o gráfico mensal mostra uma barra por mês até o mês atual, com gasto e impostos.
- **CA-004-06** — Dado um período sem lançamentos, então todos os valores aparecem como R$ 0,00 e a carga como "—".
- **CA-004-07** — Dado uma compra excluída, então ela não entra em nenhum número do painel.
- **CA-004-08** — Dado uma compra com só o total de tributos (sem esferas), então esse valor aparece em "embutido sem esfera" na divisão por esfera.

## Fora de escopo
- Metas, alertas, comparação com média nacional, projeções.

## Perguntas em aberto
- [ ] **Q1.** Mostrar também "impostos ÷ tudo o que saiu do bolso" (compras + tributos diretos)? Proposta: sim, como indicador secundário.

## Notas de implementação

## Histórico
| Data | Mudança |
|---|---|
| 2026-10-30 | Criada no planejamento |
