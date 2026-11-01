# Tarefas — Spec 006 Operação no Windows e acesso na rede local

Regras: tarefas pequenas (até ~1 hora), em ordem de execução, cada uma termina com testes passando.
Marque `[x]` ao concluir. Cite os critérios cobertos.

- [x] **T1.** `scripts\_comum.ps1` (UTF-8 com BOM): localizar a raiz por `$PSScriptRoot\..`, ler o `.env` (`CHAVE=valor`, ignora `#` e linhas vazias), montar a chamada `docker compose --project-directory <raiz>` aceitando `-EnvFile`/`-ProjectName`, mensagens de erro em pt-BR com `exit 1`. Conferir com `git check-attr` que `.ps1` sai com CRLF. Se necessário, fixar `name: imposto-pago` no `docker-compose.yml`. — apoio a CA-006-04, CA-006-05, CA-006-07
- [x] **T2.** Infra de teste dos scripts: projeto Vitest `ops` (`scripts/vitest.config.ts`, fora do `npm test`) e script `npm run test:ops`. `globalSetup` sobe um Compose isolado só com `postgres` (`-p imposto-pago-ops-test`, `.env` de teste próprio) e o derruba com o volume ao final. Um teste de fumaça chama `_comum.ps1` e lê o `.env` de teste. — apoio a CA-006-04, CA-006-05
- [x] **T3.** `scripts\backup.ps1`: `pg_dump -Fc` dentro do contêiner → `docker compose cp` para `%TEMP%` → `Move-Item` para `BACKUP_DIR\imposto-pago_AAAA-MM-DD_HHmmss.dump`; cria a pasta se faltar; imprime o caminho. Teste: arquivo criado, nome datado, `pg_restore --list` aceita o arquivo. — cobre: CA-006-04
- [x] **T4.** Retenção no `backup.ps1`: apagar só `imposto-pago_*.dump` e `antes-de-restaurar_*.dump` mais antigos que `BACKUP_KEEP_DAYS` (padrão 30); informar quantos removeu. Teste: um `.dump` com data forjada de 31 dias é removido; um de 29 dias e um arquivo de outro nome ficam intactos. — cobre: CA-006-04
- [x] **T5.** `scripts\restore.ps1 <arquivo>`: valida o arquivo, mostra nome/data/tamanho, pede **RESTAURAR** (`-Confirmar` pula). Ao confirmar: backup `antes-de-restaurar_*.dump` (falhou → cancela), `stop app`, `pg_restore --clean --if-exists --no-owner`, `start app` (mesmo se o restore falhar, com `exit 1`). Teste: marcador gravado → backup → marcador alterado → restore → valor original de volta; o `antes-de-restaurar_*` existe. Teste: resposta diferente de "RESTAURAR" cancela sem mudar o banco. — cobre: CA-006-05
- [x] **T6.** `scripts\liberar-rede.ps1`: checa administrador (senão orienta e sai); regra `ImpostoPago-TCP-<APP_PORT>` de entrada TCP só no perfil Privado, criada com `New-NetFirewallRule` ou atualizada com `Set-NetFirewallRule`; avisa se a rede atual está como Pública. Verificação manual como administrador: rodar 2x → `Get-NetFirewallRule -DisplayName ImpostoPago*` mostra 1 regra, perfil Private. — cobre: CA-006-07
- [x] **T7.** `scripts\agendar-backup.ps1`: `Register-ScheduledTask -Force` da tarefa `ImpostoPago-Backup` (usuário atual, só quando conectado), diária às 18:00 (`-Horario`), com StartWhenAvailable, chamando `powershell -ExecutionPolicy Bypass -File <raiz>\scripts\backup.ps1`. Teste automatizado com tarefa de teste: rodar 2x → 1 tarefa às 18:00 com StartWhenAvailable; executar a tarefa gera um backup. — cobre: CA-006-04 (backup agendado, R5)
- [x] **T8.** `.env.example`: comentário dizendo que o padrão é uma pasta do OneDrive (Q1). `README.md` reescrito como manual de operação: instalar (Docker Desktop com WSL 2 e "iniciar com o Windows"), configurar `.env`, subir, acessar de outro aparelho (`ipconfig`, reserva DHCP, rede Pública → Privada e por quê, `liberar-rede.ps1`, conferir regras criadas pelo próprio Docker Desktop), backup (manual e agendado), restaurar, PC desligado/em suspensão (R8), status atualizado. — cobre: CA-006-02, CA-006-06
- [ ] **T9.** Verificação real no PC (roteiro manual): `liberar-rede.ps1` + `docker compose up -d`, abrir `http://<IP>:8080` no celular pelo Wi-Fi; reiniciar o PC, fazer login e cronometrar até `/api/health` responder (≤ 2 min); um backup e uma restauração no projeto real com a pasta do OneDrive. — cobre: CA-006-01, CA-006-03, CA-006-04, CA-006-05
  - Progresso: backup/restauração reais e agendamento ✔ (31/10/2026); celular pela rede ✔ (01/11/2026); falta reiniciar o PC e cronometrar `/api/health` (CA-006-03).
- [ ] **T10.** Fechamento: `CLAUDE.md` (Comandos: backup, restore, liberar-rede, agendar-backup, `npm run test:ops`), `docs/arquitetura.md` (rede e backup reais), `docs/decisoes.md` (formato custom, 18:00 + StartWhenAvailable, OneDrive padrão, backup antes de restaurar), `docs/roadmap.md`. — apoio ao fechamento (sem CA próprio)

## Verificação final
- [ ] Todos os critérios de aceite conferidos (lista abaixo)
- [ ] `npm test` passando (sem regressão)
- [ ] `npm run test:ops` passando
- [ ] Testado no navegador do PC e no celular pela rede local

| Critério | Verificado | Como |
|---|---|---|
| CA-006-01 | [x] | Celular no mesmo Wi-Fi abre `http://<IP>:8080` — T6, T9 (verificado em 01/11/2026) |
| CA-006-02 | [ ] | README explica rede Pública → Privada e o motivo — T8 |
| CA-006-03 | [ ] | Reinício + login: `/api/health` responde em ≤ 2 min sem ação manual — T9 |
| CA-006-04 | [ ] | Teste `test:ops` (arquivo datado + retenção de 30 dias) e backup real/agendado — T3, T4, T7, T9 |
| CA-006-05 | [ ] | Teste `test:ops` (restaura marcador; cancelamento não altera) e restauração real — T5, T9 |
| CA-006-06 | [ ] | README cobre instalar, subir, acessar, agendar, restaurar e PC desligado/suspenso — T8 |
| CA-006-07 | [ ] | Rodar `liberar-rede.ps1` 2x como admin → 1 regra, só perfil Privado — T6 |
