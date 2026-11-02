import type { Person } from "@imposto-pago/shared";
import { createContext, useContext, type ReactNode } from "react";

interface CurrentPersonValue {
  /** Pessoa que está usando o app neste aparelho (spec 001). */
  person: Person;
  /** Todas as pessoas da casa (para "quem pagou" e para mostrar nomes nas listas). */
  people: Person[];
}

const Context = createContext<CurrentPersonValue | null>(null);

export function CurrentPersonProvider({
  value,
  children,
}: {
  value: CurrentPersonValue;
  children: ReactNode;
}) {
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** Pessoa atual e pessoas da casa; só existe depois da tela "Quem está usando?". */
export function useCurrentPersonContext(): CurrentPersonValue {
  const value = useContext(Context);
  if (!value) {
    throw new Error("useCurrentPersonContext fora do CurrentPersonProvider");
  }
  return value;
}
