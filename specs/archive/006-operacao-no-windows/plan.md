# Plano — Spec 006 Operação no Windows e acesso na rede local

| Campo | Valor |
|---|---|
| Spec | ./spec.md (status: Aprovada) |
| Status do plano | Aprovado |

## Resumo da abordagem
A spec 006 é **operacional**: não cria tabela, rota nem tela. Entrega quatro scripts PowerShell em `scripts/`,
um ajuste pequeno no `docker-compose.yml`/`.env.example` (se necessário) e um **README reescrito** como manual de
operação. A base já existe desde a 000: `restart: unless-stopped` nos dois contêineres, porta 8080 publicada,
banco fechado na rede interna do Compose e `BACKUP_DIR`/`BACKUP_KEEP_DAYS` no `.env.example`.

| Script | Faz | CA |
|---|---|---|
| `scripts\backup.ps1` | `pg_dump` dentro do contêiner `postgres` → arquivo datado em `BACKUP_DIR`; apaga os com mais de `BACKUP_KEEP_DAYS` | 04 |
| `scripts\restore.ps1 <arquivo>` | Pede confirmação, para o `app`, restaura com `pg_restore --clean`, sobe o `app` | 05 |
| `scripts\liberar-rede.ps1` | Cria/atualiza (sem duplicar) a regra de firewall de entrada TCP `APP_PORT`, só perfil **Privado** | 07 |
| `scripts\agendar-backup.ps1` | Registra/atualiza a tarefa diária no Agendador de Tarefas do usuário atual | 06 (apoio a R5) |

Princípio P8: nada além do que a spec pede. O `agendar-backup.ps1` existe só para tornar o "agendar o backup" do
README um comando repetível em vez de cliques no Agendador.

## Detalhes dos scripts
Convenções comuns:
- Rodam com `powershell -ExecutionPolicy Bypass -File scripts\<nome>.ps1` (Windows PowerShell 5.1, sem instalar nada — D-12).
- Localizam a raiz do projeto por `$PSScriptRoot\..` e chamam `docker compose --project-directory <raiz>`; funcionam
  de qualquer pasta.
- Leem o `.env` da raiz com um parser simples (`CHAVE=valor`, ignora `#`), compartilhado num arquivo
  `scripts\_comum.ps1` carregado com dot-source. Parâmetros opcionais (`-EnvFile`, `-ProjectName`, `-BackupDir`)
  existem para o teste automatizado usar um projeto isolado.
- Arquivos salvos em **UTF-8 com BOM** (o PowerShell 5.1 lê UTF-8 sem BOM como ANSI e quebra os acentos);
  CRLF já garantido pelo `.gitattributes`.
- Erro de qualquer etapa → mensagem em pt-BR e `exit 1` (o Agendador registra a falha).

### backup.ps1
1. Confere que o contêiner `postgres` está rodando.
2. `docker compose exec -T postgres pg_dump -U $POSTGRES_USER -d $POSTGRES_DB -Fc -f /tmp/backup.dump`
   (formato *custom*, já compactado; o `pg_dump` do próprio contêiner garante versão igual à do servidor).
3. `docker compose cp postgres:/tmp/backup.dump <%TEMP%>` e então `Move-Item` para
   `BACKUP_DIR\imposto-pago_AAAA-MM-DD_HHmmss.dump`. A cópia via arquivo evita o pipe de stdout do PowerShell 5.1,
   que corrompe dados binários; gravar no `%TEMP%` e mover evita o OneDrive sincronizar arquivo pela metade.
4. Cria `BACKUP_DIR` se não existir.
5. Remove só arquivos `imposto-pago_*.dump` e `antes-de-restaurar_*.dump` com `LastWriteTime` anterior a hoje − `BACKUP_KEEP_DAYS` (padrão 30).
6. Imprime o caminho do arquivo criado e quantos antigos foram removidos.

### restore.ps1
1. Parâmetro obrigatório `-Arquivo` (posicional); valida que existe.
2. Mostra arquivo, data e tamanho e pede para digitar **RESTAURAR**. Qualquer outra resposta cancela sem mudar nada.
   `-Confirmar` pula a pergunta (uso do teste automatizado).
3. `docker compose stop app` (encerra conexões; só se estiver rodando), copia o arquivo para o contêiner, converte
   com `pg_restore --no-owner -f restore.sql` e aplica com `psql --single-transaction`: primeiro apaga os schemas
   do app e recria o `public`, depois executa o SQL do backup. Assim o banco volta **exatamente** ao estado do
   arquivo (tabelas criadas depois do backup também somem — com `pg_restore --clean` elas ficariam e quebrariam
   as migrações no boot) e, se algo falhar, a transação desfaz tudo. Depois `docker compose start app`.
4. Se a restauração falhar, o banco fica como estava; ainda tenta subir o `app` e sai com erro.
5. **Decidido na aprovação:** antes de restaurar, faz automaticamente um backup do estado atual
   (`BACKUP_DIRantes-de-restaurar_AAAA-MM-DD_HHmmss.dump`), para que uma restauração errada também tenha volta.
   Custo baixo: o banco de uso doméstico tem poucos MB e o dump leva segundos. Segue a mesma retenção de
   `BACKUP_KEEP_DAYS`. Se esse backup falhar, a restauração é cancelada.

### liberar-rede.ps1
1. Verifica se está como administrador; se não, explica como abrir o PowerShell como administrador e sai.
2. Regra com nome fixo `ImpostoPago-TCP-<porta>`: se não existe, `New-NetFirewallRule -Direction Inbound
   -Protocol TCP -LocalPort <APP_PORT> -Profile Private -Action Allow`; se existe, `Set-NetFirewallRule` com os
   mesmos valores. Rodar de novo **não duplica**.
3. Mostra o perfil da rede atual (`Get-NetConnectionProfile`); se for **Público**, avisa e aponta a seção do README.

### agendar-backup.ps1
- `Register-ScheduledTask` (nome `ImpostoPago-Backup`, usuário atual, "só quando conectado" — o Docker Desktop
  só roda com sessão aberta), diário às **18:00** (parâmetro `-Horario`), com **StartWhenAvailable**: se o PC
  estiver desligado ou suspenso no horário, o backup roda assim que ele voltar (coerente com R8).
- Se a tarefa existir, é atualizada (`-Force`). Não exige administrador.

## Impacto no banco
Nenhum. Sem migrações. O dump inclui todos os schemas (inclusive o de controle de migrações do Drizzle), então o
restore volta exatamente ao estado do backup.

## API
Nenhuma rota nova.

## Telas e componentes
Nenhuma.

## Código compartilhado (`packages/shared`)
Nenhum.

## Docker / configuração
- `docker-compose.yml`: já atende R4. Só se mostrar necessário na implementação: nome de projeto fixo
  (`name: imposto-pago`) para os scripts e o Agendador sempre acharem os mesmos contêineres.
- `.env.example`: já tem `BACKUP_DIR` (exemplo OneDrive) e `BACKUP_KEEP_DAYS`. Acrescentar o comentário de que o
  padrão escolhido é uma pasta do OneDrive (Q1).

## README (CA-006-02, CA-006-06)
Reescrever o `README.md` como manual de operação, em pt-BR:
1. Instalar (Docker Desktop com WSL 2 e "iniciar com o Windows", Git, Node só para desenvolvimento).
2. Configurar o `.env` (senha, `BACKUP_DIR` no OneDrive).
3. Subir: `docker compose up -d` e conferir `http://localhost:8080`.
4. Acessar de outro aparelho: `ipconfig`, reserva DHCP no roteador (R3), rede **Privada** — como mudar e por quê
   (CA-006-02) — e `liberar-rede.ps1` como administrador.
5. Backup: rodar à mão, agendar com `agendar-backup.ps1`, onde os arquivos ficam e por quanto tempo.
6. Restaurar: `restore.ps1 <arquivo>` passo a passo.
7. PC desligado ou em suspensão: o app fica fora do ar; o backup perdido roda quando o PC volta (R8).
8. Atualizar a linha de status ("código ainda não iniciado" está desatualizada).

## Dependências novas
Nenhuma. `pg_dump`/`pg_restore` vêm na imagem `postgres:18-alpine`; `NetSecurity` e `ScheduledTasks` são módulos
nativos do Windows. Teste automatizado usa Vitest + `child_process` (já instalados).

## Estratégia de testes
Os scripts falam com Docker, firewall e Agendador do Windows, então parte é verificação manual com roteiro.

| Critério | Tipo de teste | Onde |
|---|---|---|
| CA-006-01 (abre no celular pelo Wi-Fi) | Manual: celular no mesmo Wi-Fi abre `http://<IP>:8080` | roteiro no fechamento |
| CA-006-02 (README: rede Pública → Privada) | Revisão do README | fechamento |
| CA-006-03 (volta em até 2 min após reiniciar) | Manual: reiniciar o PC, cronometrar até `/api/health` responder | roteiro no fechamento |
| CA-006-04 (backup datado + remoção > 30 dias) | **Integração automatizada**: projeto Compose isolado (`-p imposto-pago-ops-test`), `BACKUP_DIR` temporário com um `.dump` antigo forjado (data alterada) e um arquivo de outro nome; roda `backup.ps1`; confere arquivo novo, antigo removido e o outro intacto | `scripts/test/backup-restore.test.ts` — cita `CA-006-04` |
| CA-006-05 (restaurar volta os dados) | **Integração automatizada**: no mesmo projeto, grava um marcador no banco, faz backup, altera o marcador, roda `restore.ps1 -Confirmar`, confere o valor original; e confere que responder outra coisa que não "RESTAURAR" não muda nada | mesmo arquivo — cita `CA-006-05` |
| CA-006-06 (README cobre os 6 tópicos) | Revisão do README com checklist | fechamento |
| CA-006-07 (firewall só Privado, sem duplicar) | Manual como administrador: rodar 2x e conferir com `Get-NetFirewallRule -DisplayName ImpostoPago*` (1 regra, perfil Private) | roteiro no fechamento |

- Os testes de scripts **só rodam no Windows com Docker no ar** e são lentos; ficam num comando próprio,
  `npm run test:ops` (projeto Vitest separado), fora do `npm test`.
- O teste usa banco descartável e `.env` de teste próprio; nunca toca o projeto/volume real.

## Riscos e alternativas descartadas
- **R1 — Pipe binário no PowerShell 5.1:** `pg_dump > arquivo` via PowerShell corrompe o dump. Mitigado gerando o
  arquivo dentro do contêiner e copiando com `docker compose cp`.
- **R2 — OneDrive:** pode sincronizar arquivo incompleto (mitigado: grava no `%TEMP%` e move) e, com "Arquivos sob
  demanda", deixar backups antigos só na nuvem — a retenção usa a data de modificação e continua funcionando; o
  restore baixa o arquivo ao abrir. Os dados financeiros passam a ter cópia na nuvem da conta Microsoft: é escolha
  do usuário (Q1) e não fere P3, porque o app em si não faz chamada externa.
- **R3 — Docker Desktop e firewall:** a instalação do Docker Desktop pode criar regras próprias (inclusive no perfil
  Público). O README orienta conferir e, se existirem, restringi-las; o script não mexe em regras que não criou.
- **R4 — Docker Desktop só sobe após login:** coerente com CA-006-03 ("quando faço login"). Sem login, o app
  fica fora do ar — consequência de D-10.
- **R5 — Restauração sobre banco em uso:** parar o `app` antes evita conexões abertas durante a restauração.
- **R6 — Acentos nos scripts:** UTF-8 com BOM obrigatório (PowerShell 5.1).
- **Fora desta spec (anotado):** `npm run dev` não sobe o `postgres` e o `DATABASE_URL` aponta para o host
  `postgres`, que só existe dentro do Docker. É do ambiente de desenvolvimento, não da operação; sugerido corrigir
  num ajuste separado.
- **Descartado:** backup como contêiner extra com cron (some se o Docker estiver parado e esconde falhas do
  Agendador); `pg_dumpall` (traz papéis/senhas, desnecessário); backup em nuvem por API (fora de escopo na spec);
  Pester para testar os scripts (versão nativa do Windows é antiga; Vitest já está no projeto).

## Atualizações de contexto ao fechar
- [x] docs/modelo-de-dados.md (sem mudança — confirmado)
- [x] docs/arquitetura.md (seções "Rede local" e "Backup": nomes reais dos scripts, tarefa agendada, horário, formato `.dump`)
- [x] docs/decisoes.md (decisões do backup: formato custom, 18:00 + StartWhenAvailable, OneDrive como padrão, backup automático antes de restaurar)
- [x] CLAUDE.md (Comandos: backup, restore, liberar-rede, agendar-backup, `npm run test:ops`)
- [x] README.md (manual de operação)
- [x] docs/roadmap.md (006 → Concluída)
