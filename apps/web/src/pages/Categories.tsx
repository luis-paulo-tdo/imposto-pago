import type { CategoryUsage } from "@imposto-pago/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Field, inputClass } from "../components/Field";
import {
  ApiError,
  createCategory,
  deleteCategory,
  fetchCategoryUsage,
  renameCategory,
} from "../lib/api";

const buttonClass =
  "rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 hover:bg-slate-50 disabled:opacity-60";
const primaryClass =
  "rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60";

/** Mensagem pt-BR do erro da API (campo, mensagem pronta ou genérica). */
function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    return err.body.fields?.name ?? err.body.message ?? "Não foi possível salvar. Tente de novo.";
  }
  return "Não foi possível salvar. Tente de novo.";
}

/**
 * Tela de categorias (spec 005): criar, renomear e apagar. Só a categoria sem compras pode ser
 * apagada (R5); "Outros" é fixa (R6). Não existe arquivar (R2).
 */
export function Categories() {
  const queryClient = useQueryClient();
  const usage = useQuery({ queryKey: ["category-usage"], queryFn: fetchCategoryUsage });

  const [newName, setNewName] = useState("");
  const [createError, setCreateError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(null);
  const [toDelete, setToDelete] = useState<CategoryUsage | null>(null);

  /** Categorias aparecem no formulário, no filtro, nas listas e no painel (nome atual — R7). */
  async function refresh() {
    await Promise.all(
      ["category-usage", "categories", "purchases", "dashboard"].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setCreateError(undefined);
    try {
      await createCategory(newName);
      setNewName("");
      await refresh();
    } catch (err) {
      setCreateError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function onRename(e: FormEvent) {
    e.preventDefault();
    if (!editing) {
      return;
    }
    setBusy(true);
    setRowError(null);
    try {
      await renameCategory(editing.id, editing.name);
      setEditing(null);
      await refresh();
    } catch (err) {
      setRowError({ id: editing.id, message: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  async function onDelete() {
    if (!toDelete) {
      return;
    }
    const category = toDelete;
    setBusy(true);
    setRowError(null);
    try {
      await deleteCategory(category.id);
    } catch (err) {
      // Ex.: alguém lançou uma compra nela nesse meio-tempo (409 "Categoria em uso…").
      setRowError({ id: category.id, message: errorMessage(err) });
    } finally {
      setToDelete(null);
      setBusy(false);
      await refresh();
    }
  }

  return (
    <main className="mx-auto max-w-3xl p-4">
      <h1 className="text-xl font-bold text-slate-900">Categorias</h1>
      <p className="mt-1 text-sm text-slate-600">
        Só dá para apagar uma categoria sem compras. "Outros" é fixa.
      </p>

      <form onSubmit={onCreate} className="mt-4 flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Field label="Nova categoria" error={createError}>
            {(a) => (
              <input
                {...a}
                value={newName}
                maxLength={60}
                onChange={(e) => {
                  setNewName(e.target.value);
                  setCreateError(undefined);
                }}
                className={inputClass}
              />
            )}
          </Field>
        </div>
        <button type="submit" disabled={busy} className={`${primaryClass} mb-px shrink-0 self-end`}>
          Adicionar
        </button>
      </form>

      {usage.isError && (
        <p role="alert" className="mt-6 text-red-700">
          Não foi possível carregar as categorias.
        </p>
      )}
      {usage.data && (
        <ul aria-label="Categorias" className="mt-6 flex flex-col divide-y divide-slate-200">
          {usage.data.map((c) => (
            <li key={c.id} data-testid="category" className="py-3">
              {editing?.id === c.id ? (
                <form onSubmit={onRename} className="flex flex-wrap items-end gap-2">
                  <div className="min-w-0 flex-1 basis-40">
                    <Field
                      label={`Novo nome de ${c.name}`}
                      error={rowError?.id === c.id ? rowError.message : undefined}
                    >
                      {(a) => (
                        <input
                          {...a}
                          autoFocus
                          value={editing.name}
                          maxLength={60}
                          onChange={(e) => setEditing({ id: c.id, name: e.target.value })}
                          className={inputClass}
                        />
                      )}
                    </Field>
                  </div>
                  <div className="flex gap-2">
                    <button type="submit" disabled={busy} className={primaryClass}>
                      Salvar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(null);
                        setRowError(null);
                      }}
                      className={buttonClass}
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words font-medium text-slate-900">{c.name}</p>
                    <p className="text-sm text-slate-600">
                      {c.purchaseCount} {c.purchaseCount === 1 ? "compra" : "compras"}
                      {c.fixed && " · fixa"}
                      {!c.fixed && c.purchaseCount > 0 && " · em uso"}
                    </p>
                    {rowError?.id === c.id && (
                      <p role="alert" className="text-sm text-red-700">
                        {rowError.message}
                      </p>
                    )}
                  </div>
                  {!c.fixed && (
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        aria-label={`Renomear ${c.name}`}
                        onClick={() => {
                          setEditing({ id: c.id, name: c.name });
                          setRowError(null);
                        }}
                        className={buttonClass}
                      >
                        Renomear
                      </button>
                      {c.purchaseCount === 0 && (
                        <button
                          type="button"
                          aria-label={`Apagar ${c.name}`}
                          onClick={() => setToDelete(c)}
                          className={`${buttonClass} text-red-700`}
                        >
                          Apagar
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Apagar categoria?"
        message={toDelete ? `Apagar a categoria ${toDelete.name}?` : ""}
        confirmLabel="Apagar"
        busy={busy}
        onConfirm={() => void onDelete()}
        onCancel={() => setToDelete(null)}
      />
    </main>
  );
}
