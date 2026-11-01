import { useCurrentPerson } from "./lib/useCurrentPerson";
import { ChoosePerson } from "./pages/ChoosePerson";
import { Home } from "./pages/Home";

export function App() {
  const state = useCurrentPerson();

  if (state.status === "loading") {
    return <p className="p-6 text-slate-600">Carregando…</p>;
  }

  if (state.status === "error") {
    return (
      <main className="mx-auto max-w-md p-6">
        <p className="text-slate-700">Não foi possível carregar as pessoas da casa.</p>
        <button
          type="button"
          onClick={state.retry}
          className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-slate-900"
        >
          Tentar de novo
        </button>
      </main>
    );
  }

  if (!state.person) {
    return <ChoosePerson people={state.people} onChoose={state.choose} />;
  }

  return (
    <>
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <span className="font-semibold text-slate-900">Imposto Pago</span>
        <span data-testid="current-person" className="text-slate-700">
          {state.person.name}
        </span>
      </header>
      <Home />
    </>
  );
}
