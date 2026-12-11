// Una factura subida a una solicitud de pago: sus renglones (lo que se compró y a qué precio).
// En el formulario impreso sale como UN solo ítem, con el rango de números de sus renglones.
import { FileText, Plus, Trash2 } from "lucide-react";
import { descripcionAutomatica } from "@/features/solicitudesPago/ui/DocumentoPedidos";
import { formatBs } from "@/features/solicitudesPago/lib/etiquetas";

export interface RenglonFactura {
  descripcion: string;
  cantidad: string;
  precioUnit: string;
  descuento: string;
}

const inputClassName =
  "w-full rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-highest)] px-3 py-2 text-sm text-[var(--color-on-surface)] outline-none transition focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)]";

const aNumero = (texto: string) => {
  const valor = Number(texto.replace(",", "."));
  return Number.isFinite(valor) ? valor : 0;
};

export const renglonVacio = (): RenglonFactura => ({ descripcion: "", cantidad: "1", precioUnit: "", descuento: "0" });
export const totalRenglon = (r: RenglonFactura) => Math.max(0, Math.round((aNumero(r.cantidad) * aNumero(r.precioUnit) - aNumero(r.descuento)) * 100) / 100);
export const totalFactura = (renglones: RenglonFactura[]) => Math.round(renglones.reduce((s, r) => s + totalRenglon(r), 0) * 100) / 100;
export const descripcionFactura = (renglones: RenglonFactura[]) => descripcionAutomatica(renglones);

interface Props {
  numero: number;
  documento: string;
  onDocumento: (texto: string) => void;
  renglones: RenglonFactura[];
  onRenglones: (renglones: RenglonFactura[]) => void;
  onQuitar: () => void;
  // Nº de ítem que ocupa en el formulario impreso (por ejemplo «1-7»)
  rango: string;
}

export function FacturaRenglones({ numero, documento, onDocumento, renglones, onRenglones, onQuitar, rango }: Props) {
  const cambiar = (indice: number, cambio: Partial<RenglonFactura>) => onRenglones(renglones.map((r, i) => (i === indice ? { ...r, ...cambio } : r)));
  return (
    <div className="space-y-2 rounded-xl border-2 border-[var(--color-primary)]/40 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <FileText size={18} className="shrink-0 text-[var(--color-primary)]" />
        <p className="text-sm font-bold">Factura {numero}</p>
        <label className="flex items-center gap-1.5 text-xs text-[var(--color-on-surface-variant)]">
          Nº
          <input className={`${inputClassName} !w-28 !py-1.5`} value={documento} onChange={(e) => onDocumento(e.target.value)} placeholder="Nº factura" maxLength={60} aria-label={`Número de la factura ${numero}`} />
        </label>
        <span className="rounded-full bg-[var(--color-surface-container-highest)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-on-surface-variant)]">Ítems {rango} del formulario</span>
        <button type="button" onClick={onQuitar} className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[var(--color-error)] hover:bg-[var(--color-error)]/10">
          <Trash2 size={14} /> Quitar factura
        </button>
      </div>
      <div className="hidden grid-cols-12 gap-2 px-1 text-[11px] font-bold uppercase tracking-wider text-[var(--color-on-surface-variant)] sm:grid">
        <span className="col-span-5">Descripción</span>
        <span className="col-span-2">Cant.</span>
        <span className="col-span-2">Precio Bs</span>
        <span className="col-span-1">Desc.</span>
        <span className="col-span-2 text-right">Total</span>
      </div>
      {renglones.map((r, i) => (
        <div key={i} className="grid grid-cols-12 items-center gap-2">
          <input className={`${inputClassName} col-span-12 sm:col-span-5`} placeholder="Descripción" value={r.descripcion} onChange={(e) => cambiar(i, { descripcion: e.target.value })} />
          <input className={`${inputClassName} col-span-3 sm:col-span-2`} inputMode="decimal" placeholder="Cant." value={r.cantidad} onChange={(e) => cambiar(i, { cantidad: e.target.value })} />
          <input className={`${inputClassName} col-span-4 sm:col-span-2`} inputMode="decimal" placeholder="Precio" value={r.precioUnit} onChange={(e) => cambiar(i, { precioUnit: e.target.value })} />
          <input className={`${inputClassName} col-span-2 sm:col-span-1`} inputMode="decimal" placeholder="Desc." value={r.descuento} onChange={(e) => cambiar(i, { descuento: e.target.value })} />
          <div className="col-span-3 flex items-center justify-end gap-1 text-xs font-semibold sm:col-span-2">
            <span className="tabular-nums">{totalRenglon(r).toFixed(2)}</span>
            <button type="button" onClick={() => onRenglones(renglones.length === 1 ? [renglonVacio()] : renglones.filter((_, k) => k !== i))} aria-label="Quitar renglón" className="rounded p-1 text-[var(--color-on-surface-variant)] hover:text-[var(--color-error)]">
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      ))}
      <div className="flex items-center justify-between pt-1">
        <button type="button" onClick={() => onRenglones([...renglones, renglonVacio()])} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary)]">
          <Plus size={14} /> Agregar renglón
        </button>
        <p className="text-sm font-bold tabular-nums">Total factura: {formatBs(totalFactura(renglones))}</p>
      </div>
    </div>
  );
}
