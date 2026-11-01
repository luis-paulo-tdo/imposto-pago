import type { Person } from "@imposto-pago/shared";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { fetchPeople } from "./api";
import { clearPersonId, loadPersonId, savePersonId } from "./person";

export type CurrentPersonState =
  | { status: "loading" }
  | { status: "error"; retry: () => void }
  | {
      status: "ready";
      people: Person[];
      /** Pessoa atual; `null` → mostrar a tela "Quem está usando?". */
      person: Person | null;
      choose: (id: string) => void;
    };

/**
 * Cruza a pessoa guardada no aparelho com `GET /api/people`. Se ela não existe
 * mais (ou foi desativada), limpa a escolha e volta para a tela de escolha (CA-001-05).
 */
export function useCurrentPerson(): CurrentPersonState {
  const [personId, setPersonId] = useState<string | null>(() => loadPersonId());
  const people = useQuery({ queryKey: ["people"], queryFn: fetchPeople });

  const person = people.data?.find((p) => p.id === personId) ?? null;
  const stale = people.isSuccess && personId !== null && person === null;

  useEffect(() => {
    if (stale) {
      clearPersonId();
      setPersonId(null);
    }
  }, [stale]);

  const choose = useCallback((id: string) => {
    savePersonId(id);
    setPersonId(id);
  }, []);

  if (people.isPending) {
    return { status: "loading" };
  }
  if (people.isError) {
    return { status: "error", retry: () => void people.refetch() };
  }
  return { status: "ready", people: people.data, person, choose };
}
