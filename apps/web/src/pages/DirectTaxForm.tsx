import {
  DIRECT_TAX_TYPE_LABELS,
  DIRECT_TAX_TYPES,
  formatBRL,
  PAYMENT_DOCUMENT_LABELS,
  PAYMENT_DOCUMENTS,
  TAX_SPHERE_LABELS,
  TAX_SPHERES,
  todayInSaoPaulo,
  type DirectTaxInputRaw,
  type DirectTaxType,
  type PaymentDocument,
  type TaxSphere,
} from "@imposto-pago/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Field, inputClass } from "../components/Field";
import { PayerSelect } from "../components/PayerSelect";
import { ApiError, deleteDirectTax, fetchDirectTax, saveDirectTax } from "../lib/api";
import { useCurrentPersonContext } from "../lib/currentPerson";
import {
  buildDirectTaxBody,
  DIRECT_TAX_DETAIL_FIELDS,
  emptyDirectTaxForm,
  formFromDirectTax,
  liveTotal,
  maskMonthYear,
  withTaxType,
  type DirectTaxFormErrors,
  type DirectTaxFormState,
} from "../lib/directTaxForm";

/** Rota `/tributos/novo` (formulário vazio) ou `/tributos/:id` (edição do lançamento salvo). */
export function DirectTaxForm() {
  const { id } = useParams();
  const { person } = useCurrentPersonContext();
  const tax = useQuery({
    queryKey: ["direct-tax", id],
    queryFn: () => fetchDirectTax(id!),
    enabled: id !== undefined,
    retry: false,
  });

  if (id === undefined) {
    return <DirectTaxFormView initial={emptyDirectTaxForm(todayInSaoPaulo(), person.id)} />;
  }
  if (tax.isPending) {
    return <p className="p-6 text-slate-600">Carregando…</p>;
  }
  if (tax.isError) {
    return (
      <main className="mx-auto max-w-xl p-4">
        <h1 className="text-xl font-bold text-slate-900">Tributo não encontrado</h1>
        <p className="mt-2 text-slate-700">Ele pode ter sido excluído.</p>
        <Link to="/tributos" className="mt-4 inline-block font-medium underline">
          Voltar para os tributos
        </Link>
      </main>
    );
  }
  // Abrir a edição não reaplica sugestões: o formulário vem como foi salvo.
  return <DirectTaxFormView key={id} taxId={id} initial={formFromDirectTax(tax.data)} />;
}

interface ViewProps {
  initial: DirectTaxFormState;
  /** Presente na edição. */
  taxId?: string;
}

/** Formulário de tributo direto (spec 003): guia paga ou retenção, com multa e juros à parte. */
function DirectTaxFormView({ initial, taxId }: ViewProps) {
  const { person, people } = useCurrentPersonContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<DirectTaxFormState>(initial);
  const [errors, setErrors] = useState<DirectTaxFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(() =>
    DIRECT_TAX_DETAIL_FIELDS.some((f) => initial[f].trim() !== ""),
  );

  const save = useMutation({
    mutationFn: (body: DirectTaxInputRaw) => saveDirectTax(body, taxId),
    onSuccess: afterChange,
    onError: (err) => {
      if (err instanceof ApiError && err.body.fields) {
        showErrors(err.body.fields as DirectTaxFormErrors);
      } else {
        setFormError("Não foi possível salvar. Tente de novo.");
      }
    },
  });

  // Exclusão lógica com confirmação (CA-003-07, como CA-002-10).
  const remove = useMutation({
    mutationFn: () => deleteDirectTax(taxId!),
    onSuccess: afterChange,
    onError: () => {
      setConfirmDelete(false);
      setFormError("Não foi possível excluir. Tente de novo.");
    },
  });

  async function afterChange() {
    await queryClient.invalidateQueries({ queryKey: ["direct-taxes"] });
    if (taxId) {
      queryClient.removeQueries({ queryKey: ["direct-tax", taxId] });
    }
    navigate("/tributos");
  }

  function showErrors(next: DirectTaxFormErrors) {
    setErrors(next);
    if (DIRECT_TAX_DETAIL_FIELDS.some((f) => next[f])) {
      setDetailsOpen(true);
    }
  }

  function clearErrors(...keys: (keyof DirectTaxFormState)[]) {
    setErrors((current) => {
      const next = { ...current };
      for (const key of keys) {
        delete next[key];
      }
      return next;
    });
  }

  function set<K extends keyof DirectTaxFormState>(key: K, value: DirectTaxFormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    clearErrors(key);
  }

  function onTypeChange(type: DirectTaxType | "") {
    setForm((f) => withTaxType(f, type));
    clearErrors("taxType", "sphere", "paymentDocument");
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const result = buildDirectTaxBody(form);
    if (!result.ok) {
      showErrors(result.errors);
      return;
    }
    save.mutate(result.body);
  }

  const money = (key: "principalCents" | "fineCents" | "interestCents") => ({
    type: "text",
    inputMode: "decimal" as const,
    autoComplete: "off",
    placeholder: "0,00",
    value: form[key],
    onChange: (e: { target: { value: string } }) => set(key, e.target.value),
    className: inputClass,
  });

  return (
    <main className="mx-auto max-w-xl p-4">
      <h1 className="text-xl font-bold text-slate-900">{taxId ? "Editar tributo" : "Novo tributo"}</h1>
      <form onSubmit={onSubmit} noValidate className="mt-4 flex flex-col gap-4">
        <Field label="Tipo de tributo" error={errors.taxType}>
          {(a) => (
            <select
              {...a}
              value={form.taxType}
              onChange={(e) => onTypeChange(e.target.value as DirectTaxType | "")}
              className={inputClass}
            >
              <option value="">Escolha…</option>
              {DIRECT_TAX_TYPES.map((t) => (
                <option key={t} value={t}>
                  {DIRECT_TAX_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          )}
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Data de pagamento" error={errors.paymentDate}>
            {(a) => (
              <input
                {...a}
                type="date"
                value={form.paymentDate}
                onChange={(e) => set("paymentDate", e.target.value)}
                className={inputClass}
              />
            )}
          </Field>
          <Field label="Valor principal (R$)" error={errors.principalCents}>
            {(a) => <input {...a} {...money("principalCents")} />}
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Esfera" error={errors.sphere}>
            {(a) => (
              <select
                {...a}
                value={form.sphere}
                onChange={(e) => set("sphere", e.target.value as TaxSphere | "")}
                className={inputClass}
              >
                <option value="">Escolha…</option>
                {TAX_SPHERES.map((s) => (
                  <option key={s} value={s}>
                    {TAX_SPHERE_LABELS[s]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Forma de pagamento" error={errors.paymentDocument}>
            {(a) => (
              <select
                {...a}
                value={form.paymentDocument}
                onChange={(e) => set("paymentDocument", e.target.value as PaymentDocument | "")}
                className={inputClass}
              >
                <option value="">Escolha…</option>
                {PAYMENT_DOCUMENTS.map((d) => (
                  <option key={d} value={d}>
                    {PAYMENT_DOCUMENT_LABELS[d]}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>

        <div>
          <PayerSelect
            people={people}
            currentPersonId={person.id}
            value={form.payer}
            onChange={(v) => set("payer", v)}
          />
          {errors.payer && (
            <p role="alert" className="mt-1 text-sm text-red-700">
              {errors.payer}
            </p>
          )}
        </div>

        <Field label="Descrição" error={errors.description}>
          {(a) => (
            <input
              {...a}
              type="text"
              autoComplete="off"
              placeholder="Ex: IPVA carro — 2ª parcela"
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              className={inputClass}
            />
          )}
        </Field>

        <details
          open={detailsOpen}
          onToggle={(e) => setDetailsOpen(e.currentTarget.open)}
          className="rounded-lg border border-slate-200 p-3"
        >
          <summary className="cursor-pointer font-medium text-slate-800">Mais detalhes</summary>
          <div className="mt-3 flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Competência" error={errors.referencePeriod}>
                {(a) => (
                  <input
                    {...a}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="mm/aaaa"
                    maxLength={7}
                    value={form.referencePeriod}
                    onChange={(e) => set("referencePeriod", maskMonthYear(e.target.value))}
                    className={inputClass}
                  />
                )}
              </Field>
              <Field label="Código de receita" error={errors.revenueCode}>
                {(a) => (
                  <input
                    {...a}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="Ex: 0211"
                    value={form.revenueCode}
                    onChange={(e) => set("revenueCode", e.target.value)}
                    className={inputClass}
                  />
                )}
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Multa (R$)" error={errors.fineCents}>
                {(a) => <input {...a} {...money("fineCents")} />}
              </Field>
              <Field label="Juros (R$)" error={errors.interestCents}>
                {(a) => <input {...a} {...money("interestCents")} />}
              </Field>
            </div>
            <Field label="Observações" error={errors.notes}>
              {(a) => (
                <textarea
                  {...a}
                  rows={2}
                  value={form.notes}
                  onChange={(e) => set("notes", e.target.value)}
                  className={inputClass}
                />
              )}
            </Field>
          </div>
        </details>

        <p className="flex items-baseline justify-between rounded-lg bg-slate-50 px-3 py-2 text-slate-700">
          <span id="direct-tax-total-label">Total (principal + multa + juros)</span>
          <output
            aria-labelledby="direct-tax-total-label"
            data-testid="direct-tax-total"
            className="font-semibold text-slate-900"
          >
            {formatBRL(liveTotal(form))}
          </output>
        </p>

        {formError && (
          <p role="alert" className="text-red-700">
            {formError}
          </p>
        )}

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={save.isPending}
            className="flex-1 rounded-xl bg-slate-900 px-6 py-3 text-lg font-medium text-white hover:bg-slate-700 disabled:opacity-60"
          >
            {save.isPending ? "Salvando…" : "Salvar"}
          </button>
          <button
            type="button"
            onClick={() => navigate("/tributos")}
            className="rounded-xl border border-slate-300 px-4 py-3 text-slate-900 hover:bg-slate-50"
          >
            Cancelar
          </button>
        </div>

        {taxId && (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="self-start rounded-lg px-2 py-2 font-medium text-red-700 hover:bg-red-50"
          >
            Excluir tributo
          </button>
        )}
      </form>

      <ConfirmDialog
        open={confirmDelete}
        title="Excluir este tributo?"
        message="Ele some da lista e dos totais. O registro continua guardado no banco."
        confirmLabel="Excluir"
        busy={remove.isPending}
        onConfirm={() => remove.mutate()}
        onCancel={() => setConfirmDelete(false)}
      />
    </main>
  );
}
