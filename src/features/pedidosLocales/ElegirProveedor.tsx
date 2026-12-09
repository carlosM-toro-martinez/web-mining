import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { pedidosApi } from "@/features/pedidosLocales/api";
import { SearchSelect, type SearchSelectOption } from "@/shared/ui/SearchSelect";

export interface ProveedorElegido {
  id: number;
  nombre: string;
}

// «¿A quién se comprará?» — lo elige quien aprueba, es opcional
export function ElegirProveedor({ valor, onChange }: { valor: ProveedorElegido | null; onChange: (p: ProveedorElegido | null) => void }) {
  const [texto, setTexto] = useState(valor?.nombre ?? "");
  const [busqueda, setBusqueda] = useState("");
  useEffect(() => {
    const t = window.setTimeout(() => setBusqueda(valor && texto === valor.nombre ? "" : texto.trim()), 300);
    return () => window.clearTimeout(t);
  }, [texto, valor]);

  const consulta = useQuery({ queryKey: ["pedidosLocales", "proveedores", busqueda], queryFn: () => pedidosApi.proveedores(busqueda), staleTime: 60_000 });
  const lista = consulta.data ?? [];
  const opciones = useMemo<SearchSelectOption[]>(
    () => lista.map((p) => ({ key: String(p.id), label: p.nombre, ...(p.nit ? { detail: `NIT ${p.nit}` } : {}) })),
    [lista]
  );

  return (
    <div className="space-y-1">
      <span className="text-sm">¿A qué proveedor se comprará? <span className="text-[var(--color-on-surface-variant)]">(opcional)</span></span>
      <SearchSelect
        text={texto}
        onTextChange={(t) => {
          setTexto(t);
          if (valor && t !== valor.nombre) onChange(null);
        }}
        options={opciones}
        onSelect={(o) => {
          const p = lista.find((x) => String(x.id) === o.key);
          if (p) {
            setTexto(p.nombre);
            onChange({ id: p.id, nombre: p.nombre });
          }
        }}
        filterLocally={false}
        loading={consulta.isFetching}
        clearable
        placeholder="Escribe el nombre o NIT del proveedor"
        emptyText="No hay proveedores con ese nombre."
        ariaLabel="Proveedor"
      />
    </div>
  );
}
