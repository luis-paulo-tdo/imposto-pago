import { payerOptions, type Payer, type Person } from "@imposto-pago/shared";
import { useId } from "react";

interface Props {
  people: Person[];
  currentPersonId: string;
  /** Valor escolhido; sem valor, vale o padrão (a pessoa atual — H3). */
  value?: Payer;
  onChange: (value: Payer) => void;
}

/**
 * Campo "Quem pagou" (spec 001, R5 e CA-001-06): pessoas da casa e "Casa (conjunto)".
 * `<select>` nativo, confortável no celular. Usado nos formulários das specs 002/003.
 */
export function PayerSelect({ people, currentPersonId, value, onChange }: Props) {
  const id = useId();
  const { options, defaultValue } = payerOptions(people, currentPersonId);

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        Quem pagou
      </label>
      <select
        id={id}
        value={value ?? defaultValue}
        onChange={(e) => onChange(e.target.value as Payer)}
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
