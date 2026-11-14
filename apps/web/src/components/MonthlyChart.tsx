import { formatBRL, formatMonthLong, formatMonthShort, type DashboardMonth } from "@imposto-pago/shared";
import type { ReactNode } from "react";

// Coordenadas do desenho (o SVG escala com a largura da tela; o texto escala junto).
const WIDTH = 360;
const HEIGHT = 180;
const TOP = 8;
const BOTTOM = 22;
const SIDE = 4;
const MAX_BAR = 40;

/**
 * Gráfico mensal do painel (CA-004-05; P-1 do plano): uma coluna por mês com altura = tudo o
 * que saiu do bolso; na base, impostos embutidos e diretos empilhados; por cima, em cinza, o
 * restante (parte sem imposto das compras + multas e juros). SVG próprio, sem biblioteca.
 */
export function MonthlyChart({ months }: { months: readonly DashboardMonth[] }) {
  if (months.length === 0) {
    return (
      <Frame>
        <p className="mt-2 text-sm text-slate-500">O período ainda não começou: sem meses para mostrar.</p>
      </Frame>
    );
  }

  const max = Math.max(...months.map((m) => m.outOfPocketCents));
  const plot = HEIGHT - TOP - BOTTOM;
  const slot = (WIDTH - 2 * SIDE) / months.length;
  const bar = Math.min(MAX_BAR, slot * 0.7);
  const scale = (cents: number) => (max === 0 ? 0 : (cents / max) * plot);
  const base = HEIGHT - BOTTOM;
  const showYear = new Set(months.map((m) => m.month.slice(0, 4))).size > 1;

  return (
    <Frame>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="mt-2 h-auto w-full"
        role="group"
        aria-label="Colunas por mês"
      >
        <line x1={SIDE} x2={WIDTH - SIDE} y1={base} y2={base} className="stroke-slate-300" />
        {months.map((m, i) => {
          const x = SIDE + i * slot + (slot - bar) / 2;
          const rest = m.outOfPocketCents - m.embeddedTaxCents - m.directTaxCents;
          const hEmbedded = scale(m.embeddedTaxCents);
          const hDirect = scale(m.directTaxCents);
          const hRest = scale(rest);
          const label =
            `${formatMonthLong(m.month)}: saiu do bolso ${formatBRL(m.outOfPocketCents)}; ` +
            `impostos embutidos ${formatBRL(m.embeddedTaxCents)}; ` +
            `impostos diretos ${formatBRL(m.directTaxCents)}; restante ${formatBRL(rest)}`;
          const short = formatMonthShort(m.month);
          return (
            <g key={m.month} role="img" aria-label={label} data-testid="chart-month">
              <title>{label}</title>
              <rect x={x} width={bar} y={base - hEmbedded} height={hEmbedded} className="fill-amber-500" />
              <rect
                x={x}
                width={bar}
                y={base - hEmbedded - hDirect}
                height={hDirect}
                className="fill-rose-700"
              />
              <rect
                x={x}
                width={bar}
                y={base - hEmbedded - hDirect - hRest}
                height={hRest}
                className="fill-slate-300"
              />
              <text
                x={x + bar / 2}
                y={HEIGHT - 8}
                textAnchor="middle"
                className="fill-slate-600"
                fontSize={months.length > 8 ? 9 : 11}
              >
                {showYear ? `${short.slice(0, 3)}/${short.slice(-2)}` : short.slice(0, 3)}
              </text>
            </g>
          );
        })}
      </svg>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600" aria-label="Legenda">
        <Legend className="bg-amber-500">Impostos embutidos</Legend>
        <Legend className="bg-rose-700">Impostos diretos</Legend>
        <Legend className="bg-slate-300">Restante (sem imposto, multas e juros)</Legend>
      </ul>
    </Frame>
  );
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <section aria-label="Mês a mês" className="mt-6 rounded-xl border border-slate-200 bg-white p-3">
      <h2 className="font-semibold text-slate-900">Mês a mês</h2>
      <p className="text-xs text-slate-500">Altura = tudo o que saiu do bolso; a parte colorida é imposto.</p>
      {children}
    </section>
  );
}

function Legend({ className, children }: { className: string; children: ReactNode }) {
  return (
    <li className="flex items-center gap-1">
      <span aria-hidden="true" className={`inline-block h-3 w-3 rounded-sm ${className}`} />
      {children}
    </li>
  );
}
