import { useRef, useState } from "react";
import { AlertTriangle, FileDown, FileUp } from "lucide-react";
import {
  descargarFormatoSolicitudVacio,
  leerSolicitudesDeExcel,
  nombreMes,
  nombreRemesaPresupuesto,
  type SolicitudLeida
} from "@/features/presupuestoCaja/lib/solicitudPresupuestoExcel";
import { useImportarPresupuestoCajaMutation } from "@/features/presupuestoCaja/hooks/usePresupuestoCaja";
import { mensajeDeError } from "@/shared/api/core/apiError";
import { useToast } from "@/shared/ui/toast/ToastProvider";

const inputClassName =
  "w-full rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-highest)] px-3 py-2.5 text-sm text-[var(--color-on-surface)] outline-none transition focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)]";

const buttonSecondaryClassName =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--color-outline-variant)] px-3 py-2 text-xs font-semibold text-[var(--color-on-surface-variant)] transition hover:border-[var(--color-primary)] hover:text-[var(--color-on-surface)] disabled:opacity-60";

function bs(valor: number) {
  return valor.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

interface Props {
  cajaId: number | null;
  anio: number;
  mes: number;
  periodoLabel: string;
  // Al crear la remesa, la página se mueve al mes de la remesa para que se vea.
  onCreada?: (anio: number, mes: number) => void;
}

export function SolicitudExcelCard({ cajaId, anio, mes, periodoLabel, onCreada }: Props) {
  const { showError, showSuccess } = useToast();
  const importar = useImportarPresupuestoCajaMutation();
  const selector = useRef<HTMLInputElement>(null);

  const [hojas, setHojas] = useState<SolicitudLeida[]>([]);
  const [hojaElegida, setHojaElegida] = useState(0);
  const [nombre, setNombre] = useState("");
  const [leyendo, setLeyendo] = useState(false);
  const [arrastrando, setArrastrando] = useState(false);

  const hoja = hojas[hojaElegida];
  // El período sale del título del Excel ("... MES DE NOVIEMBRE 2026"); si no
  // lo trae, se usa el que está elegido arriba en la página.
  const mesRemesa = hoja?.mes ?? mes;
  const anioRemesa = hoja?.anio ?? anio;

  function sugerirNombre(h: SolicitudLeida) {
    return h.mes ? nombreRemesaPresupuesto(h.mes) : h.titulo.toUpperCase() || "SOLICITUD";
  }

  async function handleArchivo(archivo: File | undefined) {
    if (!archivo) return;
    setLeyendo(true);
    try {
      const leidas = await leerSolicitudesDeExcel(archivo);
      if (leidas.length === 0) {
        showError('No encontré la tabla de la solicitud (N° / CONCEPTO / CANTIDAD / PRECIO) en ese Excel. Descarga el formato y úsalo tal cual.');
        return;
      }
      setHojas(leidas);
      setHojaElegida(0);
      setNombre(sugerirNombre(leidas[0]!));
    } catch {
      showError("No se pudo leer el archivo. Verifica que sea un Excel (.xlsx).");
    } finally {
      setLeyendo(false);
      if (selector.current) selector.current.value = "";
    }
  }

  function handleElegirHoja(indice: number) {
    setHojaElegida(indice);
    setNombre(sugerirNombre(hojas[indice]!));
  }

  function handleCancelar() {
    setHojas([]);
    setNombre("");
  }

  function handleCrear() {
    if (!hoja) return;
    if (!cajaId) {
      showError("Elige una caja primero.");
      return;
    }
    importar.mutate(
      {
        cajaId,
        anio: anioRemesa,
        mes: mesRemesa,
        nombre: nombre.trim(),
        saldoAnterior: hoja.saldoAnterior,
        partidas: hoja.filas.map((f) => ({ descripcion: f.concepto, cantidad: f.cantidad || undefined, monto: f.monto }))
      },
      {
        onSuccess: (respuesta) => {
          showSuccess(`Remesa "${respuesta.data.nombre}" creada con ${hoja.filas.length} partidas.`);
          handleCancelar();
          onCreada?.(anioRemesa, mesRemesa);
        },
        onError: (error) => showError(mensajeDeError(error, "No se pudo crear la remesa desde el Excel."))
      }
    );
  }

  return (
    <article className="rounded-xl border-2 border-[var(--color-secondary)]/45 bg-[var(--color-secondary)]/[0.07] p-5">
      <div className="mb-1 flex items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--color-secondary)]/20 text-[var(--color-secondary)]">
          <FileUp size={14} />
        </span>
        <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--color-secondary)]">
          Subir la solicitud de presupuesto (Excel)
        </h3>
      </div>
      <p className="mb-4 text-xs text-[var(--color-on-surface-variant)]">
        Es la forma más rápida de crear la remesa del mes: se crea una remesa nueva con una partida por cada fila
        del Excel. Cada remesa también se puede descargar en este mismo formato.
      </p>

      <ol className="mb-4 grid grid-cols-1 gap-2 text-xs text-[var(--color-on-surface-variant)] sm:grid-cols-3">
        {[
          "Descarga el formato en blanco (o usa tu Excel de la solicitud, tal cual).",
          "Llénalo: concepto, cantidad y precio de cada fila.",
          "Súbelo aquí abajo: verás una vista previa y recién ahí se crea la remesa."
        ].map((texto, i) => (
          <li key={texto} className="flex items-start gap-2 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-2.5">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--color-secondary)]/20 text-[11px] font-bold text-[var(--color-secondary)]">
              {i + 1}
            </span>
            <span>{texto}</span>
          </li>
        ))}
      </ol>

      <div className="mb-3">
        <button type="button" onClick={() => descargarFormatoSolicitudVacio(mes, anio)} className={buttonSecondaryClassName}>
          <FileDown size={13} /> Descargar formato en blanco ({periodoLabel})
        </button>
      </div>

      <div
        role="button"
        tabIndex={0}
        onClick={() => selector.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") selector.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastrando(false);
          void handleArchivo(e.dataTransfer.files?.[0]);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
          arrastrando
            ? "border-[var(--color-secondary)] bg-[var(--color-secondary)]/15"
            : "border-[var(--color-secondary)]/50 bg-[var(--color-surface-container-low)] hover:bg-[var(--color-secondary)]/10"
        }`}
      >
        <FileUp size={26} className="text-[var(--color-secondary)]" />
        <span className="text-sm font-bold text-[var(--color-on-surface)]">
          {leyendo ? "Leyendo el Excel..." : hoja ? "Subir otro Excel" : "Haz clic aquí para subir el Excel"}
        </span>
        <span className="text-xs text-[var(--color-on-surface-variant)]">o arrastra el archivo .xlsx hasta este recuadro</span>
        <input
          ref={selector}
          type="file"
          accept=".xlsx,.xls"
          className="hidden"
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => void handleArchivo(e.target.files?.[0])}
        />
      </div>

      {hoja ? (
        <div className="mt-4 space-y-3 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-highest)]/40 p-4">
          {hojas.length > 1 ? (
            <label className="block space-y-1 text-xs font-semibold text-[var(--color-on-surface-variant)]">
              El archivo tiene {hojas.length} hojas: elige cuál cargar
              <select value={hojaElegida} onChange={(e) => handleElegirHoja(Number(e.target.value))} className={inputClassName}>
                {hojas.map((h, i) => (
                  <option key={h.hoja} value={i}>
                    {h.hoja} · {h.titulo || "sin título"} · {h.filas.length} filas · Bs {bs(h.total)}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label className="block space-y-1 text-xs font-semibold text-[var(--color-on-surface-variant)]">
            Nombre de la remesa (período: {nombreMes(mesRemesa)} {anioRemesa})
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} className={inputClassName} />
          </label>

          <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-on-surface-variant)]">Filas a cargar</span>
              <span className="font-mono font-bold">{hoja.filas.length}</span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-on-surface-variant)]">Total presupuesto</span>
              <span className="font-mono font-bold">Bs {bs(hoja.total)}</span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-on-surface-variant)]">
                {hoja.saldoAnterior > 0 ? "Total a solicitar (menos saldo anterior)" : "Total a solicitar"}
              </span>
              <span className="font-mono font-bold">Bs {bs(hoja.total - hoja.saldoAnterior)}</span>
              {hoja.saldoAnterior > 0 ? (
                <span className="block text-[11px] text-[var(--color-on-surface-variant)]">Saldo anterior: Bs {bs(hoja.saldoAnterior)}</span>
              ) : null}
            </div>
          </div>

          {hoja.sinPrecio.length > 0 ? (
            <div className="flex items-start gap-2 rounded-lg border border-[var(--color-warning)]/50 bg-[var(--color-warning)]/10 p-3 text-xs text-[var(--color-warning)]">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              <span>
                {hoja.sinPrecio.length} fila(s) no se cargarán porque no tienen un precio válido:{" "}
                {hoja.sinPrecio.slice(0, 3).join("; ")}
                {hoja.sinPrecio.length > 3 ? "…" : ""}
              </span>
            </div>
          ) : null}

          <div className="max-h-64 overflow-auto rounded-lg border border-[var(--color-border-soft)]">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-[var(--color-surface-container-high)] text-left text-[10px] uppercase tracking-wider text-[var(--color-on-surface-variant)]">
                <tr>
                  <th className="px-2 py-1.5">N°</th>
                  <th className="px-2 py-1.5">Concepto</th>
                  <th className="px-2 py-1.5">Cantidad</th>
                  <th className="px-2 py-1.5 text-right">Precio</th>
                </tr>
              </thead>
              <tbody>
                {hoja.filas.map((f, i) => (
                  <tr key={`${i}-${f.concepto}`} className="border-t border-[var(--color-border-soft)]">
                    <td className="px-2 py-1.5">{i + 1}</td>
                    <td className="px-2 py-1.5">{f.concepto}</td>
                    <td className="px-2 py-1.5">{f.cantidad}</td>
                    <td className="px-2 py-1.5 text-right font-mono">{bs(f.monto)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCrear}
              disabled={importar.isPending || hoja.filas.length === 0 || !nombre.trim()}
              className="rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--color-on-primary)] disabled:opacity-60"
            >
              {importar.isPending ? "Creando..." : "Crear remesa"}
            </button>
            <button type="button" onClick={handleCancelar} disabled={importar.isPending} className={buttonSecondaryClassName}>
              Cancelar
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}
