# Spec 006 — Operação no Windows e acesso na rede local

| Campo | Valor |
|---|---|
| Status | Concluída |
| Depende de | 000 (pode ser feita em paralelo às demais) |
| Última atualização | 2026-11-01 |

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
**Onde está o código**
- `scripts\_comum.ps1`: base dot-sourced por todos (raiz por `$PSScriptRoot\..`, leitura do `.env`, `docker compose --project-directory`, erros em pt-BR com `exit 1`; `-EnvFile`/`-ProjectName` para os testes).
- `scripts\backup.ps1`, `scripts\restore.ps1`, `scripts\liberar-rede.ps1`, `scripts\agendar-backup.ps1` (UTF-8 com BOM, Windows PowerShell 5.1).
- Testes em `scripts/test/` (projeto Vitest `ops`, `npm run test:ops`, fora do `npm test`), com Compose isolado `-p imposto-pago-ops-test`.
- `docker-compose.yml` com `name: imposto-pago` fixo; `README.md` reescrito como manual de operação; `.env.example` comentado (OneDrive como padrão).

**O que mudou em relação ao plano/tarefas**
- Restauração: em vez de `pg_restore --clean` (como dizia a T5), o `restore.ps1` converte o dump em SQL (`pg_restore -f`) e aplica com `psql --single-transaction`, apagando antes os schemas do app e recriando o `public`. O banco volta **exatamente** ao estado do backup (tabelas criadas depois somem) e qualquer falha desfaz tudo. O plano já foi ajustado na época; os `NOTICE` do Postgres são silenciados.
- `liberar-rede.ps1`: a atualização da regra existente usa `-NewDisplayName` (correção encontrada na verificação manual da T6).
- O nome de projeto `name: imposto-pago` foi fixado no Compose (opcional no plano) para scripts e Agendador sempre acharem os mesmos contêineres.
- CA-006-03: a 1ª medição deu ~4 min 50 s porque o Docker Desktop estava com "Start Docker Desktop when you sign in" desligado (`AutoStart: false`, apesar de haver entrada no Run do Windows). Ligada a opção, ~1 min. O README já pede essa opção na instalação.

**Limitações conhecidas**
- O app e o backup agendado só funcionam com **sessão do Windows aberta** (Docker Desktop sobe após o login; a tarefa roda "só quando conectado").
- O backup no OneDrive depende da sincronização do OneDrive para ter cópia fora do PC; com "Arquivos sob demanda", backups antigos podem estar só na nuvem (a restauração baixa ao abrir).
- O `liberar-rede.ps1` não mexe em regras de firewall criadas pelo próprio Docker Desktop; o README orienta conferi-las.
- `npm run test:ops` só roda no Windows com Docker; o teste "sem administrador" do CA-006-07 é pulado em sessão elevada.
- Fora desta spec (no backlog do roadmap): `npm run dev` não sobe o `postgres` e o `DATABASE_URL` aponta para o host `postgres`.

## Histórico
| Data | Mudança |
|---|---|
| 2026-10-30 | Criada no planejamento |
| 2026-10-31 | Q1 e Q2 respondidas (R5 ajustada, R8 incluída); status → Aprovada |
| 2026-10-31 | Plano aprovado (backup automático antes de restaurar; backup diário às 18:00); status → Planejada |
| 2026-10-31 | Tarefas aprovadas (T1–T10); status → Em implementação |
| 2026-11-01 | Verificação real concluída (celular pela rede, reinício em ~1 min); todos os CA verificados; status → Concluída |
