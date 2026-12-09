import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { mensajeDeError } from "@/shared/api/core/apiError";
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
  const qc = useQueryClient();
  const [nuevo, setNuevo] = useState(false);
  const [nit, setNit] = useState("");
  const [creando, setCreando] = useState(false);
  const [errorNuevo, setErrorNuevo] = useState("");
  const escrito = texto.trim();
  const puedeCrear = !valor && escrito.length >= 2 && !consulta.isFetching && !lista.some((p) => p.nombre.toLowerCase() === escrito.toLowerCase());
  const crear = async () => {
    setCreando(true);
    setErrorNuevo("");
    try {
      const p = await pedidosApi.crearProveedor(escrito, nit.trim() || null);
      await qc.invalidateQueries({ queryKey: ["pedidosLocales", "proveedores"] });
      setTexto(p.nombre);
      onChange({ id: p.id, nombre: p.nombre });
      setNuevo(false);
      setNit("");
    } catch (e) {
      setErrorNuevo(mensajeDeError(e, "No se pudo crear el proveedor."));
    } finally {
      setCreando(false);
    }
  };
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
        footer={
          puedeCrear && !nuevo ? (
            <button type="button" onClick={() => setNuevo(true)} className="flex w-full items-center gap-1.5 px-3 py-2 text-left text-xs font-semibold text-[var(--color-primary)]">
              <UserPlus size={14} /> No está en la lista: crear «{escrito}» como proveedor nuevo
            </button>
          ) : null
        }
      />
      {puedeCrear && nuevo ? (
        nuevo ? (
          <div className="space-y-2 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container)] p-2">
            <p className="text-xs">
              Se creará el proveedor nuevo <b>{escrito}</b>. Después se podrá completar en Proveedores.
            </p>
            <input
              value={nit}
              onChange={(e) => setNit(e.target.value)}
              placeholder="NIT (si lo sabes)"
              className="w-full rounded-lg border border-[var(--color-outline-variant)] bg-[var(--color-surface-container-highest)] px-3 py-1.5 text-sm"
            />
            {errorNuevo ? <p className="text-xs text-[var(--color-error)]">{errorNuevo}</p> : null}
            <div className="flex gap-3 text-sm font-semibold">
              <button type="button" disabled={creando} onClick={() => void crear()} className="text-[var(--color-primary)] disabled:opacity-50">
                {creando ? "Creando…" : "Crear y elegir"}
              </button>
              <button type="button" onClick={() => setNuevo(false)} className="text-[var(--color-on-surface-variant)]">
                Cancelar
              </button>
            </div>
          </div>
        ) : null
      ) : null}
    </div>
  );
}
