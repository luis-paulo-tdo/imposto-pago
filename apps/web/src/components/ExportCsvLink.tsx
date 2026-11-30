interface Props {
  href: string;
  /** Lista vazia ou filtro inválido: nada a exportar. */
  disabled: boolean;
}

const base =
  "inline-flex h-10 shrink-0 items-center rounded-lg border px-3 text-sm font-medium";

/**
 * "Exportar CSV" (spec 005): link comum com `download`, montado com os filtros da lista (R4).
 * O navegador baixa o arquivo que a API gera — funciona igual no PC e no celular.
 */
export function ExportCsvLink({ href, disabled }: Props) {
  if (disabled) {
    return (
      <span
        role="link"
        aria-disabled="true"
        className={`${base} cursor-not-allowed border-slate-200 text-slate-400`}
      >
        Exportar CSV
      </span>
    );
  }
  return (
    <a href={href} download className={`${base} border-slate-300 text-slate-900 hover:bg-slate-50`}>
      Exportar CSV
    </a>
  );
}
