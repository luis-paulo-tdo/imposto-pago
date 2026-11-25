# Spec 005 — Categorias e exportação

| Campo | Valor |
|---|---|
| Status | Aprovada |
| Depende de | 002, 003 |
| Última atualização | 2026-11-25 |

## Objetivo
Ajustar as categorias ao jeito da casa e levar os dados para planilha ou para a declaração de IR.

## Histórias de usuário
- **H1.** Quero criar, renomear e arquivar categorias.
- **H2.** Quero baixar as compras e os tributos de um período em CSV que abra certo no Excel.

## Regras de negócio
- **R1.** Nome de categoria único na casa (sem diferenciar maiúsculas).
- **R2.** Categoria em uso não é apagada, só arquivada; arquivada não aparece no formulário, mas continua nos lançamentos antigos e nos relatórios.
- **R3.** CSV: separador `;`, decimal com vírgula, datas `dd/mm/aaaa`, UTF-8 com BOM, cabeçalho em português.
- **R4.** O CSV respeita o período e os filtros da lista de onde foi gerado.

## Critérios de aceite
- **CA-005-01** — Dado a categoria "Mercado" existente, quando tento criar "mercado", então vejo "Categoria já existe".
- **CA-005-02** — Dado uma categoria com compras, quando arquivo, então ela some do formulário e as compras antigas continuam exibindo o nome.
- **CA-005-03** — Dado a lista de compras de outubro/2026, quando exporto, então o arquivo abre no Excel com acentos corretos e valores como `1.234,56`.
- **CA-005-04** — Dado a lista de tributos filtrada por tipo "IPVA", quando exporto, então o CSV contém só os IPVA do período, com principal, multa, juros e total.

## Fora de escopo
- Importação de CSV, exportação em PDF ou Excel nativo.

## Perguntas em aberto
- [x] **Q1.** A lista inicial de categorias está boa? (Mercado, Farmácia, Combustível, Restaurante, Vestuário, Serviços, Contas de consumo, Outros) — **Resposta (25/11/2026):** sim, a lista fica como está.

## Notas de implementação

## Histórico
| Data | Mudança |
|---|---|
| 2026-10-30 | Criada no planejamento |
| 2026-11-25 | Q1 respondida (lista de categorias mantida); aprovada pelo usuário; status → Aprovada |
