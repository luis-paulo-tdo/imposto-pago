# Negócio 002 — Lançamento de compras

> Documento de negócio: explica, em linguagem simples, o problema que esta funcionalidade resolve.
> O comportamento detalhado e os critérios de aceite estão em `spec.md` (fonte da verdade).

## O problema
Toda nota fiscal e cupom traz, lá no rodapé, o "valor aproximado dos tributos" — quanto daquela
compra foi imposto. Esse número passa batido e ninguém soma. No fim do mês, a família não faz ideia
de quanto pagou de imposto só comprando as coisas do dia a dia.

## Para quem
Os usuários, nas compras comuns: mercado, farmácia, combustível, restaurante, contas de consumo.

## Como é hoje, sem o app
O cupom vai para o lixo ou some na carteira. Quando muito, alguém anota o valor gasto — mas nunca
a parte que foi imposto, que fica perdida no papel.

## O que muda com esta funcionalidade
Com a nota na mão, a pessoa lança a compra em poucos segundos: valor pago e, quando a nota mostra,
o valor dos tributos (total ou dividido em federal, estadual e municipal). Compras sem imposto
conhecido — uma feira, um recibo — entram como "não informado", sem virar falso "imposto zero".
O app ainda avisa se a mesma nota for lançada duas vezes.

## Um exemplo do dia a dia
Chego do mercado com a nota: R$ 100,00 no total, R$ 31,45 de tributos no rodapé. Abro o app no
celular, digito os dois valores, escolho a categoria "Mercado" e salvo. Pronto — aquele imposto
que sempre passou despercebido agora está contado.

## Por que isso importa
É a principal fonte de dados do app. Cada compra lançada aproxima a família da resposta que ela
quer: quanto da nossa vida comum, de fato, vira imposto.
