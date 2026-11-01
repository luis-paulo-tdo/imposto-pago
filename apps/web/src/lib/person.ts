/**
 * Pessoa escolhida neste aparelho (spec 001, R1). Fica no `localStorage`;
 * não é mecanismo de segurança. Se o navegador não deixar gravar (aba
 * privada, armazenamento bloqueado), a escolha vale só enquanto a página
 * estiver aberta.
 */
export const PERSON_STORAGE_KEY = "imposto-pago.person-id";

let memoryFallback: string | null = null;

export function loadPersonId(): string | null {
  try {
    return window.localStorage.getItem(PERSON_STORAGE_KEY) ?? memoryFallback;
  } catch {
    return memoryFallback;
  }
}

export function savePersonId(id: string): void {
  memoryFallback = id;
  try {
    window.localStorage.setItem(PERSON_STORAGE_KEY, id);
  } catch {
    // Sem armazenamento: fica só na memória.
  }
}

export function clearPersonId(): void {
  memoryFallback = null;
  try {
    window.localStorage.removeItem(PERSON_STORAGE_KEY);
  } catch {
    // Nada a limpar.
  }
}
