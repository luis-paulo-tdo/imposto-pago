# Spec 006 — Operação no Windows e acesso na rede local

| Campo | Valor |
|---|---|
| Status | Em implementação |
| Depende de | 000 (pode ser feita em paralelo às demais) |
| Última atualização | 2026-10-31 |

## Contexto
O servidor é o computador Windows de uso diário do usuário. Os demais usuários acessam de outros aparelhos pela rede de casa.
Os dados financeiros da família não podem se perder.

## Objetivo
App disponível na rede de casa sempre que o PC estiver ligado, com backup diário e restauração testada.

## Histórias de usuário
- **H1.** Como usuário, quero abrir o app no celular pelo Wi-Fi de casa.
- **H2.** Como usuário, quero que o app volte sozinho depois de reiniciar o PC.
- **H3.** Como usuário, quero backup diário automático e saber restaurar.

## Regras de negócio
- **R1.** No próprio PC: `http://localhost:8080`. Nos outros aparelhos: `http://<IP-do-PC>:8080`.
- **R2.** A porta 8080 é liberada no Firewall do Windows **só no perfil de rede Privada**. Nenhuma porta aberta no roteador.
- **R3.** O IP do PC é fixado por reserva DHCP no roteador (instrução no README; feita pelo usuário).
- **R4.** Contêineres com `restart: unless-stopped`; Docker Desktop configurado para iniciar com o Windows.
- **R5.** Backup diário via Agendador de Tarefas: `pg_dump` compactado, mantendo 30 dias; pasta configurável; o destino padrão é uma pasta do OneDrive (Q1).
- **R6.** Restauração por script, com confirmação antes de sobrescrever.
- **R7.** Scripts em PowerShell.
- **R8.** Com o PC desligado ou em suspensão, o app fica indisponível; o plano de energia não é alterado (Q2).

## Critérios de aceite
- **CA-006-01** — Dado o PC ligado e o app rodando, quando acesso `http://<IP-do-PC>:8080` de um celular no mesmo Wi-Fi, então o app abre.
- **CA-006-02** — Dado o Wi-Fi marcado como rede "Pública" no Windows, então o README explica como mudar para "Privada" e por quê.
- **CA-006-03** — Dado o PC reiniciado, quando faço login no Windows, então em até 2 minutos o app volta a responder sem ação manual.
- **CA-006-04** — Quando executo `scripts\backup.ps1`, então é criado um arquivo datado na pasta de backup, e arquivos com mais de 30 dias são removidos.
- **CA-006-05** — Dado um backup, quando executo `scripts\restore.ps1 <arquivo>` e confirmo, então os dados voltam ao estado do backup.
- **CA-006-06** — Dado o README, então ele explica: instalar, subir, acessar de outro aparelho, agendar o backup, restaurar e o que acontece quando o PC está desligado ou em suspensão.
- **CA-006-07** — Dado um script `scripts\liberar-rede.ps1` executado como administrador, então a regra de firewall da porta 8080 é criada só para o perfil Privado (e rodar de novo não duplica a regra).

## Fora de escopo
- Acesso fora de casa, HTTPS, servidor dedicado, backup em nuvem automatizado por API.

## Perguntas em aberto
- [x] **Q1.** Onde guardar os backups: pasta do OneDrive, HD externo ou ambos? → **Pasta do OneDrive**, por enquanto (a pasta continua configurável).
- [x] **Q2.** O PC entra em suspensão com frequência? Se sim, ajustar o plano de energia ou aceitar que o app fica indisponível nesses momentos. → **Aceitar a indisponibilidade** por enquanto (R8).

## Notas de implementação

## Histórico
| Data | Mudança |
|---|---|
| 2026-10-30 | Criada no planejamento |
| 2026-10-31 | Q1 e Q2 respondidas (R5 ajustada, R8 incluída); status → Aprovada |
| 2026-10-31 | Plano aprovado (backup automático antes de restaurar; backup diário às 18:00); status → Planejada |
| 2026-10-31 | Tarefas aprovadas (T1–T10); status → Em implementação |
