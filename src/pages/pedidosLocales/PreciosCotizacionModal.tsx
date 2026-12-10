import { useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, FileUp, Loader2 } from "lucide-react";
import { pedidosApi, type Cotizacion } from "@/features/pedidosLocales/api";
import { codigoCotizacion } from "@/features/pedidosLocales/cotizacionPdf";
import { leerNumero, leerTextoDeArchivo, proponerPrecios, type Confianza } from "@/features/pedidosLocales/leerProforma";
import { cantidadTexto } from "@/features/pedidosLocales/ui";
import { mensajeDeError } from "@/shared/api/core/apiError";
import { Modal } from "@/shared/ui/Modal";
import { useToast } from "@/shared/ui/toast/ToastProvider";

type Fila = { lineaId: string; precio: string; confianza: Confianza | null; leido: string | null; coincidencia: number | null };

const dinero = (n: number) => n.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const aNumero = (t: string) => (t.trim() === "" ? null : leerNumero(t));

const ETIQUETA: Record<Confianza, { texto: string; clase: string }> = {
  alta: { texto: "Leído", clase: "bg-[color-mix(in_srgb,var(--color-success)_22%,transparent)] text-[var(--color-success)]" },
  media: { texto: "Revisa", clase: "bg-[color-mix(in_srgb,var(--color-warning)_28%,transparent)]" },
  baja: { texto: "Dudoso", clase: "bg-[color-mix(in_srgb,var(--color-warning)_28%,transparent)]" },
  ninguna: { texto: "No encontrado", clase: "bg-[color-mix(in_srgb,var(--color-error)_18%,transparent)] text-[var(--color-error)]" }
};

export function PreciosCotizacionModal({ cotizacion, onClose, onGuardado }: { cotizacion: Cotizacion; onClose: () => void; onGuardado: () => void }) {
  const { showError, showSuccess } = useToast();
  const entrada = useRef<HTMLInputElement>(null);
  const [filas, setFilas] = useState<Fila[]>(
    cotizacion.lineas.map((l) => ({ lineaId: l.id, precio: l.precioUnit != null ? String(l.precioUnit) : "", confianza: null, leido: null, coincidencia: null }))
  );
  const [leyendo, setLeyendo] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [archivo, setArchivo] = useState<string | null>(null);

  const cambiar = (i: number, precio: string) => setFilas((f) => f.map((x, k) => (k === i ? { ...x, precio, confianza: x.confianza === "ninguna" ? null : x.confianza } : x)));

  const leer = async (file: File) => {
    setArchivo(file.name);
    try {
      const texto = await leerTextoDeArchivo(file, setLeyendo);
      console.debug("Proforma leída (renglones):", texto);
      const propuestas = proponerPrecios(texto, cotizacion.lineas);
      const porLinea = new Map(propuestas.map((p) => [p.lineaId, p]));
      setFilas((actuales) =>
        actuales.map((f) => {
          const p = porLinea.get(f.lineaId);
          if (!p) return f;
          if (p.precioUnit == null) return { ...f, confianza: "ninguna", leido: p.textoLeido, coincidencia: p.coincidencia || null };
          return { lineaId: f.lineaId, precio: String(p.precioUnit), confianza: p.confianza, leido: p.textoLeido, coincidencia: p.coincidencia };
        })
      );
      const hallados = propuestas.filter((p) => p.precioUnit != null).length;
      if (texto.length === 0) showError("No se pudo leer nada del archivo. Prueba con una foto más clara o pon los precios a mano.");
      else if (hallados === 0) showError("Se leyó el documento, pero no se reconoció ningún producto. Pon los precios a mano.");
      else showSuccess(`Se encontraron ${hallados} de ${cotizacion.lineas.length}. Revisa los precios antes de guardar.`);
    } catch (error) {
      console.error("Lectura de proforma:", error);
      const detalle = error instanceof Error && error.message ? ` (${error.message.slice(0, 120)})` : "";
      showError(`No se pudo leer el archivo${detalle}. Pon los precios a mano o prueba con otro archivo.`);
    } finally {
      setLeyendo(null);
    }
  };

  const total = filas.reduce((acc, f, i) => {
    const p = aNumero(f.precio);
    return p == null ? acc : acc + p * cotizacion.lineas[i]!.cantidad;
  }, 0);
  const conPrecio = filas.filter((f) => aNumero(f.precio) != null).length;
  const hayInvalido = filas.some((f) => f.precio.trim() !== "" && (aNumero(f.precio) == null || (aNumero(f.precio) ?? 0) < 0));

  const guardar = async () => {
    setGuardando(true);
    try {
      await pedidosApi.guardarPreciosCotizacion(
        cotizacion.id,
        filas.map((f) => ({ lineaId: f.lineaId, precioUnit: aNumero(f.precio) }))
      );
      showSuccess("Precios guardados.");
      onGuardado();
      onClose();
    } catch (error) {
      showError(mensajeDeError(error, "No se pudieron guardar los precios."));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal titulo={`Precios de ${codigoCotizacion(cotizacion)}`} descripcion={`${cotizacion.proveedor.nombre}. Sube su proforma y los precios se llenan solos; revísalos antes de guardar.`} onClose={onClose} anchoClassName="max-w-3xl">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-dashed border-[var(--color-outline-variant)] p-3">
          <input
            ref={entrada}
            type="file"
            accept="image/*,application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void leer(f);
            }}
          />
          <button type="button" disabled={leyendo != null} onClick={() => entrada.current?.click()} className="flex items-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-[var(--color-on-primary)] disabled:opacity-50">
            {leyendo ? <Loader2 size={18} className="animate-spin" /> : <FileUp size={18} />} Subir foto o PDF de la proforma
          </button>
          <span className="min-w-0 flex-1 text-sm text-[var(--color-on-surface-variant)]">{leyendo ?? (archivo ? `Archivo: ${archivo}` : "También puedes escribir los precios a mano.")}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-sm">
            <thead>
              <tr className="text-left text-xs text-[var(--color-on-surface-variant)]">
                <th className="pb-1 pr-2 font-semibold">Producto</th>
                <th className="pb-1 pr-2 text-right font-semibold">Cant.</th>
                <th className="pb-1 pr-2 font-semibold">Precio unitario</th>
                <th className="pb-1 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody>
              {cotizacion.lineas.map((l, i) => {
                const f = filas[i]!;
                const p = aNumero(f.precio);
                const malo = f.precio.trim() !== "" && p == null;
                return (
                  <tr key={l.id} className="border-t border-[var(--color-border-soft)] align-top">
                    <td className="py-2 pr-2">
                      <p className="font-medium">{l.descripcion}</p>
                      {f.confianza ? (
                        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs">
                          <span className={`rounded-full px-2 py-0.5 font-semibold ${ETIQUETA[f.confianza].clase}`}>{ETIQUETA[f.confianza].texto}</span>
                          {f.coincidencia != null && f.coincidencia > 0 ? <span className="font-semibold" title="Qué tanto se parece el nombre pedido al de la proforma">Nombre {Math.round(f.coincidencia * 100)}%</span> : null}
                          {f.leido ? <span className="break-words text-[var(--color-on-surface-variant)]">«{f.leido}»</span> : null}
                        </p>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap py-2 pr-2 text-right">
                      {cantidadTexto(l.cantidad)} {l.unidad}
                    </td>
                    <td className="py-2 pr-2">
                      <input
                        inputMode="decimal"
                        value={f.precio}
                        onChange={(e) => cambiar(i, e.target.value)}
                        placeholder="0.00"
                        aria-label={`Precio unitario de ${l.descripcion}`}
                        className={`w-28 rounded-lg border bg-[var(--color-surface-container)] px-2 py-1.5 text-right ${malo ? "border-[var(--color-error)]" : "border-[var(--color-outline-variant)]"}`}
                      />
                    </td>
                    <td className="whitespace-nowrap py-2 text-right font-semibold">{p != null ? dinero(p * l.cantidad) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border-soft)] pt-3">
          <div>
            <p className="text-xs text-[var(--color-on-surface-variant)]">
              {conPrecio} de {cotizacion.lineas.length} con precio
            </p>
            <p className="text-lg font-bold">Total: Bs {dinero(total)}</p>
          </div>
          <div className="flex items-center gap-2">
            {hayInvalido ? (
              <span className="flex items-center gap-1 text-xs text-[var(--color-error)]">
                <AlertTriangle size={14} /> Hay un precio mal escrito
              </span>
            ) : null}
            <button type="button" onClick={onClose} className="rounded-xl border border-[var(--color-outline-variant)] px-4 py-2 text-sm font-semibold">
              Cancelar
            </button>
            <button type="button" disabled={guardando || hayInvalido || leyendo != null} onClick={() => void guardar()} className="flex items-center gap-1.5 rounded-xl bg-[var(--color-success)] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
              <CheckCircle2 size={16} /> {guardando ? "Guardando…" : "Guardar precios"}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
