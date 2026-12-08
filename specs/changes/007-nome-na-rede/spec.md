# Spec 007 — Nome do app na rede de casa

| Campo | Valor |
|---|---|
| Status | Rascunho |
| Depende de | 006 |
| Última atualização | 2026-11-02 |

## Contexto
A spec 006 deixou o app acessível pela rede de casa em `http://<IP-do-PC>:8080`, com o IP fixado por
reserva no roteador. Funciona, mas o endereço com números é difícil de lembrar e de passar adiante.
Os usuários querem um nome amigável, como `http://imposto.casa` ou `http://nome-do-pc.local`, que só
exista dentro da rede de casa.

## Objetivo
Abrir o app em qualquer aparelho da casa digitando um nome fácil, sem perder o acesso pelo IP e sem
expor nada fora de casa.

## Histórias de usuário
- **H1.** Como usuário, quero abrir o app no celular digitando um nome fácil, sem precisar saber o IP do PC.
- **H2.** Como usuário, quero que o endereço antigo com o IP continue funcionando, para não perder atalhos salvos.
- **H3.** Como usuário, quero saber o que fazer quando o nome não abrir (diferenciar "PC desligado" de "nome não reconhecido").

## Regras de negócio
- **R1.** O nome funciona **somente dentro da rede de casa**. Nenhum registro público, nenhuma porta aberta no
  roteador, nada acessível pela internet (D-02, spec 006 R2).
- **R2.** O acesso por `http://<IP-do-PC>:8080` (spec 006) continua funcionando.
- **R3.** Com o PC desligado ou em suspensão, o app fica indisponível pelo nome, como já acontece pelo IP (spec 006, R8).
- **R4.** Configuração feita uma vez e documentada no README; depois de reiniciar o PC ou o roteador, o nome
  volta a funcionar sem ação manual.
- **R5.** Continua em HTTP, sem certificado (D-09); HTTPS segue no backlog junto com o QR Code.

## Critérios de aceite
- **CA-007-01** — Dado o PC ligado e o app rodando, quando digito o nome escolhido (Q1) no navegador de um
  celular conectado ao Wi-Fi de casa, então o app abre.
- **CA-007-02** — Dado o mesmo cenário, quando digito o nome no navegador do próprio PC e de outro computador
  da casa, então o app abre.
- **CA-007-03** — Dado que o nome está configurado, quando acesso `http://<IP-do-PC>:8080`, então o app
  continua abrindo.
- **CA-007-04** — Dado um celular fora do Wi-Fi de casa (dados móveis), quando digito o nome, então o app
  **não** abre.
- **CA-007-05** — Dado que reiniciei o PC e o roteador, quando faço login no Windows e espero o app voltar
  (spec 006, CA-006-03), então o nome volta a funcionar sem nenhuma ação manual.
- **CA-007-06** — Dado o README, então ele explica qual é o nome, como configurar (uma vez), como testar e o que
  fazer quando o nome não abre.
- **CA-007-07** *(depende da Q4)* — Dado o PC desligado, quando os outros aparelhos da casa navegam na internet,
  então tudo continua funcionando normalmente (o nome do app não pode deixar a internet da casa dependente do PC).

## Fora de escopo
- Acesso de fora de casa (VPN continua no backlog).
- HTTPS / certificado (D-09).
- Domínio comprado ou qualquer registro em servidor de nomes na internet.
- Mudar o plano de energia do PC (spec 006, Q2).

## Perguntas em aberto
- [x] **Q1.** Que nome vocês querem digitar? → **`impostopago.local`** (2026-12-08), anunciado por mDNS pelo
  `C:\Aplicativos\portal-local`, que dá nome a todos os apps da casa. Pergunta original: Opções que mudam o caminho técnico:
  (a) o nome do próprio PC com `.local` (ex.: `http://pc-da-sala.local:8080`) — não depende do roteador, mas
  alguns celulares Android antigos não reconhecem nomes `.local`;
  (b) um nome escolhido, como `http://imposto.casa` — exige configurar o roteador (Q3) ou um serviço de nomes
  no próprio PC (Q4).
- [x] **Q2.** → **Sem porta:** `http://impostopago.local`. A porta 80 é do `portal-local`, que encaminha
  para a 8080; o app não muda e `http://<IP-do-PC>:8080` continua valendo (R2). Pergunta original:
  Pode continuar com `:8080` no fim do endereço, ou o nome deve abrir sem porta
  (ex.: `http://imposto.casa`)? Sem porta, o app passa a usar a porta padrão da web (80) no PC, o que exige
  uma nova regra de firewall e conferir se nenhum outro programa do PC já usa essa porta.
- [x] **Q3.** → **Não se aplica:** nomes `.local` (mDNS) não usam o roteador. Pergunta original: Qual é o modelo do roteador e vocês têm acesso à página de configuração dele? Muitos roteadores
  permitem cadastrar um nome para um aparelho; outros (principalmente os das operadoras) não.
- [x] **Q4.** → **Não se aplica:** o `portal-local` só responde pelos próprios nomes e não é o DNS da casa;
  CA-007-07 fica atendido. Pergunta original: Se o roteador não permitir, aceitam que o **PC vire o "catálogo de nomes" da casa**? Nesse caso,
  com o PC desligado, a internet dos outros aparelhos pode parar de funcionar — a não ser que o roteador
  aceite um segundo catálogo de reserva. Proposta: **não aceitar** essa dependência (por isso o CA-007-07).
- [ ] **Q5.** Que aparelhos precisam abrir pelo nome (Android, iPhone, notebook Windows/Mac)? E qual versão do
  Android, se houver? Isso decide se a opção (a) da Q1 atende todo mundo.

## Notas de implementação

## Histórico
| Data | Mudança |
|---|---|
| 2026-11-02 | Criada a partir do pedido de um nome amigável na rede de casa |
| 2026-12-08 | Q1–Q4 resolvidas: `impostopago.local` sem porta, via `portal-local` (mDNS + porta 80); Q5 em aberto |
