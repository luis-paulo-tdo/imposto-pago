# Escopo — protótipo v0.1 (uso doméstico)

## Objetivo
Permitir que os usuários registrem manualmente o que pagou e veja, em qualquer período,
o total gasto e o total que virou imposto — embutido nas compras e pago diretamente.

## Usuários
- 2 usuários, dentro de uma mesma "casa" (household).
- **Sem login e sem senha** (D-04): cada aparelho escolhe "quem está usando".
- Cada lançamento guarda **quem pagou** e **quem registrou**.
- Servidor: o computador Windows do usuário (D-10).

> O detalhamento de cada funcionalidade, com critérios de aceite, está em `specs/`.
> Este documento dá a visão geral; em caso de diferença, vale a spec.

## Funcionalidades da v0.1

### 1. Lançar compra (nota, cupom ou recibo)
Campos:
| Campo | Obrigatório | Observação |
|---|---|---|
| Data da compra | sim | |
| Estabelecimento | sim | texto livre; sugerir nomes já usados |
| CNPJ do estabelecimento | não | validar dígitos se preenchido |
| Tipo de documento | sim | NFC-e, NF-e, NFS-e, cupom antigo, recibo, sem documento |
| Chave de acesso (44 dígitos) | não | evita duplicidade; validar dígito verificador |
| Valor total pago | sim | |
| Tributos totais informados | não | o "Valor aprox. dos tributos" da nota |
| Tributos federais / estaduais / municipais | não | muitas notas trazem essa divisão |
| Origem do valor de tributos | sim | "informado na nota", "consultado por mim", "não sei" |
| Categoria | sim | Mercado, Farmácia, Combustível, Restaurante, Vestuário, Serviços, Contas de consumo, Outros (criar, renomear e apagar sem uso; "Outros" fixa — spec 005) |
| Quem pagou | sim | |
| Observações | não | |

Regra: se federal + estadual + municipal forem preenchidos, o total de tributos é a soma deles;
se só o total for preenchido, as esferas ficam vazias.

### 2. Lançar tributo direto (guia, boleto, retenção)
| Campo | Obrigatório | Observação |
|---|---|---|
| Tipo de tributo | sim | IRPF (quota/saldo), IRPF carnê-leão, IR ganho de capital, IR bolsa, IRRF retido, INSS, IRPJ, CSLL, PIS, COFINS, DAS (Simples/MEI), IPVA, IPTU, ITBI, ITCMD, Licenciamento/taxas, Outro |
| Esfera | sim | federal / estadual / municipal (preencher automaticamente pelo tipo, editável) |
| Forma/documento | sim | DARF, DAS, GPS, DAE, DAM, boleto, carnê, débito automático, retido na fonte |
| Código de receita | não | ex.: 0211, 4600, 6015 |
| Competência / período de apuração | não | mês/ano |
| Data de pagamento | sim | é a data usada nos relatórios |
| Valor principal | sim | |
| Multa | não | padrão 0 |
| Juros | não | padrão 0 |
| Descrição | não | ex.: "IPVA carro — 2ª parcela" |
| Quem pagou | sim | |

### 3. Listas
- Lista de compras e lista de tributos diretos, com filtro por período, pessoa, categoria/tipo e busca por texto.
- Editar e excluir (exclusão lógica, com confirmação).

### 4. Painel por período
Seletor: mês atual, mês anterior, ano atual, ano anterior, intervalo personalizado.
Indicadores:
- Total gasto em compras
- Impostos embutidos nas compras
- Impostos diretos pagos (principal) + multas e juros à parte
- **Total de impostos no período**
- **Carga sobre o consumo** = impostos embutidos ÷ total gasto
- Divisão por esfera (federal, estadual, municipal)
- Evolução mês a mês (gasto × impostos)
- Por pessoa, por categoria, por tipo de tributo
- Aviso de qualidade: "X compras sem valor de tributo informado"

### 5. Exportar
- CSV das compras e dos tributos diretos do período (para planilha ou declaração de IR).

## Fora da v0.1 (já previsto, não construir agora)
- Login e senha
- Leitura de QR Code pela câmera / consulta automática na SEFAZ
- Importação de XML de NF-e/NFC-e
- Itens individuais de cada nota
- OCR ou IA para ler fotos de recibos
- Acesso fora de casa (VPN) e HTTPS
- Várias famílias, planos, cobrança (SaaS)
- Aplicativo nativo

## Critério de pronto da v0.1
Os dois usuários conseguem, de computadores ou celulares da rede de casa,
lançar compras e tributos e ver o painel de qualquer período, com backup diário funcionando.
