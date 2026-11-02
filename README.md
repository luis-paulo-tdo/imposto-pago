# Imposto Pago

Registro doméstico de compras e tributos para saber quanto do que pagamos virou imposto.
Roda no computador Windows de casa e é acessado pela rede local.

> Status: **em desenvolvimento.** O andamento de cada funcionalidade está em `docs/roadmap.md`.
> Para desenvolver, comece por `PRIMEIROS-PASSOS.md`.

## Como o projeto é organizado
- `specs/` — **Spec-Driven Development**: cada funcionalidade tem spec (o quê), plano (como) e tarefas.
- `docs/` — contexto global, mantido atualizado ao fechar cada spec.
- `scripts/` — scripts de operação em PowerShell (backup, restauração, rede, agendamento).
- `CLAUDE.md` — instruções que o Claude Code lê automaticamente.
- `.claude/commands/` — comandos `/spec-*` do fluxo.

---

# Manual de operação

Todos os comandos abaixo são para o **PowerShell**, rodados na pasta do projeto.

## 1. Instalar
1. **Docker Desktop** com o backend **WSL 2** (o instalador oferece).
   Em *Settings → General*, marque **"Start Docker Desktop when you sign in to your computer"**:
   é isso que faz o app voltar sozinho depois de reiniciar o PC.
2. **Git for Windows**, para baixar e atualizar o projeto.
3. **Node.js LTS** só é necessário para desenvolver; para usar o app, basta o Docker.

## 2. Configurar
```powershell
Copy-Item .env.example .env
notepad .env
```
- Troque `POSTGRES_PASSWORD` **e** a mesma senha dentro de `DATABASE_URL`.
  **Faça isso antes do primeiro `docker compose up -d`:** o Postgres só usa essa senha quando o banco
  é criado pela primeira vez. Trocar depois, só no `.env`, faz o app deixar de conectar. Se o banco
  ainda não tem dados reais, troque a senha nas duas linhas e recrie o banco com
  `docker compose down -v` seguido de `docker compose up -d` (**`-v` apaga todos os dados**).
  Se já houver dados, faça um backup antes e peça ajuda para trocar a senha dentro do banco.
- `BACKUP_DIR`: pasta onde os backups diários ficam. O padrão é uma pasta do **OneDrive**
  (ex.: `C:\Users\<seu-usuário>\OneDrive\Backups\imposto-pago`), para que exista uma cópia fora do PC.
- `BACKUP_KEEP_DAYS`: por quantos dias os backups são mantidos (padrão 30).

## 3. Subir o app
```powershell
docker compose up -d
```
Abra **http://localhost:8080** no navegador do próprio PC. Os contêineres estão configurados para
voltar sozinhos (`restart: unless-stopped`): depois de reiniciar o PC e entrar no Windows, o app
volta a responder em cerca de 1 a 2 minutos, sem fazer nada.

### Cadastrar as pessoas da casa (uma vez)
Com o app no ar, rode o cadastro inicial **dentro do contêiner** (o banco não fica exposto fora do Docker):
```powershell
docker compose exec app node dist/db/seed-cli.js
```
Ele cria a casa e as categorias padrão e pergunta o nome das duas pessoas que vão usar o app.
Os nomes ficam só no banco deste PC. Sem terminal interativo, passe os nomes direto:
`docker compose exec -T app node dist/db/seed-cli.js --pessoa "Nome 1" --pessoa "Nome 2"`.

- **Rodar de novo não duplica nada:** se as pessoas já existem, ele não pergunta os nomes nem os
  altera; só completa alguma categoria padrão que esteja faltando.
- **Quem está usando:** ao abrir o app num aparelho pela primeira vez, toque no seu nome. O aparelho
  lembra a escolha (não é senha: qualquer pessoa da casa pode trocar). Para trocar, toque no nome no
  topo da tela e escolha a outra pessoa.

## 4. Acessar de outro aparelho (celular, notebook)
`localhost` sempre aponta para o próprio aparelho; nos outros, use o **IP do PC**.

1. **Descubra o IP do PC:** rode `ipconfig` e anote o *Endereço IPv4* do Wi-Fi ou da rede cabeada
   (ex.: `192.168.0.50`). No celular, conectado ao **mesmo Wi-Fi**, abra `http://192.168.0.50:8080`.
2. **Fixe o IP no roteador:** na página de configuração do roteador, procure *Reserva de DHCP*
   (ou *IP fixo / Address Reservation*) e reserve o IP atual para este PC. Sem isso, o IP pode mudar
   e o endereço salvo no celular para de funcionar.
3. **Deixe a rede como Privada no Windows.**
   - Windows 11: *Configurações → Rede e Internet → Wi-Fi (ou Ethernet) → propriedades da rede →
     Tipo de perfil de rede → **Rede privada***.
   - Windows 10: *Configurações → Rede e Internet → Status → Propriedades → **Privada***.

   **Por quê:** no perfil *Pública* o Windows bloqueia conexões vindas de outros aparelhos, para
   proteger o PC em redes de café, hotel ou aeroporto. A liberação do app vale **só** no perfil
   *Privada*: em casa os outros aparelhos acessam; numa rede pública, o app continua fechado.
4. **Libere a porta no firewall** (uma vez só). Abra o PowerShell **como administrador**
   (menu Iniciar → "Windows PowerShell" → botão direito → *Executar como administrador*) e rode:
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\liberar-rede.ps1
   ```
   O script cria a regra `ImpostoPago-TCP-8080` só para a rede Privada. Rodar de novo não duplica a regra.
   Se você mudar `APP_PORT` no `.env`, rode o script de novo.

Nenhuma porta é aberta no roteador: o app **não** fica acessível pela internet.

**Regras do próprio Docker Desktop.** A instalação do Docker Desktop pode criar regras de firewall
que valem também na rede Pública. O `liberar-rede.ps1` avisa quando encontra alguma. Para conferir:
```powershell
Get-NetFirewallRule -DisplayName '*Docker*' | Where-Object { $_.Enabled -eq 'True' -and $_.Direction -eq 'Inbound' } | Format-Table DisplayName, Profile, Action
```
Se aparecer `Public` ou `Any` em *Profile*, abra `wf.msc` → *Regras de Entrada* → a regra →
*Propriedades → Avançado* e desmarque **Público**.

## 5. Backup
Cada backup é um arquivo `imposto-pago_AAAA-MM-DD_HHmmss.dump` em `BACKUP_DIR`.
Backups com mais de `BACKUP_KEEP_DAYS` dias são apagados automaticamente; outros arquivos da pasta
não são tocados.

- **Fazer um backup agora:**
  ```powershell
  powershell -ExecutionPolicy Bypass -File scripts\backup.ps1
  ```
- **Agendar o backup diário** (uma vez só; não precisa de administrador):
  ```powershell
  powershell -ExecutionPolicy Bypass -File scripts\agendar-backup.ps1
  ```
  Cria a tarefa `ImpostoPago-Backup` no Agendador de Tarefas, todo dia às **18:00**. Para outro
  horário: `... agendar-backup.ps1 -Horario 21:30`. Rodar de novo só atualiza a tarefa.
  Para conferir: abra o *Agendador de Tarefas* e procure `ImpostoPago-Backup` (dá para clicar em
  *Executar* para testar na hora).

O backup precisa do Docker Desktop aberto. A tarefa roda só com o usuário conectado ao Windows.

## 6. Restaurar um backup
```powershell
powershell -ExecutionPolicy Bypass -File scripts\restore.ps1 "C:\Users\<seu-usuário>\OneDrive\Backups\imposto-pago\imposto-pago_2026-10-31_180000.dump"
```
1. O script mostra o arquivo, a data e o tamanho e pede para digitar **RESTAURAR**. Qualquer outra
   resposta cancela sem mudar nada.
2. Antes de sobrescrever, ele salva o estado atual em `antes-de-restaurar_AAAA-MM-DD_HHmmss.dump`
   na mesma pasta. Se a restauração tiver sido um engano, restaure esse arquivo.
3. O app é parado, o banco volta **exatamente** ao estado do backup e o app sobe de novo.
   Se algo der errado no meio, o banco fica como estava.

Com o OneDrive configurado para "arquivos sob demanda", backups antigos podem estar só na nuvem;
o Windows baixa o arquivo quando o script o abre (precisa de internet nesse momento).

## 7. PC desligado ou em suspensão
O servidor é o próprio PC: com ele **desligado ou em suspensão, o app fica fora do ar** para todos
os aparelhos. Isso é esperado. Ao ligar o PC e entrar no Windows, o app volta sozinho.
Se o horário do backup passar com o PC desligado ou em suspensão, o backup roda assim que o PC voltar.

O app depende da **sua sessão do Windows aberta** (o Docker Desktop roda dentro dela):

| No PC | App no ar para os outros aparelhos? |
|---|---|
| Bloquear a tela (**Windows + L**) | Sim — até o PC suspender sozinho |
| Trocar de usuário | Sim — a sua sessão continua aberta em segundo plano |
| Desligar só a tela | Sim |
| Sair (logoff) | **Não** — o Docker Desktop fecha junto |
| Suspender ou hibernar | **Não** |
| Desligar | **Não** — volta cerca de 1 minuto depois de entrar no Windows |

Bloquear a tela **não** impede a suspensão automática: o Windows conta o tempo sem uso **do PC**, e usar
o app pelo celular não conta. Com o padrão de fábrica (suspender após alguns minutos), o app sai do ar
pouco depois de ninguém mexer no PC.

**Recomendação para deixar o app disponível com o PC bloqueado:** ao sair de perto, use **Windows + L**
e deixe a suspensão **na tomada** em **Nunca**:
*Configurações → Sistema → Energia (e bateria) → Tela, suspensão e hibernação →* "Quando conectado,
colocar meu dispositivo em suspensão após" → **Nunca**. A tela pode continuar desligando sozinha; isso
não derruba o app. O custo é o PC gastar mais energia ligado o tempo todo. O app não muda essa
configuração por conta própria — é uma escolha de vocês (spec 006, R8).
