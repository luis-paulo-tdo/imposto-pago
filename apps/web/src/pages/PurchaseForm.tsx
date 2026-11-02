import { useParams } from "react-router";

/** Formulário de compra, novo e edição (spec 002) — preenchido nas T12, T13 e T15. */
export function PurchaseForm() {
  const { id } = useParams();
  return (
    <main className="mx-auto max-w-xl p-4">
      <h1 className="text-xl font-bold text-slate-900">{id ? "Editar compra" : "Nova compra"}</h1>
    </main>
  );
}
