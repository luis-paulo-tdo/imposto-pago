import { Link } from "react-router";

/** Lista de tributos diretos (spec 003). */
export function DirectTaxList() {
  return (
    <main className="mx-auto max-w-3xl p-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900">Tributos</h1>
        <Link
          to="/tributos/novo"
          className="inline-flex h-10 shrink-0 items-center rounded-lg border border-slate-900 bg-slate-900 px-3 text-sm font-medium text-white hover:bg-slate-700"
        >
          Novo tributo
        </Link>
      </div>
    </main>
  );
}
