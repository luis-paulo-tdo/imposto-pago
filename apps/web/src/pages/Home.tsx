import { useEffect, useState } from "react";
import { Link } from "react-router";

interface Health {
  status: string;
  db: string;
  time: string;
}

/** Página inicial provisória (spec 000): mostra se o servidor e o banco estão no ar. */
export function Home() {
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json() as Promise<Health>)
      .then(setHealth)
      .catch(() => setError(true));
  }, []);

  let statusText = "Verificando o servidor…";
  if (error) {
    statusText = "Não foi possível falar com o servidor.";
  } else if (health) {
    const banco = health.db === "ok" ? "conectado" : "indisponível";
    statusText = `Servidor no ar — banco: ${banco}.`;
  }

  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-bold text-slate-900">Imposto Pago</h1>
      <p className="mt-2 text-slate-600">Registro doméstico de compras e tributos.</p>
      <div className="mt-6 flex flex-col gap-3">
        <Link
          to="/compras/nova"
          className="rounded-xl bg-slate-900 px-6 py-4 text-center text-lg font-medium text-white hover:bg-slate-700"
        >
          Lançar compra
        </Link>
        <Link
          to="/compras"
          className="rounded-xl border border-slate-300 px-6 py-4 text-center text-lg text-slate-900 hover:bg-slate-50"
        >
          Ver compras
        </Link>
        <Link
          to="/tributos/novo"
          className="rounded-xl bg-slate-900 px-6 py-4 text-center text-lg font-medium text-white hover:bg-slate-700"
        >
          Lançar tributo
        </Link>
        <Link
          to="/tributos"
          className="rounded-xl border border-slate-300 px-6 py-4 text-center text-lg text-slate-900 hover:bg-slate-50"
        >
          Ver tributos
        </Link>
      </div>
      <p className="mt-6 text-sm text-slate-500" data-testid="status">
        {statusText}
      </p>
    </main>
  );
}
