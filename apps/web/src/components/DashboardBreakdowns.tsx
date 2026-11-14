import {
  DIRECT_TAX_TYPE_LABELS,
  formatBRL,
  type Dashboard,
} from "@imposto-pago/shared";
import type { ReactNode } from "react";

/** Divisões do painel (spec 004, H3): esfera, pessoa, categoria (só compras) e tipo (só tributos diretos). */
export function DashboardBreakdowns({ data }: { data: Dashboard }) {
  const { bySphere, byPerson, byCategory, byTaxType, totals } = data;
  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2">
      <Block title="Por esfera">
        <Row label="Federal" value={formatBRL(bySphere.federalCents)} />
        <Row label="Estadual" value={formatBRL(bySphere.estadualCents)} />
        <Row label="Municipal" value={formatBRL(bySphere.municipalCents)} />
        <Row label="Embutido sem esfera" value={formatBRL(bySphere.embeddedNoSphereCents)} />
      </Block>

      <Block title="Por pessoa">
        {byPerson.map((p) => (
          <Row
            key={p.payer}
            label={p.name}
            value={`Impostos ${formatBRL(p.taxCents)}`}
            detail={
              <>
                Gasto {formatBRL(p.purchasesCents)}
                {p.untaxedCount > 0 && <> · {untaxedText(p.untaxedCount)}</>}
              </>
            }
          />
        ))}
      </Block>

      <Block title="Por categoria" note="Só compras.">
        {byCategory.length === 0 ? (
          <Empty>Nenhuma compra no período.</Empty>
        ) : (
          byCategory.map((c) => (
            <Row
              key={c.categoryId}
              label={c.name}
              value={c.taxedCount === 0 ? "Impostos não informado" : `Impostos ${formatBRL(c.taxCents)}`}
              detail={
                <>
                  Gasto {formatBRL(c.purchasesCents)}
                  {c.taxedCount > 0 && c.untaxedCount > 0 && <> · {untaxedText(c.untaxedCount)}</>}
                </>
              }
            />
          ))
        )}
      </Block>

      <Block title="Por tipo de tributo" note="Só tributos pagos direto; multas e juros à parte.">
        {byTaxType.length === 0 ? (
          <Empty>Nenhum tributo direto no período.</Empty>
        ) : (
          byTaxType.map((t) => (
            <Row key={t.taxType} label={DIRECT_TAX_TYPE_LABELS[t.taxType]} value={formatBRL(t.principalCents)} />
          ))
        )}
        <Row label="Multas e juros (à parte)" value={formatBRL(totals.finesInterestCents)} muted />
      </Block>
    </div>
  );
}

function untaxedText(n: number): string {
  return `${n} ${n === 1 ? "compra sem tributo informado" : "compras sem tributo informado"}`;
}

function Block({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="rounded-xl border border-slate-200 bg-white p-3">
      <h2 className="font-semibold text-slate-900">{title}</h2>
      {note && <p className="text-xs text-slate-500">{note}</p>}
      <ul className="mt-2 divide-y divide-slate-100">{children}</ul>
    </section>
  );
}

function Row({
  label,
  value,
  detail,
  muted = false,
}: {
  label: string;
  value: string;
  detail?: ReactNode;
  muted?: boolean;
}) {
  return (
    <li className="py-2" data-testid="breakdown-row">
      <span className="flex items-baseline justify-between gap-3">
        <span className={`min-w-0 flex-1 break-words ${muted ? "text-slate-500" : "text-slate-800"}`}>{label}</span>
        <span className={`shrink-0 text-right font-medium ${muted ? "text-slate-500" : "text-slate-900"}`}>
          {value}
        </span>
      </span>
      {/* Detalhe em linha própria: em 360 px não espreme o nome (achado na T9). */}
      {detail && <span className="block text-right text-xs text-slate-500">{detail}</span>}
    </li>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <li className="py-2 text-sm text-slate-500">{children}</li>;
}
