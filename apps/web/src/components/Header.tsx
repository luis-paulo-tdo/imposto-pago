import type { Person } from "@imposto-pago/shared";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink } from "react-router";

interface Props {
  person: Person;
  people: Person[];
  onChoose: (id: string) => void;
}

/**
 * Mesmo tamanho para o botão da pessoa e o "Nova compra", alinhados à direita. No celular
 * ficam um pouco menores para "Início · Compras · Tributos" caberem em 360 px (spec 003).
 */
const actionSize = "h-10 w-32 sm:w-36 shrink-0 justify-center rounded-lg px-3 text-sm";

function navClass({ isActive }: { isActive: boolean }): string {
  return `shrink-0 rounded-lg px-2 py-2 sm:px-3 ${
    isActive ? "bg-slate-100 font-medium text-slate-900" : "text-slate-600 hover:bg-slate-50"
  }`;
}

/**
 * Cabeçalho com a pessoa atual sempre visível (spec 001, R4) e a navegação (specs 002 e 003).
 * Tocar no nome abre a lista das outras pessoas; escolher troca na hora (CA-001-03).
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
    <header className="border-b border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="font-semibold text-slate-900">
          Imposto Pago
        </Link>
        <div ref={ref} className="relative min-w-0">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label={`Pessoa atual: ${person.name}. Trocar de pessoa`}
            onClick={() => setOpen((v) => !v)}
            className={`flex items-center gap-1 border border-slate-300 text-slate-900 hover:bg-slate-50 ${actionSize}`}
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
              <div className="my-1 border-t border-slate-200" />
              <Link
                to="/categorias"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="block px-4 py-3 text-slate-900 hover:bg-slate-50"
              >
                Categorias
              </Link>
            </div>
          )}
        </div>
      </div>
      <nav
        aria-label="Navegação principal"
        className="flex items-center gap-1 overflow-x-auto pb-2 pl-2 pr-4 text-sm"
      >
        <NavLink to="/" end className={navClass}>
          Início
        </NavLink>
        <NavLink to="/compras" end className={navClass}>
          Compras
        </NavLink>
        <NavLink to="/tributos" end className={navClass}>
          Tributos
        </NavLink>
        <Link
          to="/compras/nova"
          className={`ml-auto inline-flex items-center border border-slate-900 bg-slate-900 font-medium text-white hover:bg-slate-700 ${actionSize}`}
        >
          Nova compra
        </Link>
      </nav>
    </header>
  );
}
