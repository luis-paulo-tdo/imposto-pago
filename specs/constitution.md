# Constituição do projeto

Princípios que valem para **todas** as specs. Uma spec não pode contrariá-los;
mudar um princípio exige registro em `docs/decisoes.md` e aprovação explícita do usuário.

## P1 — Licenças permissivas
Somente dependências MIT, Apache-2.0, BSD-2/3, ISC, 0BSD ou PostgreSQL License.
Proibido: AGPL, GPL em código embutido, SSPL, BSL, Commons Clause, "source available".
Toda dependência nova é registrada em `docs/decisoes.md` com licença e motivo.

## P2 — Versões estáveis
Somente versões estáveis/LTS vigentes. Nada de beta, RC, canary ou nightly. Versões fixadas em `docs/decisoes.md`.

## P3 — Local e offline
Nenhuma chamada a serviços externos, telemetria, CDN ou fonte remota. Depois de instalado, funciona sem internet.

## P4 — O app registra, não estima
Nesta versão o app nunca busca nem calcula impostos por conta própria. Só registra e soma o que o usuário digita.

## P5 — Dinheiro e datas
- Dinheiro em centavos inteiros. Nunca ponto flutuante.
- "Não informado" (nulo) é diferente de zero e é tratado à parte nos totais.
- Datas no banco em `date`/`timestamptz` (UTC); na tela `dd/mm/aaaa`, fuso `America/Sao_Paulo`.
- Relatórios em regime de caixa: compra pela data da compra, tributo pela data de pagamento.

## P6 — Idioma
Interface em português do Brasil. Código, tabelas e variáveis em inglês.

## P7 — Dados preservados
Exclusão sempre lógica e com confirmação. Mudança de banco só por migração versionada. Backup diário.

## P8 — Pronto para crescer, sem antecipar
`household_id` em todas as tabelas (futuro multi-família). Fora isso, nada de recurso "para o futuro" sem spec.

## P9 — Qualidade
TypeScript strict. Regras de cálculo com testes unitários. Cada critério de aceite coberto por teste quando possível.
Telas usáveis em celular (largura 360 px) e desktop.
