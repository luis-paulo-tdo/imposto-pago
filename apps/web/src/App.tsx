import { Navigate, Route, Routes } from "react-router";
import { Header } from "./components/Header";
import { CurrentPersonProvider } from "./lib/currentPerson";
import { useCurrentPerson } from "./lib/useCurrentPerson";
import { Categories } from "./pages/Categories";
import { ChoosePerson } from "./pages/ChoosePerson";
import { DirectTaxForm } from "./pages/DirectTaxForm";
import { DirectTaxList } from "./pages/DirectTaxList";
import { Dashboard } from "./pages/Dashboard";
import { PurchaseForm } from "./pages/PurchaseForm";
import { PurchaseList } from "./pages/PurchaseList";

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
    <CurrentPersonProvider value={{ person: state.person, people: state.people }}>
      <Header person={state.person} people={state.people} onChoose={state.choose} />
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/compras" element={<PurchaseList />} />
        <Route path="/compras/nova" element={<PurchaseForm />} />
        <Route path="/compras/:id" element={<PurchaseForm />} />
        <Route path="/categorias" element={<Categories />} />
        <Route path="/tributos" element={<DirectTaxList />} />
        <Route path="/tributos/novo" element={<DirectTaxForm />} />
        <Route path="/tributos/:id" element={<DirectTaxForm />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </CurrentPersonProvider>
  );
}
