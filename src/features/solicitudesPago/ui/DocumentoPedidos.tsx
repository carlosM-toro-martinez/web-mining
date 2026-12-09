// Un documento (factura o cotización) de una solicitud de pago armado con pedidos
// locales aprobados: se eligen las líneas que paga ese documento y, por cada una,
// cuánto se compra y cuánto cuesta.
import { useMemo, useState } from "react";
import { ClipboardList, Plus, Search, Trash2, X } from "lucide-react";
import type { LineaPorComprar } from "@/features/pedidosLocales/api";
import { formatBs } from "@/features/solicitudesPago/lib/etiquetas";

export interface LineaDocumento {
  pedidoLineaId: string;
  descripcion: string;
  unidad: string;
  pedidoNumero: number;
  area: string;
  solicitante: string;
  cantidad: string;
  monto: string;
  // El proveedor no tiene más: lo que falta no se comprará
  cerrarFaltante?: boolean;
}

const inputClassName =
  "w-full rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-highest)] px-3 py-2 text-sm text-[var(--color-on-surface)] outline-none transition focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)]";

export const aNumero = (texto: string) => {
  const valor = Number(texto.replace(",", "."));
  return Number.isFinite(valor) ? valor : 0;
};

const numeroPedido = (n: number) => `N° ${String(n).padStart(4, "0")}`;
const cant = (n: number) => (Number.isInteger(n) ? String(n) : n.toLocaleString("es-BO", { maximumFractionDigits: 2 }));
const normalizar = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

// Igual que el servidor: los nombres sin repetir, separados por guiones
export function descripcionAutomatica(lineas: Pick<LineaDocumento, "descripcion">[]) {
  return [...new Set(lineas.map((l) => l.descripcion.trim()).filter(Boolean))].join(" - ");
}

export const totalDocumento = (lineas: LineaDocumento[]) => Math.round(lineas.reduce((s, l) => s + aNumero(l.monto), 0) * 100) / 100;

interface Props {
  numero: number;
  documento: string;
  onDocumento: (texto: string) => void;
  descripcion: string;
  onDescripcion: (texto: string) => void;
  lineas: LineaDocumento[];
  onLineas: (lineas: LineaDocumento[]) => void;
  onQuitar: () => void;
  // Lo aprobado que se puede comprar, y cuánto queda de cada línea para este documento
  disponibles: LineaPorComprar[];
  libreDe: (pedidoLineaId: string) => number;
  cargando: boolean;
  errorCarga: boolean;
  // Proveedor elegido como beneficiario: lo aprobado para él sale primero
  proveedorId?: number | null;
}

export function DocumentoPedidos({
  numero,
  documento,
  onDocumento,
  descripcion,
  onDescripcion,
  lineas,
  onLineas,
  onQuitar,
  disponibles,
  libreDe,
  cargando,
  errorCarga,
  proveedorId = null
}: Props) {
  const [eligiendo, setEligiendo] = useState(lineas.length === 0);
  const [buscar, setBuscar] = useState("");

  const opciones = useMemo(() => {
    const q = normalizar(buscar.trim());
    const enEste = new Set(lineas.map((l) => l.pedidoLineaId));
    const lista = disponibles.filter((d) => {
      if (enEste.has(d.id) || libreDe(d.id) <= 0) return false;
      if (!q) return true;
      const texto = normalizar(`${d.descripcion} ${d.pedido.area.nombre} ${d.pedido.solicitante.nombre} ${d.proveedor?.nombre ?? ""} ${d.pedido.numero} ${d.producto?.codigo ?? ""}`);
      return q.split(/\s+/).every((p) => texto.includes(p));
    });
    // Lo que se aprobó para el proveedor de esta solicitud va primero
    return proveedorId ? [...lista.filter((d) => d.proveedor?.id === proveedorId), ...lista.filter((d) => d.proveedor?.id !== proveedorId)] : lista;
  }, [buscar, disponibles, lineas, libreDe, proveedorId]);

  const agregar = (d: LineaPorComprar) =>
    onLineas([
      ...lineas,
      {
        pedidoLineaId: d.id,
        descripcion: d.descripcion,
        unidad: d.unidad,
        pedidoNumero: d.pedido.numero,
        area: d.pedido.area.nombre,
        solicitante: d.pedido.solicitante.nombre,
        cantidad: cant(libreDe(d.id)),
        monto: ""
      }
    ]);

  const cambiar = (i: number, cambio: Partial<LineaDocumento>) => onLineas(lineas.map((l, j) => (j === i ? { ...l, ...cambio } : l)));
  const subtotal = totalDocumento(lineas);
  const automatica = descripcionAutomatica(lineas);

  return (
    <div className="space-y-3 rounded-xl border-2 border-[var(--color-primary)]/40 bg-[var(--color-surface-container)] p-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--color-primary)]">
          <ClipboardList size={18} /> Documento {numero} · de pedidos locales
        </div>
        <div className="ml-auto flex items-center gap-2">
          <label className="text-xs font-semibold text-[var(--color-on-surface-variant)]" htmlFor={`doc-${numero}`}>
            Factura / cotización Nº
          </label>
          <input
            id={`doc-${numero}`}
            value={documento}
            onChange={(e) => onDocumento(e.target.value)}
            maxLength={60}
            placeholder="Ej: 132"
            className={`${inputClassName} w-32`}
          />
          <button type="button" onClick={onQuitar} aria-label="Quitar documento" className="rounded p-1.5 text-[var(--color-on-surface-variant)] hover:text-[var(--color-error)]">
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {lineas.length > 0 ? (
        <div className="space-y-2">
          <div className="hidden grid-cols-12 gap-2 px-1 text-[11px] font-bold uppercase tracking-wider text-[var(--color-on-surface-variant)] sm:grid">
            <span className="col-span-6">Lo pedido</span>
            <span className="col-span-3">Cantidad que se compra</span>
            <span className="col-span-3">Cuánto cuesta (Bs)</span>
          </div>
          {lineas.map((l, i) => {
            const maximo = libreDe(l.pedidoLineaId);
            const cantidad = aNumero(l.cantidad);
            const excede = cantidad > maximo + 0.0001;
            const monto = aNumero(l.monto);
            return (
              <div key={l.pedidoLineaId} className="grid grid-cols-12 items-start gap-2 rounded-lg bg-[var(--color-surface-container-high)] p-2">
                <div className="col-span-12 min-w-0 sm:col-span-6">
                  <p className="text-sm font-semibold leading-snug">{l.descripcion}</p>
                  <p className="text-xs text-[var(--color-on-surface-variant)]">
                    Pedido {numeroPedido(l.pedidoNumero)} · {l.area} · {l.solicitante}
                  </p>
                </div>
                <div className="col-span-5 sm:col-span-3">
                  <div className="flex items-center gap-1.5">
                    <input
                      inputMode="decimal"
                      value={l.cantidad}
                      onChange={(e) => cambiar(i, { cantidad: e.target.value })}
                      aria-label={`Cantidad de ${l.descripcion}`}
                      className={`${inputClassName} ${excede ? "border-[var(--color-error)]" : ""}`}
                    />
                    <span className="shrink-0 text-xs">{l.unidad}</span>
                  </div>
                  <p className={`mt-0.5 text-[11px] ${excede ? "font-semibold text-[var(--color-error)]" : "text-[var(--color-on-surface-variant)]"}`}>
                    {excede ? `Máximo ${cant(maximo)}` : `Faltan comprar ${cant(maximo)}`}
                  </p>
                  {cantidad > 0 && cantidad < maximo - 0.0001 ? (
                    <label className="mt-1 flex cursor-pointer items-start gap-1.5 rounded-md bg-[color-mix(in_srgb,var(--color-warning)_16%,transparent)] px-2 py-1 text-[11px] font-semibold">
                      <input type="checkbox" className="mt-0.5" checked={Boolean(l.cerrarFaltante)} onChange={(e) => cambiar(i, { cerrarFaltante: e.target.checked })} />
                      <span>
                        Es todo lo que había: no comprar los {cant(Math.round((maximo - cantidad) * 100) / 100)} que faltan. A quien lo pidió se le avisa que llegará incompleto.
                      </span>
                    </label>
                  ) : null}
                </div>
                <div className="col-span-6 sm:col-span-3">
                  <input
                    inputMode="decimal"
                    value={l.monto}
                    onChange={(e) => cambiar(i, { monto: e.target.value })}
                    placeholder="0.00"
                    aria-label={`Monto de ${l.descripcion}`}
                    className={inputClassName}
                  />
                  {monto > 0 && cantidad > 0 ? (
                    <p className="mt-0.5 text-[11px] text-[var(--color-on-surface-variant)]">
                      {(monto / cantidad).toFixed(2)} Bs por {l.unidad}
                    </p>
                  ) : null}
                </div>
                <div className="col-span-1 flex justify-end sm:col-span-12 sm:-mt-1 sm:justify-end">
                  <button
                    type="button"
                    onClick={() => onLineas(lineas.filter((_, j) => j !== i))}
                    aria-label={`Quitar ${l.descripcion}`}
                    className="rounded p-1 text-xs text-[var(--color-on-surface-variant)] hover:text-[var(--color-error)]"
                  >
                    <X size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {eligiendo ? (
        <div className="space-y-2 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] p-2">
          <div className="flex items-center gap-2">
            <Search size={16} className="shrink-0 text-[var(--color-on-surface-variant)]" />
            <input
              value={buscar}
              onChange={(e) => setBuscar(e.target.value)}
              placeholder="Buscar lo aprobado: producto, área, quién pidió o Nº de pedido"
              className={inputClassName}
              autoFocus
            />
            {lineas.length > 0 ? (
              <button type="button" onClick={() => setEligiendo(false)} className="shrink-0 rounded-lg px-2 py-1.5 text-xs font-semibold hover:bg-[var(--color-surface-container-highest)]">
                Listo
              </button>
            ) : null}
          </div>
          <div className="max-h-64 space-y-1 overflow-y-auto">
            {cargando ? (
              <p className="p-2 text-sm text-[var(--color-on-surface-variant)]">Cargando lo aprobado…</p>
            ) : errorCarga ? (
              <p className="p-2 text-sm text-[var(--color-error)]">No se pudo cargar lo aprobado. Cierra y vuelve a abrir el formulario.</p>
            ) : opciones.length === 0 ? (
              <p className="p-2 text-sm text-[var(--color-on-surface-variant)]">
                {buscar ? "Nada aprobado coincide con eso." : "No hay nada aprobado pendiente de compra."}
              </p>
            ) : (
              opciones.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => agregar(d)}
                  className="flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left hover:bg-[var(--color-surface-container-highest)]"
                >
                  <Plus size={16} className="mt-0.5 shrink-0 text-[var(--color-primary)]" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold leading-snug">
                      {d.descripcion} <span className="font-normal text-[var(--color-on-surface-variant)]">· faltan {cant(libreDe(d.id))} {d.unidad}</span>
                    </span>
                    <span className="block text-xs text-[var(--color-on-surface-variant)]">
                      Pedido {numeroPedido(d.pedido.numero)} · {d.pedido.area.nombre} · {d.pedido.solicitante.nombre}
                      {d.proveedor ? (
                        <span className={proveedorId && d.proveedor.id === proveedorId ? "font-bold text-[var(--color-success)]" : ""}>
                          {` · Comprar a: ${d.proveedor.nombre}${proveedorId && d.proveedor.id === proveedorId ? " (este proveedor)" : ""}`}
                        </span>
                      ) : null}
                      {d.comprado > 0 ? ` · ya se compró ${cant(d.comprado)} de ${cant(d.aprobada)}` : ""}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setEligiendo(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-[var(--color-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--color-primary)] hover:bg-[var(--color-primary)]/10"
        >
          <Plus size={14} /> Agregar más cosas aprobadas a este documento
        </button>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
        <div className="sm:col-span-3">
          <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[var(--color-on-surface-variant)]">Descripción que se imprime (opcional)</label>
          <input
            value={descripcion}
            onChange={(e) => onDescripcion(e.target.value)}
            maxLength={2000}
            placeholder={automatica || "Se arma sola con los nombres de lo elegido"}
            className={inputClassName}
          />
        </div>
        <div className="flex flex-col justify-end text-right">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-on-surface-variant)]">Subtotal</span>
          <span className="text-lg font-bold tabular-nums">{formatBs(subtotal)}</span>
        </div>
      </div>
    </div>
  );
}
