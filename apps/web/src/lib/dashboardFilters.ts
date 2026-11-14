import {
  isIsoDate,
  PERIOD_PRESETS,
  periodPreset,
  todayInSaoPaulo,
  type PeriodPreset,
} from "@imposto-pago/shared";
import { useSearchParams } from "react-router";

/** Período escolhido no painel: um dos prontos (R4) ou um intervalo personalizado. */
export type PeriodChoice = PeriodPreset | "personalizado";

export interface DashboardView {
  periodo: PeriodChoice;
  from: string;
  to: string;
  /** "" = todos; uuid da pessoa; ou "joint" ("Casa (conjunto)"). */
  person: string;
  /** Intervalo personalizado com datas inválidas ou "De" depois de "Até". */
  invalid: boolean;
}

function isPreset(value: string | null): value is PeriodPreset {
  return (PERIOD_PRESETS as readonly string[]).includes(value ?? "");
}

/** Lê os filtros da URL (`?periodo=…&from=…&to=…&person=…`); o padrão é "Este mês". */
export function readDashboardView(params: URLSearchParams, today: string): DashboardView {
  const raw = params.get("periodo");
  const person = params.get("person") ?? "";
  if (raw === "personalizado") {
    const fallback = periodPreset("este_mes", today);
    const from = params.get("from") ?? fallback.from;
    const to = params.get("to") ?? fallback.to;
    const invalid = !isIsoDate(from) || !isIsoDate(to) || from > to;
    return { periodo: "personalizado", from, to, person, invalid };
  }
  const periodo = isPreset(raw) ? raw : "este_mes";
  return { periodo, ...periodPreset(periodo, today), person, invalid: false };
}

/** Grava os filtros na URL: datas só no personalizado (os prontos acompanham o dia de hoje). */
export function writeDashboardView(view: Omit<DashboardView, "invalid">): URLSearchParams {
  const next = new URLSearchParams({ periodo: view.periodo });
  if (view.periodo === "personalizado") {
    next.set("from", view.from);
    next.set("to", view.to);
  }
  if (view.person) {
    next.set("person", view.person);
  }
  return next;
}

/** Filtros do painel na URL — voltar de outra tela mantém o filtro, como nas listas. */
export function useDashboardFilters(): [
  DashboardView,
  (patch: Partial<Omit<DashboardView, "invalid">>) => void,
] {
  const [params, setParams] = useSearchParams();
  const view = readDashboardView(params, todayInSaoPaulo());
  const update = (patch: Partial<Omit<DashboardView, "invalid">>) => {
    setParams(writeDashboardView({ ...view, ...patch }), { replace: true });
  };
  return [view, update];
}
