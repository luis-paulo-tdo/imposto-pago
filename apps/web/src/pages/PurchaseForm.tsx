import {
  DOCUMENT_TYPE_LABELS,
  DOCUMENT_TYPES,
  TAX_SOURCE_LABELS,
  TAX_SOURCES,
  todayInSaoPaulo,
  type DocumentType,
  type PurchaseInputRaw,
  type TaxSource,
} from "@imposto-pago/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Field, inputClass } from "../components/Field";
import { PayerSelect } from "../components/PayerSelect";
import {
  ApiError,
  deletePurchase,
  fetchCategories,
  fetchMerchants,
  fetchPurchase,
  savePurchase,
} from "../lib/api";
import { useCurrentPersonContext } from "../lib/currentPerson";
import {
  buildPurchaseBody,
  DETAIL_FIELDS,
  emptyForm,
  formFromPurchase,
  isTaxEmpty,
  taxTotalDisplay,
  type FormErrors,
  type PurchaseFormState,
} from "../lib/purchaseForm";

const DUPLICATE_KEY = "Esta chave de acesso já foi lançada.";
const NOT_INFORMED_HINT = "Tributo não informado — não conta como R$ 0,00.";

/** Rota `/compras/nova` (formulário vazio) ou `/compras/:id` (edição da compra salva). */
export function PurchaseForm() {
  const { id } = useParams();
  const { person } = useCurrentPersonContext();
  const purchase = useQuery({
    queryKey: ["purchase", id],
    queryFn: () => fetchPurchase(id!),
    enabled: id !== undefined,
    retry: false,
  });

  if (id === undefined) {
    return <PurchaseFormView initial={emptyForm(todayInSaoPaulo(), person.id)} />;
  }
  if (purchase.isPending) {
    return <p className="p-6 text-slate-600">Carregando…</p>;
  }
  if (purchase.isError) {
    return (
      <main className="mx-auto max-w-xl p-4">
        <h1 className="text-xl font-bold text-slate-900">Compra não encontrada</h1>
        <p className="mt-2 text-slate-700">Ela pode ter sido excluída.</p>
        <Link to="/compras" className="mt-4 inline-block font-medium underline">
          Voltar para as compras
        </Link>
      </main>
    );
  }
  return <PurchaseFormView key={id} purchaseId={id} initial={formFromPurchase(purchase.data)} />;
}

interface ViewProps {
  initial: PurchaseFormState;
  /** Presente na edição. */
  purchaseId?: string;
}

/** Formulário de compra (spec 002). Ordem pensada para lançar com a nota na mão (H1). */
function PurchaseFormView({ initial, purchaseId }: ViewProps) {
  const { person, people } = useCurrentPersonContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const merchantsListId = useId();

  const [form, setForm] = useState<PurchaseFormState>(initial);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicateId, setDuplicateId] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const categories = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
  const merchants = useQuery({ queryKey: ["merchants"], queryFn: fetchMerchants });

  const save = useMutation({
    mutationFn: (body: PurchaseInputRaw) => savePurchase(body, purchaseId),
    onSuccess: afterChange,
    onError: (err) => {
      if (err instanceof ApiError && err.body.error === "duplicate_access_key" && err.body.existingId) {
        // CA-002-05: salvamento bloqueado, com link para a compra que já usa a chave.
        setDuplicateId(err.body.existingId);
        showErrors({ accessKey: DUPLICATE_KEY });
      } else if (err instanceof ApiError && err.body.fields) {
        showErrors(err.body.fields as FormErrors);
      } else {
        setFormError("Não foi possível salvar. Tente de novo.");
      }
    },
  });

  // Exclusão lógica com confirmação (R9, CA-002-10).
  const remove = useMutation({
    mutationFn: () => deletePurchase(purchaseId!),
    onSuccess: afterChange,
    onError: () => {
      setConfirmDelete(false);
      setFormError("Não foi possível excluir. Tente de novo.");
    },
  });

  async function afterChange() {
    await queryClient.invalidateQueries({ queryKey: ["purchases"] });
    await queryClient.invalidateQueries({ queryKey: ["merchants"] });
    if (purchaseId) {
      queryClient.removeQueries({ queryKey: ["purchase", purchaseId] });
    }
    navigate("/compras");
  }

  function showErrors(next: FormErrors) {
    setErrors(next);
    if (DETAIL_FIELDS.some((f) => next[f])) {
      setDetailsOpen(true);
    }
  }

  function set<K extends keyof PurchaseFormState>(key: K, value: PurchaseFormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors(({ [key]: _removed, ...rest }) => rest as FormErrors);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setDuplicateId(null);
    const result = buildPurchaseBody(form);
    if (!result.ok) {
      showErrors(result.errors);
      return;
    }
    save.mutate(result.body);
  }

  const tax = taxTotalDisplay(form);
  const taxEmpty = isTaxEmpty(form);

  const money = (key: "totalCents" | "taxFederalCents" | "taxStateCents" | "taxMunicipalCents") => ({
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
      <h1 className="text-xl font-bold text-slate-900">
        {purchaseId ? "Editar compra" : "Nova compra"}
      </h1>
      <form onSubmit={onSubmit} noValidate className="mt-4 flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data" error={errors.purchaseDate}>
            {(a) => (
              <input
                {...a}
                type="date"
                value={form.purchaseDate}
                onChange={(e) => set("purchaseDate", e.target.value)}
                className={inputClass}
              />
            )}
          </Field>
          <Field label="Valor total pago (R$)" error={errors.totalCents}>
            {(a) => <input {...a} {...money("totalCents")} />}
          </Field>
        </div>

        <Field
          label="Tributos (R$)"
          error={errors.taxTotalCents}
          hint={
            tax.readOnly
              ? "Soma das esferas informadas em “Mais detalhes”."
              : taxEmpty
                ? NOT_INFORMED_HINT
                : "O “valor aproximado dos tributos” da nota."
          }
        >
          {(a) => (
            <input
              {...a}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="vazio = não informado"
              value={tax.value}
              readOnly={tax.readOnly}
              onChange={(e) => set("taxTotalCents", e.target.value)}
              className={inputClass}
            />
          )}
        </Field>

        <Field label="Estabelecimento" error={errors.merchantName}>
          {(a) => (
            <>
              <input
                {...a}
                type="text"
                list={merchantsListId}
                autoComplete="off"
                value={form.merchantName}
                onChange={(e) => set("merchantName", e.target.value)}
                className={inputClass}
              />
              <datalist id={merchantsListId}>
                {(merchants.data ?? []).map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </>
          )}
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Categoria" error={errors.categoryId}>
            {(a) => (
              <select
                {...a}
                value={form.categoryId}
                onChange={(e) => set("categoryId", e.target.value)}
                className={inputClass}
              >
                <option value="">Escolha…</option>
                {(categories.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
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
        </div>

        <details
          open={detailsOpen}
          onToggle={(e) => setDetailsOpen(e.currentTarget.open)}
          className="rounded-lg border border-slate-200 p-3"
        >
          <summary className="cursor-pointer font-medium text-slate-800">Mais detalhes</summary>
          <div className="mt-3 flex flex-col gap-4">
            <Field label="Tipo de documento" error={errors.documentType}>
              {(a) => (
                <select
                  {...a}
                  value={form.documentType}
                  onChange={(e) => set("documentType", e.target.value as DocumentType)}
                  className={inputClass}
                >
                  {DOCUMENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {DOCUMENT_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Chave de acesso (44 caracteres)" error={errors.accessKey}>
              {(a) => (
                <input
                  {...a}
                  type="text"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  value={form.accessKey}
                  onChange={(e) => set("accessKey", e.target.value)}
                  className={inputClass}
                />
              )}
            </Field>
            <Field label="CNPJ do estabelecimento" error={errors.merchantCnpj}>
              {(a) => (
                <input
                  {...a}
                  type="text"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  placeholder="opcional"
                  value={form.merchantCnpj}
                  onChange={(e) => set("merchantCnpj", e.target.value)}
                  className={inputClass}
                />
              )}
            </Field>
            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-medium text-slate-700">
                Tributos por esfera (se a nota mostrar)
              </legend>
              <div className="grid grid-cols-3 gap-2">
                <Field label="Federal" error={errors.taxFederalCents}>
                  {(a) => <input {...a} {...money("taxFederalCents")} />}
                </Field>
                <Field label="Estadual" error={errors.taxStateCents}>
                  {(a) => <input {...a} {...money("taxStateCents")} />}
                </Field>
                <Field label="Municipal" error={errors.taxMunicipalCents}>
                  {(a) => <input {...a} {...money("taxMunicipalCents")} />}
                </Field>
              </div>
            </fieldset>
            <Field label="Origem do valor de tributos" error={errors.taxSource}>
              {(a) => (
                <select
                  {...a}
                  value={taxEmpty ? "desconhecido" : form.taxSource}
                  disabled={taxEmpty}
                  onChange={(e) => set("taxSource", e.target.value as TaxSource)}
                  className={inputClass}
                >
                  {TAX_SOURCES.map((s) => (
                    <option key={s} value={s}>
                      {TAX_SOURCE_LABELS[s]}
                    </option>
                  ))}
                </select>
              )}
            </Field>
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

        {duplicateId && (
          <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900">
            <p>Já existe uma compra com esta chave de acesso. A compra não foi salva.</p>
            <Link to={`/compras/${duplicateId}`} className="mt-1 inline-block font-medium underline">
              Ver compra existente
            </Link>
          </div>
        )}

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
            onClick={() => navigate("/compras")}
            className="rounded-xl border border-slate-300 px-4 py-3 text-slate-900 hover:bg-slate-50"
          >
            Cancelar
          </button>
        </div>

        {purchaseId && (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="self-start rounded-lg px-2 py-2 font-medium text-red-700 hover:bg-red-50"
          >
            Excluir compra
          </button>
        )}
      </form>

      <ConfirmDialog
        open={confirmDelete}
        title="Excluir esta compra?"
        message="Ela some da lista e dos totais. O registro continua guardado no banco."
        confirmLabel="Excluir"
        busy={remove.isPending}
        onConfirm={() => remove.mutate()}
        onCancel={() => setConfirmDelete(false)}
      />
    </main>
  );
}
