# Negócio 001 — Pessoas da casa

> Documento de negócio: explica, em linguagem simples, o problema que esta funcionalidade resolve.
> O comportamento detalhado e os critérios de aceite estão em `spec.md` (fonte da verdade).

## O problema
Duas pessoas usam o app na mesma casa e cada gasto precisa saber **quem pagou** e **quem registrou**.
Ao mesmo tempo, ninguém quer a chateação de criar login e senha para um app usado só em casa.

## Para quem
O casal. Cada um abre o app no seu celular, e às vezes os dois usam o mesmo computador da sala.

## Como é hoje, sem o app
Quando se anota um gasto numa planilha ou num papel, raramente fica claro quem pagou. Na hora de
dividir contas ou lembrar quem arcou com o quê, vira discussão ou chute.

## O que muda com esta funcionalidade
Ao abrir o app, a pessoa só escolhe "quem está usando" — sem senha. A partir daí, todo lançamento
já vem marcado com o nome dela, e dá para trocar de pessoa num toque quando o celular passa de mão.

## Um exemplo do dia a dia
A esposa pega o celular, abre o app e ele já está nela. Lança a farmácia do dia, e o gasto fica
registrado como pago por ela. Mais tarde, no computador da sala, o Luis troca para o nome dele
com um clique e lança o IPVA.

## Por que isso importa
Sem atrito de senha, o casal realmente usa o app no dia a dia. E, sabendo quem pagou cada coisa,
o painel consegue depois mostrar os impostos separados por pessoa.
