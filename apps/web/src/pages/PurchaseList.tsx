import {
  formatBRL,
  formatDateBR,
  formatPercent,
  JOINT_PAYER,
  JOINT_PAYER_LABEL,
  monthRange,
  purchaseAmounts,
  todayInSaoPaulo,
  type Purchase,
  type PurchaseSummary,
} from "@imposto-pago/shared";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { ExportCsvLink } from "../components/ExportCsvLink";
import { Field, inputClass } from "../components/Field";
import { exportUrl, fetchCategories, fetchPurchases, type PurchaseFilters } from "../lib/api";
import { useCurrentPersonContext } from "../lib/currentPerson";

const FILTER_KEYS = ["from", "to", "person", "category", "q"] as const;

/** Filtros na URL (voltar da edição mantém o filtro); período padrão = mês atual (CA-002-08). */
function useFilters(): [PurchaseFilters, (key: keyof PurchaseFilters, value: string) => void] {
  const [params, setParams] = useSearchParams();
  const month = monthRange(todayInSaoPaulo());
  const filters: PurchaseFilters = {
    from: params.get("from") ?? month.from,
    to: params.get("to") ?? month.to,
    person: params.get("person") ?? "",
    category: params.get("category") ?? "",
    q: params.get("q") ?? "",
  };
  const set = (key: keyof PurchaseFilters, value: string) => {
    const next = new URLSearchParams();
    for (const k of FILTER_KEYS) {
      const v = k === key ? value : filters[k];
      if (v !== undefined) {
        next.set(k, v);
      }
    }
    setParams(next, { replace: true });
  };
  return [filters, set];
}

export function PurchaseList() {
  const { people } = useCurrentPersonContext();
  const [filters, setFilter] = useFilters();
  const categories = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
  const list = useQuery({
    queryKey: ["purchases", filters],
    queryFn: () => fetchPurchases(filters),
    placeholderData: (previous) => previous,
  });

  const payerName = (payer: string) =>
    payer === JOINT_PAYER ? JOINT_PAYER_LABEL : (people.find((p) => p.id === payer)?.name ?? "—");

  return (
    <main className="mx-auto max-w-3xl p-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900">Compras</h1>
        <ExportCsvLink
          href={exportUrl("purchases", filters)}
          disabled={list.isError || !list.data || list.data.items.length === 0}
        />
      </div>

      <section aria-label="Filtros" className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="De">
          {(a) => (
            <input
              {...a}
              type="date"
              value={filters.from}
              onChange={(e) => setFilter("from", e.target.value)}
              className={inputClass}
            />
          )}
        </Field>
        <Field label="Até">
          {(a) => (
            <input
              {...a}
              type="date"
              value={filters.to}
              onChange={(e) => setFilter("to", e.target.value)}
              className={inputClass}
            />
          )}
        </Field>
        <Field label="Quem pagou">
          {(a) => (
            <select
              {...a}
              value={filters.person}
              onChange={(e) => setFilter("person", e.target.value)}
              className={inputClass}
            >
              <option value="">Todos</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
              <option value={JOINT_PAYER}>{JOINT_PAYER_LABEL}</option>
            </select>
          )}
        </Field>
        <Field
          label="Categoria"
          hint={
            <Link to="/categorias" className="text-slate-700 underline">
              Categorias
            </Link>
          }
        >
          {(a) => (
            <select
              {...a}
              value={filters.category}
              onChange={(e) => setFilter("category", e.target.value)}
              className={inputClass}
            >
              <option value="">Todas</option>
              {(categories.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <div className="col-span-2 sm:col-span-4">
          <Field label="Buscar">
            {(a) => (
              <input
                {...a}
                type="search"
                placeholder="estabelecimento ou observação"
                value={filters.q}
                onChange={(e) => setFilter("q", e.target.value)}
                className={inputClass}
              />
            )}
          </Field>
        </div>
      </section>

      {list.isError && (
        <p role="alert" className="mt-6 text-red-700">
          Não foi possível carregar as compras. Confira o período e tente de novo.
        </p>
      )}
      {list.data && (
        <>
          <Summary summary={list.data.summary} />
          {list.data.items.length === 0 ? (
            <p className="mt-6 text-slate-600">Nenhuma compra com esses filtros.</p>
          ) : (
            <ul className="mt-4 flex flex-col gap-3">
              {list.data.items.map((p) => (
                <PurchaseItem key={p.id} purchase={p} payerName={payerName(p.payer)} />
              ))}
            </ul>
          )}
        </>
      )}
    </main>
  );
}

/** Totais do topo: % só sobre compras com tributo informado; não informadas contadas à parte. */
function Summary({ summary }: { summary: PurchaseSummary }) {
  return (
    <section
      aria-label="Totais"
      data-testid="summary"
      className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-100 p-4"
    >
      <div>
        <p className="text-sm text-slate-600">Total pago</p>
        <p className="text-lg font-semibold text-slate-900" data-testid="summary-total">
          {formatBRL(summary.totalCents)}
        </p>
        <p className="text-sm text-slate-600">
          {summary.count} {summary.count === 1 ? "compra" : "compras"}
        </p>
      </div>
      <div>
        <p className="text-sm text-slate-600">Impostos informados</p>
        <p className="text-lg font-semibold text-slate-900" data-testid="summary-tax">
          {formatBRL(summary.taxCents)}
          {summary.taxPercent !== null && (
            <>
              {" "}
              <span className="text-sm font-normal text-slate-600">
                ({formatPercent(summary.taxPercent)})
              </span>
            </>
          )}
        </p>
        {summary.untaxedCount > 0 && (
          <p className="text-sm text-slate-600" data-testid="summary-untaxed">
            {summary.untaxedCount}{" "}
            {summary.untaxedCount === 1 ? "compra sem tributo informado" : "compras sem tributo informado"}
          </p>
        )}
      </div>
    </section>
  );
}

/** Uma compra: os três valores de R10 (sem imposto · imposto (%) · total). */
function PurchaseItem({ purchase: p, payerName }: { purchase: Purchase; payerName: string }) {
  const amounts = purchaseAmounts(p.totalCents, p.taxTotalCents);
  return (
    <li>
      <Link
        to={`/compras/${p.id}`}
        data-testid="purchase-item"
        className="block rounded-xl border border-slate-200 bg-white p-3 hover:bg-slate-50"
      >
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate font-medium text-slate-900">{p.merchantName}</span>
          <span className="shrink-0 text-sm text-slate-600">{formatDateBR(p.purchaseDate)}</span>
        </div>
        <p className="text-sm text-slate-600">
          {p.categoryName} · {payerName}
        </p>
        <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
          <div>
            <dt className="text-slate-500">Sem imposto</dt>
            <dd className="text-slate-900" data-testid="net">
              {amounts.netCents === null ? "—" : formatBRL(amounts.netCents)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Imposto</dt>
            <dd className="text-slate-900" data-testid="tax">
              {amounts.taxCents === null ? (
                "não informado"
              ) : (
                <>
                  {formatBRL(amounts.taxCents)}{" "}
                  <span className="whitespace-nowrap text-slate-600">
                    ({formatPercent(amounts.taxPercent!)})
                  </span>
                </>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Total</dt>
            <dd className="font-medium text-slate-900" data-testid="total">
              {formatBRL(amounts.totalCents)}
            </dd>
          </div>
        </dl>
      </Link>
    </li>
  );
}
