import { useEffect, useRef, useState } from "react";
import { Download, Printer, X } from "lucide-react";
import type { jsPDF } from "jspdf";
import { crearPdfSolicitudes, exportarSolicitudesExcel, exportarSolicitudesPdf } from "@/features/solicitudesPago/lib/exportFormulario";
import type { SolicitudPago } from "@/features/solicitudesPago/model/solicitudesPago.schema";

const boton =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--color-outline-variant)] px-3 py-2 text-xs font-semibold text-[var(--color-on-surface-variant)] transition hover:border-[var(--color-primary)] hover:text-[var(--color-on-surface)]";

// Qué se muestra en la vista previa: el PDF y cómo descargarlo. Se guarda en un estado
// (identidad estable) para que el PDF se genere una sola vez al abrir.
export interface FuenteVistaPrevia {
  titulo: string;
  subtitulo: string;
  generar: () => jsPDF;
  descargarPdf: () => void;
  descargarExcel?: () => void;
}

interface PropsPdf {
  fuente: FuenteVistaPrevia | null;
  onClose: () => void;
}

// Muestra un PDF tal como saldrá impreso, sin guardar ni descargar nada hasta que se pida.
export function VistaPreviaPdfModal({ fuente, onClose }: PropsPdf) {
  // El PDF generado se guarda junto a su fuente: la ventana no se desmonta al cerrarse y, si
  // quedara la dirección anterior (ya descartada), el visor a veces se quedaba en blanco
  const [generado, setGenerado] = useState<{ fuente: FuenteVistaPrevia; url: string | null } | null>(null);
  const actual = generado && generado.fuente === fuente ? generado : null;
  const url = actual?.url ?? null;
  const error = actual !== null && actual.url === null;
  const marco = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!fuente) return;
    let direccion: string | null = null;
    try {
      direccion = URL.createObjectURL(fuente.generar().output("blob"));
      setGenerado({ fuente, url: direccion });
    } catch {
      setGenerado({ fuente, url: null });
    }
    return () => {
      if (direccion) URL.revokeObjectURL(direccion);
    };
  }, [fuente]);

  useEffect(() => {
    if (!fuente) return;
    // Escape cierra solo la vista previa, no la ventana que está debajo
    function alPulsar(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.stopImmediatePropagation();
      onClose();
    }
    window.addEventListener("keydown", alPulsar, true);
    return () => window.removeEventListener("keydown", alPulsar, true);
  }, [fuente, onClose]);

  if (!fuente) return null;

  function imprimir() {
    const ventana = marco.current?.contentWindow;
    if (!ventana) return;
    ventana.focus();
    ventana.print();
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={fuente.titulo}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex h-[94vh] w-full max-w-5xl flex-col rounded-xl bg-[var(--color-surface-container-high)] shadow-lg">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-soft)] px-5 py-3">
          <div>
            <h2 className="text-base font-bold">{fuente.titulo}</h2>
            <p className="text-xs text-[var(--color-on-surface-variant)]">{fuente.subtitulo}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={boton} onClick={imprimir} disabled={!url}>
              <Printer size={14} /> Imprimir
            </button>
            <button type="button" className={boton} onClick={fuente.descargarPdf}>
              <Download size={14} /> Descargar PDF
            </button>
            {fuente.descargarExcel ? (
              <button type="button" className={boton} onClick={fuente.descargarExcel}>
                <Download size={14} /> Descargar Excel
              </button>
            ) : null}
            <button type="button" onClick={onClose} aria-label="Cerrar vista previa" className="rounded-lg p-1.5 text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container-highest)]">
              <X size={18} />
            </button>
          </div>
        </header>
        <div className="min-h-0 flex-1 bg-neutral-500/20 p-2">
          {error ? (
            <p className="py-10 text-center text-sm text-red-500">No se pudo generar la vista previa.</p>
          ) : url ? (
            <iframe key={url} ref={marco} title={`${fuente.titulo} (PDF)`} src={url} className="h-full w-full rounded bg-white" />
          ) : (
            <p className="py-10 text-center text-sm text-[var(--color-on-surface-variant)]">Generando vista previa...</p>
          )}
        </div>
      </div>
    </div>
  );
}

// Fuente para uno o varios formularios de solicitud
export function fuenteFormularios(solicitudes: SolicitudPago[], subtitulo: string): FuenteVistaPrevia {
  return {
    titulo: "Vista previa del formulario",
    subtitulo,
    generar: () => crearPdfSolicitudes(solicitudes),
    descargarPdf: () => exportarSolicitudesPdf(solicitudes),
    descargarExcel: () => exportarSolicitudesExcel(solicitudes)
  };
}

interface Props {
  // Solicitud a mostrar (puede ser un borrador que todavía no se guardó)
  solicitud: SolicitudPago | null;
  onClose: () => void;
  // true cuando es un borrador sin guardar: se avisa en el encabezado
  esBorrador?: boolean;
}

// Una sola solicitud (detalle y formulario de registro)
export function VistaPreviaFormularioModal({ solicitud, onClose, esBorrador = false }: Props) {
  const [fuente, setFuente] = useState<FuenteVistaPrevia | null>(null);
  useEffect(() => {
    setFuente(solicitud ? fuenteFormularios([solicitud], esBorrador ? "Así saldrá impreso. Todavía no se guardó nada." : "Así sale impreso.") : null);
  }, [solicitud, esBorrador]);
  return <VistaPreviaPdfModal fuente={fuente} onClose={onClose} />;
}
