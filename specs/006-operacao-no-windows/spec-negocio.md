# Negócio 006 — Operação no Windows e acesso na rede local

> Documento de negócio: explica, em linguagem simples, o problema que esta funcionalidade resolve.
> O comportamento detalhado e os critérios de aceite estão em `spec.md` (fonte da verdade).

## O problema
Um app que só funciona no computador onde foi instalado, e que perde os dados se algo der errado, não serve.
Os usuários precisam usá-lo do próprio celular, o app precisa voltar sozinho quando o PC reinicia, e os
dados financeiros da família — construídos lançamento a lançamento — não podem se perder.

## Para quem
Os usuários: quem acessa de outro aparelho pela rede de casa; e quem cuida de deixar o
app sempre no ar e protegido contra perda de dados.

## Como é hoje, sem o app
Um aplicativo recém-criado só abre na máquina onde foi montado, não volta sozinho depois de desligar
o PC e não tem cópia de segurança. Qualquer problema no computador levaria junto todo o histórico.

## O que muda com esta funcionalidade
O app passa a ser acessível por qualquer celular ou notebook no Wi-Fi de casa, de forma segura
(nada é aberto para a internet). Ele volta a funcionar sozinho depois que o PC reinicia, e um backup
diário automático guarda os dados — com um jeito testado de restaurá-los se precisar.

## Um exemplo do dia a dia
Um usuário, no sofá, abre o endereço do app no celular e lança a farmácia do dia — tudo pela rede de
casa. De madrugada, sem ninguém mexer, o computador salva sozinho uma cópia dos dados numa pasta
segura. Se um dia o PC pifar, o usuário restaura o último backup e nada se perde.

## Por que isso importa
É o que transforma um protótipo numa ferramenta que os usuários usam de verdade, no dia a dia, com a
tranquilidade de que o histórico de gastos e impostos está guardado.
