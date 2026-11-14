import {
  formatBRL,
  formatPercent,
  JOINT_PAYER,
  JOINT_PAYER_LABEL,
  PERIOD_PRESET_LABELS,
  PERIOD_PRESETS,
  type Dashboard as DashboardData,
} from "@imposto-pago/shared";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { DashboardBreakdowns } from "../components/DashboardBreakdowns";
import { Field, inputClass } from "../components/Field";
import { MonthlyChart } from "../components/MonthlyChart";
import { fetchDashboard } from "../lib/api";
import { useCurrentPersonContext } from "../lib/currentPerson";
import { useDashboardFilters, type PeriodChoice } from "../lib/dashboardFilters";

/**
 * Painel por período (spec 004) — a tela inicial do app (R7): atalhos, filtros na URL,
 * números do período e indicadores. Todos os números vêm prontos da API (`computeDashboard`).
 */
export function Dashboard() {
  const [view, setView] = useDashboardFilters();
  const query = useQuery({
    queryKey: ["dashboard", view.from, view.to, view.person],
    queryFn: () => fetchDashboard({ from: view.from, to: view.to, person: view.person || undefined }),
    enabled: !view.invalid,
    placeholderData: (previous) => previous,
  });

  return (
    <main className="mx-auto max-w-3xl p-4">
      <h1 className="text-2xl font-bold text-slate-900">Imposto Pago</h1>
      <p className="mt-1 text-slate-600">Registro doméstico de compras e tributos.</p>

      <Shortcuts />
      <Filters view={view} onChange={setView} />

      {view.invalid ? (
        <p role="alert" className="mt-4 text-red-700">
          Período inválido: a data "De" precisa ser igual ou anterior à data "Até".
        </p>
      ) : query.isError ? (
        <div className="mt-4">
          <p className="text-slate-700">Não foi possível carregar o painel.</p>
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="mt-2 rounded-lg border border-slate-300 px-4 py-2 text-slate-900"
          >
            Tentar de novo
          </button>
        </div>
      ) : !query.data ? (
        <p className="mt-4 text-slate-600">Carregando…</p>
      ) : (
        <DashboardBody data={query.data} />
      )}

      <ServerStatus />
    </main>
  );
}

const shortcutBase = "rounded-xl px-3 py-3 text-center font-medium";
const shortcutDark = `${shortcutBase} bg-slate-900 text-white hover:bg-slate-700`;
const shortcutLight = `${shortcutBase} border border-slate-300 text-slate-900 hover:bg-slate-50`;

/** Atalhos de lançamento (R7), visíveis sem rolar no celular (CA-004-14). */
function Shortcuts() {
  return (
    <nav aria-label="Atalhos" className="mt-4 grid grid-cols-2 gap-2">
      <Link to="/compras/nova" className={shortcutDark}>
        Lançar compra
      </Link>
      <Link to="/tributos/novo" className={shortcutDark}>
        Lançar tributo
      </Link>
      <Link to="/compras" className={shortcutLight}>
        Ver compras
      </Link>
      <Link to="/tributos" className={shortcutLight}>
        Ver tributos
      </Link>
    </nav>
  );
}

function Filters({
  view,
  onChange,
}: {
  view: ReturnType<typeof useDashboardFilters>[0];
  onChange: ReturnType<typeof useDashboardFilters>[1];
}) {
  const { people } = useCurrentPersonContext();
  return (
    <section aria-label="Filtros" className="mt-4 grid grid-cols-2 gap-3">
      <Field label="Período">
        {(a) => (
          <select
            {...a}
            value={view.periodo}
            onChange={(e) => onChange({ periodo: e.target.value as PeriodChoice })}
            className={inputClass}
          >
            {PERIOD_PRESETS.map((p) => (
              <option key={p} value={p}>
                {PERIOD_PRESET_LABELS[p]}
              </option>
            ))}
            <option value="personalizado">Personalizado</option>
          </select>
        )}
      </Field>
      <Field label="Quem pagou">
        {(a) => (
          <select
            {...a}
            value={view.person}
            onChange={(e) => onChange({ person: e.target.value })}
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
      {view.periodo === "personalizado" && (
        <>
          <Field label="De">
            {(a) => (
              <input
                {...a}
                type="date"
                value={view.from}
                onChange={(e) => onChange({ from: e.target.value })}
                className={inputClass}
              />
            )}
          </Field>
          <Field label="Até">
            {(a) => (
              <input
                {...a}
                type="date"
                value={view.to}
                onChange={(e) => onChange({ to: e.target.value })}
                className={inputClass}
              />
            )}
          </Field>
        </>
      )}
    </section>
  );
}

function DashboardBody({ data }: { data: DashboardData }) {
  const { totals } = data;
  const empty = totals.outOfPocketCents === 0;
  return (
    <>
      {empty && (
        <p data-testid="empty" className="mt-4 rounded-xl bg-amber-50 p-3 text-amber-900">
          Nada lançado neste período. Que tal lançar uma compra ou um tributo?
        </p>
      )}

      <section aria-label="Números do período" className="mt-4 rounded-xl bg-slate-900 p-4 text-white">
        <p className="text-sm text-slate-300">Total de impostos</p>
        <p className="text-3xl font-bold" data-testid="total-tax">
          {formatBRL(totals.totalTaxCents)}
        </p>
        <p className="text-sm text-slate-300">embutidos nas compras + tributos pagos direto</p>
      </section>

      <section className="mt-3 grid grid-cols-2 gap-3">
        <Amount label="Gasto em compras" cents={totals.purchasesCents} testId="purchases" />
        <Amount label="Impostos embutidos" cents={totals.embeddedTaxCents} testId="embedded-tax" />
        <Amount label="Impostos diretos" cents={totals.directTaxCents} testId="direct-tax" />
        <Amount
          label="Multas e juros"
          cents={totals.finesInterestCents}
          testId="fines-interest"
          hint="à parte, fora do total de impostos"
        />
      </section>

      <section aria-label="Indicadores" className="mt-3 grid gap-3 sm:grid-cols-2">
        <Indicator
          label="Carga sobre o consumo"
          value={data.consumptionLoad}
          testId="consumption-load"
          hint="impostos das compras ÷ compras com imposto informado"
        >
          {totals.untaxedCount > 0 && (
            <p className="mt-1 text-sm font-medium text-amber-800" data-testid="untaxed">
              {totals.untaxedCount}{" "}
              {totals.untaxedCount === 1 ? "compra sem tributo informado" : "compras sem tributo informado"}
            </p>
          )}
        </Indicator>
        <Indicator
          label="Imposto sobre tudo o que saiu do bolso"
          value={data.outOfPocketShare}
          testId="out-of-pocket-share"
          hint={`${formatBRL(totals.totalTaxCents)} de ${formatBRL(totals.outOfPocketCents)} (compras, tributos, multas e juros)`}
        />
      </section>

      <MonthlyChart months={data.monthly} />
      <DashboardBreakdowns data={data} />
    </>
  );
}

function Amount({ label, cents, testId, hint }: { label: string; cents: number; testId: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <p className="text-sm text-slate-600">{label}</p>
      <p className="text-lg font-semibold text-slate-900" data-testid={testId}>
        {formatBRL(cents)}
      </p>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function Indicator({
  label,
  value,
  testId,
  hint,
  children,
}: {
  label: string;
  value: number | null;
  testId: string;
  hint: string;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-xl bg-slate-100 p-3">
      <p className="text-sm text-slate-600">{label}</p>
      <p className="text-2xl font-semibold text-slate-900" data-testid={testId}>
        {value === null ? "—" : formatPercent(value, 1)}
      </p>
      <p className="text-xs text-slate-500">{hint}</p>
      {children}
    </div>
  );
}

interface Health {
  status: string;
  db: string;
}

/** Status do servidor e do banco (spec 000), discreto no rodapé. */
function ServerStatus() {
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json() as Promise<Health>)
      .then(setHealth)
      .catch(() => setError(true));
  }, []);

  let text = "Verificando o servidor…";
  if (error) {
    text = "Não foi possível falar com o servidor.";
  } else if (health) {
    text = `Servidor no ar — banco: ${health.db === "ok" ? "conectado" : "indisponível"}.`;
  }
  return (
    <p className="mt-8 text-xs text-slate-500" data-testid="status">
      {text}
    </p>
  );
}
