import type { Person } from "@imposto-pago/shared";
import { useEffect, useRef, useState } from "react";

interface Props {
  person: Person;
  people: Person[];
  onChoose: (id: string) => void;
}

/**
 * Cabeçalho com a pessoa atual sempre visível (spec 001, R4). Tocar no nome abre a
 * lista das outras pessoas; escolher troca na hora (CA-001-03).
 */
export function Header({ person, people, onChoose }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const others = people.filter((p) => p.id !== person.id);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onPointer = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
      <span className="font-semibold text-slate-900">Imposto Pago</span>
      <div ref={ref} className="relative min-w-0">
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`Pessoa atual: ${person.name}. Trocar de pessoa`}
          onClick={() => setOpen((v) => !v)}
          className="flex max-w-[60vw] items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-slate-900 hover:bg-slate-50"
        >
          <span data-testid="current-person" className="truncate">
            {person.name}
          </span>
          <span aria-hidden="true" className="text-slate-500">
            ▾
          </span>
        </button>
        {open && (
          <div
            role="menu"
            aria-label="Trocar de pessoa"
            className="absolute right-0 z-10 mt-2 w-56 max-w-[calc(100vw-2rem)] rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
          >
            <p className="px-4 py-2 text-sm text-slate-500">Trocar para</p>
            {others.map((p) => (
              <button
                key={p.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onChoose(p.id);
                }}
                className="block w-full truncate px-4 py-3 text-left text-slate-900 hover:bg-slate-50"
              >
                {p.name}
              </button>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}
