import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, X } from "lucide-react";

export interface SearchSelectOption {
  key: string;
  label: string;
  // Segunda línea más pequeña (detalle que ayuda a distinguir opciones parecidas)
  detail?: string;
  // Etiqueta corta a la derecha (ej. "Proveedor")
  badge?: string;
  // Texto extra por el que se puede buscar pero que no se muestra (ej. código interno)
  searchText?: string;
}

interface SearchSelectProps {
  // Texto que muestra el campo (lo escrito o la opción elegida)
  text: string;
  onTextChange: (texto: string) => void;
  options: SearchSelectOption[];
  onSelect: (option: SearchSelectOption) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  // Si las opciones ya vienen filtradas por el servidor, no se vuelven a filtrar aquí
  filterLocally?: boolean;
  loading?: boolean;
  emptyText?: string;
  // Algo fijo al final de la lista (por ejemplo «crear nuevo»)
  footer?: ReactNode;
  // Muestra una X para vaciar el campo
  clearable?: boolean;
  maxVisible?: number;
  inputClassName?: string;
  ariaLabel?: string;
}

const baseInput =
  "w-full rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-highest)] py-2 pl-3 pr-14 text-sm text-[var(--color-on-surface)] outline-none transition focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] disabled:opacity-60";

const normalizar = (valor: string) =>
  valor.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Campo con lista desplegable y buscador, con el aspecto de un select del sistema.
export function SearchSelect({
  text,
  onTextChange,
  options,
  onSelect,
  placeholder = "Buscar...",
  disabled = false,
  required = false,
  filterLocally = true,
  loading = false,
  emptyText = "Sin resultados.",
  footer,
  clearable = true,
  maxVisible = 30,
  inputClassName,
  ariaLabel
}: SearchSelectProps) {
  const [open, setOpen] = useState(false);
  const [activo, setActivo] = useState(0);
  const contenedor = useRef<HTMLDivElement | null>(null);
  const lista = useRef<HTMLDivElement | null>(null);

  const visibles = useMemo(() => {
    if (!filterLocally) return options.slice(0, maxVisible);
    const buscado = normalizar(text.trim());
    if (!buscado) return options.slice(0, maxVisible);
    return options
      .filter((opcion) => normalizar(`${opcion.label} ${opcion.detail ?? ""} ${opcion.searchText ?? ""}`).includes(buscado))
      .slice(0, maxVisible);
  }, [filterLocally, maxVisible, options, text]);

  useEffect(() => {
    setActivo(0);
  }, [visibles.length, open]);

  // La opción resaltada con el teclado siempre queda a la vista
  useEffect(() => {
    if (!open) return;
    const elemento = lista.current?.querySelector<HTMLElement>(`[data-indice="${activo}"]`);
    elemento?.scrollIntoView({ block: "nearest" });
  }, [activo, open]);

  useEffect(() => {
    if (!open) return;
    function alHacerClic(event: MouseEvent) {
      if (contenedor.current && !contenedor.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", alHacerClic);
    return () => document.removeEventListener("mousedown", alHacerClic);
  }, [open]);

  function elegir(opcion: SearchSelectOption) {
    onSelect(opcion);
    setOpen(false);
  }

  return (
    <div ref={contenedor} className="relative">
      <input
        value={text}
        disabled={disabled}
        required={required}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-expanded={open}
        role="combobox"
        autoComplete="off"
        onChange={(event) => {
          onTextChange(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
            setActivo((actual) => Math.min(actual + 1, Math.max(visibles.length - 1, 0)));
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActivo((actual) => Math.max(actual - 1, 0));
          } else if (event.key === "Enter" && open && visibles[activo]) {
            event.preventDefault();
            elegir(visibles[activo]!);
          } else if (event.key === "Escape" && open) {
            // Cierra solo la lista, no la ventana que la contiene
            event.stopPropagation();
            setOpen(false);
          }
        }}
        className={inputClassName ?? baseInput}
      />
      <div className="pointer-events-none absolute inset-y-0 right-2 flex items-center gap-1 text-[var(--color-on-surface-variant)]">
        {clearable && text && !disabled ? (
          <button
            type="button"
            aria-label="Vaciar"
            className="pointer-events-auto rounded p-0.5 hover:text-[var(--color-on-surface)]"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              onTextChange("");
              setOpen(true);
            }}
          >
            <X size={14} />
          </button>
        ) : null}
        <ChevronDown size={16} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </div>

      {open && !disabled ? (
        <div
          ref={lista}
          role="listbox"
          className="absolute left-0 right-0 z-[60] mt-1 max-h-64 overflow-y-auto rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] py-1 shadow-xl"
        >
          {loading ? (
            <p className="px-3 py-2 text-xs text-[var(--color-on-surface-variant)]">Buscando...</p>
          ) : visibles.length === 0 ? (
            <p className="px-3 py-2 text-xs text-[var(--color-on-surface-variant)]">{emptyText}</p>
          ) : (
            visibles.map((opcion, indice) => (
              <button
                key={opcion.key}
                type="button"
                role="option"
                aria-selected={indice === activo}
                data-indice={indice}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActivo(indice)}
                onClick={() => elegir(opcion)}
                className={`flex w-full items-start justify-between gap-3 px-3 py-2 text-left transition ${
                  indice === activo ? "bg-[var(--color-primary)]/12" : ""
                }`}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-[var(--color-on-surface)]">{opcion.label}</span>
                  {opcion.detail ? (
                    <span className="block truncate text-xs text-[var(--color-on-surface-variant)]">{opcion.detail}</span>
                  ) : null}
                </span>
                {opcion.badge ? (
                  <span className="mt-0.5 shrink-0 rounded-full bg-[var(--color-surface-container-highest)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--color-on-surface-variant)]">
                    {opcion.badge}
                  </span>
                ) : null}
              </button>
            ))
          )}
          {footer && !loading ? (
            <div onMouseDown={(event) => event.preventDefault()} className="border-t border-[var(--color-border-soft)]">
              {footer}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
