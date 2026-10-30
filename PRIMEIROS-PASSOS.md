# Primeiros passos (Windows + Claude Code)

## 1. Instalar no seu computador
Todos gratuitos para uso pessoal:
- **Git for Windows**
- **Docker Desktop**, usando o backend WSL 2 (o instalador oferece). Em Configurações, marque
  "Start Docker Desktop when you sign in". Alternativa sem restrição de licença: Podman Desktop.
- **Node.js LTS** (instalador oficial ou `winget install OpenJS.NodeJS.LTS`)
- **Claude Code**, seguindo a documentação oficial

## 2. Colocar o projeto no lugar
Descompacte `imposto-pago` numa pasta sem espaços no caminho, ex.: `C:\projetos\imposto-pago`.
No PowerShell:
```powershell
cd C:\projetos\imposto-pago
git init
git add .
git commit -m "Planejamento inicial (specs)"
claude
```
O Claude Code lê o `CLAUDE.md` sozinho e passa a reconhecer os comandos `/spec-*`.

## 3. Revisar as specs
Comece por `specs/README.md` (como o fluxo funciona) e `specs/constitution.md` (regras gerais).
Depois leia as specs na ordem do `docs/roadmap.md` e responda as **Perguntas em aberto** de cada uma.
Quando concordar com uma spec, mude o Status dela para **Aprovada**.

Comece aprovando só a **000 — Fundação** e a **006 — Operação no Windows**; as outras você revisa enquanto elas são construídas.

## 4. Ciclo de cada spec no Claude Code
```
/spec-status                 → onde estamos e qual o próximo passo
/spec-planejar 000           → gera o plano; você aprova
/spec-tarefas 000            → gera a lista de tarefas; você aprova
/spec-implementar 000        → implementa, testa e faz commits
/spec-fechar 000             → confere critérios e atualiza o contexto
```
Ideia nova no meio do caminho? `/spec-nova <descrição>` em vez de pedir direto o código.

## 5. Dicas
- Use o modo de planejamento do Claude Code antes de etapas grandes.
- Uma spec por vez. Se algo fugir do escopo, peça para ir para o backlog do roadmap.
- A partir da spec 006, teste no celular da sua esposa: `http://IP-DO-SEU-PC:8080`.
- Faça um `git push` para um repositório privado (GitHub, GitLab etc.) de vez em quando: é o backup do código.
