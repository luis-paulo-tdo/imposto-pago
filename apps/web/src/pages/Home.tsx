import { useEffect, useState } from "react";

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
      <p className="mt-4 text-slate-700" data-testid="status">
        {statusText}
      </p>
    </main>
  );
}
