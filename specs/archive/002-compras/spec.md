# Spec 002 — Lançamento de compras

| Campo | Valor |
|---|---|
| Status | Concluída |
| Depende de | 001 |
| Última atualização | 2026-11-04 |

## Contexto
Notas e cupons trazem o "valor aproximado dos tributos" (Lei 12.741/2012), muitas vezes dividido em
federal, estadual e municipal. Os usuários consultam esse valor e digitam no app.

## Objetivo
Registrar compras de forma rápida, inclusive pelo celular, com o imposto embutido quando conhecido.

## Histórias de usuário
- **H1.** Quero lançar uma compra em menos de 30 segundos com a nota na mão.
- **H2.** Quero informar só o total de tributos, ou a divisão por esfera, conforme a nota mostrar.
- **H3.** Quero registrar compras sem imposto conhecido (recibo, feira) sem que isso conte como imposto zero.
- **H4.** Quero ser avisado se lançar a mesma nota duas vezes.
- **H5.** Quero listar, filtrar, corrigir e excluir compras.

## Regras de negócio
- **R1.** Campos e obrigatoriedade conforme `docs/escopo.md` §1.
- **R2.** Se alguma esfera for preenchida, o total de tributos é a soma das esferas e não é editável à mão.
- **R3.** Total de tributos não pode passar do valor total da compra.
- **R4.** Tributo vazio = "não informado" (diferente de R$ 0,00). A origem fica "não sei" automaticamente.
- **R5.** Chave de acesso: **opcional**. Quando informada, tem 44 caracteres (dígitos, e letras maiúsculas na posição do CNPJ quando o emitente tem CNPJ alfanumérico), dígito verificador válido e é única entre compras não excluídas.
- **R6.** CNPJ **opcional**, com dígitos verificadores válidos; aceita o formato numérico e o **alfanumérico** (letras nas 12 primeiras posições, emitido desde julho/2026), digitado com ou sem pontuação e sem diferenciar maiúsculas.
- **R7.** Valores digitados no formato brasileiro (`1.234,56`). Data padrão: hoje.
- **R8.** Estabelecimento sugere nomes já usados (autocompletar).
- **R9.** Exclusão é lógica e pede confirmação.
- **R10.** O valor digitado é o **total pago**, como está na nota (o imposto já está dentro dele). Na lista, cada compra mostra: **valor sem imposto** (total − tributos), **imposto** com a **porcentagem sobre o total pago** (duas casas decimais) e o **total pago**. Com tributo não informado, mostra "—" no valor sem imposto e "não informado" no imposto. O app só subtrai e divide valores digitados (P4).

## Critérios de aceite
- **CA-002-01** — Dado o formulário, quando informo data, estabelecimento "Mercado X", total R$ 100,00, tributos R$ 31,45, categoria e quem pagou, então a compra é salva e aparece na lista.
- **CA-002-02** — Dado que preencho federal R$ 10,00, estadual R$ 18,00 e municipal vazio, então o total de tributos mostra R$ 28,00 e é salvo assim.
- **CA-002-03** — Dado total R$ 50,00 e tributos R$ 60,00, quando salvo, então vejo erro "Tributos não podem ser maiores que o valor da compra".
- **CA-002-04** — Dado que deixo tributos vazio, quando salvo, então a compra fica como "tributo não informado", e não como R$ 0,00.
- **CA-002-05** — Dado que já existe uma compra com a chave X, quando lanço outra com a mesma chave, então vejo um aviso com link para a compra existente e o salvamento é bloqueado.
- **CA-002-06** — Dado uma chave com 44 dígitos e DV inválido, quando salvo, então vejo "Chave de acesso inválida".
- **CA-002-07** — Dado um CNPJ inválido, quando salvo, então vejo "CNPJ inválido".
- **CA-002-08** — Dado a lista, quando filtro por período, pessoa e categoria, ou busco "mercado", então vejo só as compras correspondentes, ordenadas da mais recente.
- **CA-002-09** — Dado uma compra, quando edito o valor e salvo, então a lista e os totais refletem o novo valor.
- **CA-002-10** — Dado uma compra, quando excluo e confirmo, então ela some da lista e dos totais, mas continua no banco.
- **CA-002-11** — Dado um celular com tela de 360 px, então o formulário cabe sem rolagem horizontal e os campos de valor abrem o teclado numérico.
- **CA-002-12** — Dado que estou como "Usuário A", quando abro o formulário de nova compra, então "quem pagou" vem com "Usuário A" e oferece também "Usuário B" e "Casa (conjunto)" (vindo da spec 001, CA-001-06).
- **CA-002-13** — Dado uma compra com total R$ 100,00 e tributos R$ 31,45, então a lista mostra sem imposto R$ 68,55, imposto R$ 31,45 (31,45%) e total R$ 100,00; dado uma compra de R$ 80,00 com tributo não informado, então mostra "—", "não informado" e R$ 80,00.
- **CA-002-14** — Dado o CNPJ alfanumérico "12.ABC.345/01DE-35", quando salvo, então a compra é aceita; dado "12.ABC.345/01DE-36", então vejo "CNPJ inválido".
- **CA-002-15** — Dado que deixo CNPJ e chave de acesso vazios, quando salvo, então a compra é salva normalmente.

## Fora de escopo
- Itens da nota, QR Code, XML, foto do recibo, IBS/CBS separados.
- Forma de pagamento (Pix, cartão, dinheiro) — não é guardada na v0.1 (Q1).

## Perguntas em aberto
- [x] **Q1.** Guardar o campo "forma de pagamento" (Pix, cartão, dinheiro)? Proposta: não na v0.1. → **Não guardar por enquanto** (fora de escopo).

## Notas de implementação
**Onde está o código**
- Shared (`packages/shared/src/`): `money.ts` (BRL, `parseBRL` estrito, percentual), `documents.ts` (CNPJ e chave
  alfanuméricos com DV), `dates.ts` (hoje em `America/Sao_Paulo`, mês), `purchases.ts` (esquemas, `normalizeTaxes`,
  `purchaseAmounts`, `summarizePurchases`), `categories.ts`.
- API: `apps/api/src/routes/purchases.ts` + `services/purchases.ts`; `routes/catalog.ts` (`/api/categories`,
  `/api/merchants`); migração `drizzle/0002_compras.sql`.
- Web: `pages/PurchaseForm.tsx`, `pages/PurchaseList.tsx`, `pages/Home.tsx`, `lib/purchaseForm.ts`, `lib/api.ts`,
  `components/Field.tsx`, `components/ConfirmDialog.tsx`, `components/Header.tsx`; rotas em `App.tsx`.
- e2e: `apps/web/e2e/` com API de compras em memória (`FakeApi` em `fixtures.ts`).

**O que mudou em relação ao plano**
- Os esquemas Zod usados pelo web ficaram todos no shared (o web não declara `zod` como dependência).
- Os dados de teste e2e usam a data de hoje (`todayInSaoPaulo`), para o filtro padrão "mês atual" não quebrar com o tempo.
- Depois do teste no celular (T16), a pedido do usuário: "Nova compra" com o mesmo tamanho do botão da pessoa e alinhado
  à direita; o campo Tributos ficou sem as dicas abaixo dele, só com o exemplo "0,00"; Estabelecimento com o exemplo
  "Ex: Assaí Imbuí".

**Detalhes e limitações conhecidas**
- CNPJ e chave de acesso usam o teclado de texto (com maiúsculas), porque aceitam letras (R5, R6).
- Categoria arquivada ou pessoa inativa só continuam válidas na **edição** de uma compra que já as usava; numa compra nova
  não são aceitas.
- Limites: nome do estabelecimento até 200 caracteres; observações até 1000; busca até 100.
- Não há bloqueio de data futura (a spec não pede); o formulário só sugere hoje.
- Com as esferas preenchidas, o campo Tributos fica somente leitura (cinza) sem texto explicativo, por escolha do usuário.
- As fontes sobre a chave de acesso alfanumérica (NT Conjunta 2025.001) foram consultadas em materiais secundários;
  o algoritmo do DV segue o mesmo mod 11 do CNPJ alfanumérico (valor do caractere = ASCII − 48).

## Histórico
| Data | Mudança |
|---|---|
| 2026-10-30 | Criada no planejamento |
| 2026-11-01 | CA-002-12 incluído: verificação de "quem pagou" no formulário, transferida da spec 001 (CA-001-06) |
| 2026-11-02 | Revisada e aprovada pelo usuário; Q1 respondida (forma de pagamento fora da v0.1); status → Aprovada |
| 2026-11-02 | No planejamento: CNPJ e chave alfanuméricos (R5, R6); CNPJ e chave explicitamente opcionais; valores da lista (R10); CA-002-13 a 15 — aprovado pelo usuário |
| 2026-11-02 | Plano aprovado (react-router 8.5.0; sem RHF/shadcn/date-fns por enquanto); status → Planejada |
| 2026-11-02 | Tarefas aprovadas (T1–T17); status → Em implementação |
| 2026-11-04 | Implementada (T1–T17), testada no celular com compras reais; ajustes de layout do cabeçalho e do formulário; status → Concluída |
