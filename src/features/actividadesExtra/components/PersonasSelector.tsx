import { useMemo, useState } from "react";
import { Search, UsersRound, X } from "lucide-react";
import { inputTarea } from "@/features/tareas/components/TareaModal";
import type { Personas } from "@/features/actividadesExtra/model/actividadesExtra.schema";

type Persona = Personas["personas"][number];

const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

interface Props {
  personas: Persona[];
  value: number[];
  onChange: (ids: number[]) => void;
  // Si se indica, se ofrece agregar de una vez a toda esa área
  areaId?: number | null;
  areaNombre?: string | null;
  // Personas que no se pueden elegir (por ejemplo, las que ya estaban anotadas)
  excluir?: number[];
  placeholder?: string;
}

// Elegir varias personas: se busca por nombre o área y se agregan como etiquetas.
export function PersonasSelector({ personas, value, onChange, areaId, areaNombre, excluir = [], placeholder = "Buscar por nombre o área..." }: Props) {
  const [texto, setTexto] = useState("");
  const porId = useMemo(() => new Map(personas.map((p) => [p.id, p])), [personas]);
  const elegidos = new Set(value);
  const fuera = new Set(excluir);

  const coincidencias = useMemo(() => {
    const q = normalizar(texto.trim());
    if (!q) return [];
    return personas
      .filter((p) => !elegidos.has(p.id) && !fuera.has(p.id) && normalizar(`${p.nombre} ${p.areaNombre ?? ""}`).includes(q))
      .slice(0, 30);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto, personas, value, excluir]);

  const delArea = areaId ? personas.filter((p) => p.areaId === areaId && !elegidos.has(p.id) && !fuera.has(p.id)) : [];

  return (
    <div className="space-y-2">
      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((id) => (
            <li key={id} className="inline-flex items-center gap-1 rounded-full bg-[var(--color-primary)]/14 py-1 pl-3 pr-1.5 text-xs font-semibold text-[var(--color-primary)]">
              {porId.get(id)?.nombre ?? `Persona #${id}`}
              <button type="button" onClick={() => onChange(value.filter((x) => x !== id))} aria-label={`Quitar a ${porId.get(id)?.nombre ?? id}`} className="rounded-full p-0.5 hover:bg-[var(--color-primary)]/25">
                <X size={12} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="relative">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-on-surface-variant)]" />
        <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={placeholder} className={`${inputTarea} pl-9`} aria-label="Buscar personas" />
      </div>

      {texto.trim() ? (
        coincidencias.length > 0 ? (
          <ul className="max-h-48 overflow-y-auto rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)]">
            {coincidencias.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => {
                    onChange([...value, p.id]);
                    setTexto("");
                  }}
                  className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-[var(--color-primary)]/10"
                >
                  <span className="font-semibold">{p.nombre}</span>
                  <span className="text-xs text-[var(--color-on-surface-variant)]">{p.areaNombre ?? "Sin área"}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-[var(--color-on-surface-variant)]">No se encontró a nadie con ese nombre.</p>
        )
      ) : null}

      {delArea.length > 0 ? (
        <button type="button" onClick={() => onChange([...value, ...delArea.map((p) => p.id)])} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-primary)] hover:underline">
          <UsersRound size={14} /> Agregar a toda el área {areaNombre ?? ""} ({delArea.length})
        </button>
      ) : null}
    </div>
  );
}
