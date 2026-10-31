# Negócio 003 — Tributos diretos

> Documento de negócio: explica, em linguagem simples, o problema que esta funcionalidade resolve.
> O comportamento detalhado e os critérios de aceite estão em `spec.md` (fonte da verdade).

## O problema
Boa parte do imposto que a família paga **não aparece em nota nenhuma**: o IR e o INSS descontados
no salário, o IPVA do carro, o IPTU da casa, o DARF do ganho na bolsa, o DAS da empresa. Esses
valores, muitas vezes os maiores do ano, ficam de fora de qualquer conta.

## Para quem
Os usuários, nos momentos em que paga uma guia (IPVA, IPTU, DARF, DAS) ou recebe o salário já com
descontos (IRRF e INSS no holerite).

## Como é hoje, sem o app
Cada guia é paga e esquecida. O desconto no salário raramente é olhado de perto. No fim do ano,
somar tudo isso exigiria caçar boletos e holerites espalhados — então ninguém faz.

## O que muda com esta funcionalidade
A pessoa registra cada imposto pago ou retido: tipo, data do pagamento e valor. Multa e juros entram
separados, para não inflarem o "imposto de verdade". Parcelas (um IPVA em três vezes, por exemplo)
viram lançamentos distintos, cada um na sua data.

## Um exemplo do dia a dia
Paguei a segunda parcela do IPVA hoje: R$ 1.000,00. Abro o app, escolho "IPVA" (a esfera "estadual"
já vem preenchida), coloco a data e o valor, anoto "2ª parcela" e salvo. No mês do holerite, lanço
também o IRRF e o INSS que vieram descontados.

## Por que isso importa
Sem esses lançamentos, o retrato ficaria pela metade — justamente na parte mais pesada. Juntando os
impostos diretos com os embutidos nas compras, o painel mostra o imposto total que a família paga.
