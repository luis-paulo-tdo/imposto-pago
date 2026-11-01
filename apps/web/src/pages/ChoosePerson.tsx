import type { Person } from "@imposto-pago/shared";

interface Props {
  people: Person[];
  onChoose: (id: string) => void;
}

/**
 * Tela "Quem está usando?" (spec 001, CA-001-01): só as pessoas da casa.
 * "Casa (conjunto)" nunca aparece aqui (CA-001-07) — é opção de "quem pagou", não uma pessoa.
 */
export function ChoosePerson({ people, onChoose }: Props) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center p-6">
      <h1 className="text-center text-2xl font-bold text-slate-900">Quem está usando?</h1>
      {people.length === 0 ? (
        <p className="mt-6 text-center text-slate-700">
          Nenhuma pessoa cadastrada. Rode o cadastro inicial (veja o README).
        </p>
      ) : (
        <ul className="mt-8 flex flex-col gap-4">
          {people.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onChoose(p.id)}
                className="w-full rounded-xl border border-slate-300 bg-white px-6 py-5 text-xl font-medium text-slate-900 shadow-sm hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 active:bg-slate-100"
              >
                {p.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
