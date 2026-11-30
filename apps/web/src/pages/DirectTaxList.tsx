import {
  DIRECT_TAX_TYPE_LABELS,
  DIRECT_TAX_TYPES,
  formatBRL,
  formatDateBR,
  formatMonthYear,
  JOINT_PAYER,
  JOINT_PAYER_LABEL,
  monthRange,
  TAX_SPHERE_LABELS,
  TAX_SPHERES,
  todayInSaoPaulo,
  type DirectTax,
  type DirectTaxSummary,
} from "@imposto-pago/shared";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { ExportCsvLink } from "../components/ExportCsvLink";
import { Field, inputClass } from "../components/Field";
import { exportUrl, fetchDirectTaxes, type DirectTaxFilters } from "../lib/api";
import { useCurrentPersonContext } from "../lib/currentPerson";

const FILTER_KEYS = ["from", "to", "person", "type", "sphere", "q"] as const;
type Filters = Required<DirectTaxFilters>;

/**
 * Filtros na URL (voltar da edição mantém o filtro). Período padrão = mês atual, sobre a
 * data de pagamento (regime de caixa — R4).
 */
function useFilters(): [Filters, (key: keyof Filters, value: string) => void] {
  const [params, setParams] = useSearchParams();
  const month = monthRange(todayInSaoPaulo());
  const filters: Filters = {
    from: params.get("from") ?? month.from,
    to: params.get("to") ?? month.to,
    person: params.get("person") ?? "",
    type: params.get("type") ?? "",
    sphere: params.get("sphere") ?? "",
    q: params.get("q") ?? "",
  };
  const set = (key: keyof Filters, value: string) => {
    const next = new URLSearchParams();
    for (const k of FILTER_KEYS) {
      next.set(k, k === key ? value : filters[k]);
    }
    setParams(next, { replace: true });
  };
  return [filters, set];
}

/** Lista de tributos diretos (spec 003): filtros, totais e itens (CA-003-05, CA-003-06). */
export function DirectTaxList() {
  const { people } = useCurrentPersonContext();
  const [filters, setFilter] = useFilters();
  const list = useQuery({
    queryKey: ["direct-taxes", filters],
    queryFn: () => fetchDirectTaxes(filters),
    placeholderData: (previous) => previous,
  });

  const payerName = (payer: string) =>
    payer === JOINT_PAYER ? JOINT_PAYER_LABEL : (people.find((p) => p.id === payer)?.name ?? "—");

  return (
    <main className="mx-auto max-w-3xl p-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900">Tributos</h1>
        <div className="flex gap-2">
          <ExportCsvLink
            href={exportUrl("direct-taxes", filters)}
            disabled={list.isError || !list.data || list.data.items.length === 0}
          />
          <Link
            to="/tributos/novo"
            className="inline-flex h-10 shrink-0 items-center rounded-lg border border-slate-900 bg-slate-900 px-3 text-sm font-medium text-white hover:bg-slate-700"
          >
            Novo tributo
          </Link>
        </div>
      </div>

      <section aria-label="Filtros" className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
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
        <Field label="Tipo">
          {(a) => (
            <select
              {...a}
              value={filters.type}
              onChange={(e) => setFilter("type", e.target.value)}
              className={inputClass}
            >
              <option value="">Todos</option>
              {DIRECT_TAX_TYPES.map((t) => (
                <option key={t} value={t}>
                  {DIRECT_TAX_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <div className="col-span-2 sm:col-span-1">
          <Field label="Esfera">
            {(a) => (
              <select
                {...a}
                value={filters.sphere}
                onChange={(e) => setFilter("sphere", e.target.value)}
                className={inputClass}
              >
                <option value="">Todas</option>
                {TAX_SPHERES.map((s) => (
                  <option key={s} value={s}>
                    {TAX_SPHERE_LABELS[s]}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <div className="col-span-2 sm:col-span-5">
          <Field label="Buscar">
            {(a) => (
              <input
                {...a}
                type="search"
                placeholder="descrição ou observação"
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
          Não foi possível carregar os tributos. Confira o período e tente de novo.
        </p>
      )}
      {list.data && (
        <>
          <Summary summary={list.data.summary} />
          {list.data.items.length === 0 ? (
            <p className="mt-6 text-slate-600">Nenhum tributo com esses filtros.</p>
          ) : (
            <ul className="mt-4 flex flex-col gap-3">
              {list.data.items.map((t) => (
                <DirectTaxItem key={t.id} tax={t} payerName={payerName(t.payer)} />
              ))}
            </ul>
          )}
        </>
      )}
    </main>
  );
}

/** Totais do topo: principal (o imposto de verdade), multa + juros à parte e total pago. */
function Summary({ summary }: { summary: DirectTaxSummary }) {
  return (
    <section
      aria-label="Totais"
      data-testid="summary"
      className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-slate-100 p-4"
    >
      <div>
        <p className="text-sm text-slate-600">Principal</p>
        <p className="font-semibold text-slate-900 sm:text-lg" data-testid="summary-principal">
          {formatBRL(summary.principalCents)}
        </p>
        <p className="text-sm text-slate-600">
          {summary.count} {summary.count === 1 ? "lançamento" : "lançamentos"}
        </p>
      </div>
      <div>
        <p className="text-sm text-slate-600">Multa e juros</p>
        <p className="font-semibold text-slate-900 sm:text-lg" data-testid="summary-fine-interest">
          {formatBRL(summary.fineInterestCents)}
        </p>
      </div>
      <div>
        <p className="text-sm text-slate-600">Total pago</p>
        <p className="font-semibold text-slate-900 sm:text-lg" data-testid="summary-total">
          {formatBRL(summary.totalCents)}
        </p>
      </div>
    </section>
  );
}

/** Um lançamento: tipo/descrição, data, competência, quem pagou, principal e total. */
function DirectTaxItem({ tax: t, payerName }: { tax: DirectTax; payerName: string }) {
  const typeLabel = DIRECT_TAX_TYPE_LABELS[t.taxType];
  const fineInterest = t.fineCents + t.interestCents;
  return (
    <li>
      <Link
        to={`/tributos/${t.id}`}
        data-testid="direct-tax-item"
        className="block rounded-xl border border-slate-200 bg-white p-3 hover:bg-slate-50"
      >
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate font-medium text-slate-900">{t.description ?? typeLabel}</span>
          <span className="shrink-0 text-sm text-slate-600">{formatDateBR(t.paymentDate)}</span>
        </div>
        <p className="text-sm text-slate-600">
          {typeLabel} · {TAX_SPHERE_LABELS[t.sphere]} · {payerName}
          {t.referencePeriod && (
            <span data-testid="reference-period"> · Competência {formatMonthYear(t.referencePeriod)}</span>
          )}
        </p>
        <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
          <div>
            <dt className="text-slate-500">Principal</dt>
            <dd className="text-slate-900" data-testid="principal">
              {formatBRL(t.principalCents)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Multa e juros</dt>
            <dd className="text-slate-900" data-testid="fine-interest">
              {fineInterest > 0 ? formatBRL(fineInterest) : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Total</dt>
            <dd className="font-medium text-slate-900" data-testid="total">
              {formatBRL(t.totalCents)}
            </dd>
          </div>
        </dl>
      </Link>
    </li>
  );
}
