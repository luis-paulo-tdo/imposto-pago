import { useParams } from "react-router";

/** Formulário de tributo direto, novo e edição (spec 003). */
export function DirectTaxForm() {
  const { id } = useParams();
  return (
    <main className="mx-auto max-w-md p-4">
      <h1 className="text-xl font-bold text-slate-900">{id ? "Editar tributo" : "Novo tributo"}</h1>
    </main>
  );
}
