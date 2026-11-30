# Negócio 005 — Categorias e exportação

> Documento de negócio: explica, em linguagem simples, o problema que esta funcionalidade resolve.
> O comportamento detalhado e os critérios de aceite estão em `spec.md` (fonte da verdade).

## O problema
As categorias de gasto que fazem sentido variam de casa para casa, e a lista inicial do app pode não
servir para todo mundo. Além disso, os dados ficam presos dentro do app: na hora de montar a
declaração de IR ou abrir uma planilha, não há como levá-los para fora.

## Para quem
Os usuários: ao organizar os gastos do jeito da casa e, principalmente, na época da declaração
de imposto de renda.

## Como é hoje, sem o app
As categorias seriam fixas, forçando a família a se encaixar em nomes que não combinam com a
realidade dela. E, para usar os dados em outro lugar, só redigitando tudo à mão numa planilha.

## O que muda com esta funcionalidade
A família cria, renomeia e apaga categorias à vontade. Só some a categoria que não tem nenhuma compra:
a que já foi usada fica, para não bagunçar o histórico. A categoria "Outros" é fixa, para sempre haver
onde lançar uma compra. E qualquer lista, com os filtros aplicados, vira um arquivo CSV
que abre certo no Excel, com acentos e valores no formato brasileiro.

## Um exemplo do dia a dia
Na época do IR, o usuário filtra os tributos diretos do ano, exporta o CSV e abre no Excel já pronto
para conferir com a declaração. Antes disso, criou a categoria "Pet" para separar os gastos com o
cachorro, que não cabiam em nenhuma das existentes.

## Por que isso importa
Deixa o app com a cara da casa e garante que os dados sejam úteis para além dele — especialmente na
declaração de imposto de renda, um dos motivos de registrar tudo com cuidado.
