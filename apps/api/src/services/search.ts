/**
 * Padrão de busca por texto com ILIKE: o texto é literal — `%`, `_` e `\` são escapados
 * com `\` (o caractere de escape padrão do Postgres).
 */
export function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
}
