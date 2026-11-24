# Negócio 004 — Painel por período

> Documento de negócio: explica, em linguagem simples, o problema que esta funcionalidade resolve.
> O comportamento detalhado e os critérios de aceite estão em `spec.md` (fonte da verdade).

## O problema
De nada adianta registrar compras e tributos se a família não consegue **ver o resultado**. A
pergunta que deu origem ao app — "quanto do que pagamos virou imposto?" — só tem resposta quando
tudo é somado e mostrado de forma clara, por período.

## Para quem
Os usuários, quando querem entender para onde foi o dinheiro: no fim do mês, na virada do ano ou em
qualquer conversa sobre as contas da casa.

## Como é hoje, sem o app
Mesmo anotando gastos, ninguém consegue dizer o quanto foi imposto. Montar isso numa planilha daria
um trabalho enorme e teria que ser refeito a cada mês.

## O que muda com esta funcionalidade
Uma única tela responde, para o período escolhido: quanto a casa gastou, quanto disso foi imposto
(embutido nas compras e pago direto), e qual o peso do imposto sobre o consumo. Mostra ainda a
divisão por esfera (federal, estadual, municipal), por pessoa e por categoria, e a evolução mês a
mês. E avisa, com honestidade, quantas compras ficaram sem o imposto informado — para o percentual
não enganar.

O painel fica na **tela inicial**: quem abre o app já vê os números do mês, com os atalhos para lançar
logo à mão. Ao lado do peso do imposto sobre o consumo, mostra também quanto de **tudo o que saiu do
bolso** virou imposto.

## Um exemplo do dia a dia
No fim de outubro, os usuários abrem o painel no "este mês": gastaram R$ 150,00 em compras, R$ 30,00
foram impostos embutidos, e ainda pagaram R$ 1.000,00 de IPVA. Total de imposto no mês: R$ 1.030,00.
Logo abaixo, um aviso: "1 compra sem tributo informado".

## Por que isso importa
É a razão de o app existir. Todo o esforço de lançar compras e tributos se transforma, aqui, na
resposta concreta que a família procurava — e que ajuda a enxergar e discutir o peso dos impostos.
