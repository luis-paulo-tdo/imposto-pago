# Spec 002 — Lançamento de compras

| Campo | Valor |
|---|---|
| Status | Rascunho |
| Depende de | 001 |
| Última atualização | 2026-10-30 |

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
- **R5.** Chave de acesso: 44 dígitos com dígito verificador válido; única entre compras não excluídas.
- **R6.** CNPJ opcional, com dígitos verificadores válidos; aceita digitar com ou sem pontuação.
- **R7.** Valores digitados no formato brasileiro (`1.234,56`). Data padrão: hoje.
- **R8.** Estabelecimento sugere nomes já usados (autocompletar).
- **R9.** Exclusão é lógica e pede confirmação.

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

## Fora de escopo
- Itens da nota, QR Code, XML, foto do recibo, IBS/CBS separados.

## Perguntas em aberto
- [ ] **Q1.** Guardar o campo "forma de pagamento" (Pix, cartão, dinheiro)? Proposta: não na v0.1.

## Notas de implementação

## Histórico
| Data | Mudança |
|---|---|
| 2026-10-30 | Criada no planejamento |
| 2026-11-01 | CA-002-12 incluído: verificação de "quem pagou" no formulário, transferida da spec 001 (CA-001-06) |
