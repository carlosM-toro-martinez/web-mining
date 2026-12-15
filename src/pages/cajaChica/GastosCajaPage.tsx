import { FormEvent, type ReactNode, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  FileWarning,
  Ban,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Copy,
  Eye,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Upload,
  Wallet,
  X
} from "lucide-react";
import {
  useAnularGastoCajaMutation,
  useClasificarGastosCajaMutation,
  useCreateGastoCajaMutation,
  useGastosCajaQuery,
  useImportarGastosCajaExcelMutation,
  useProveedoresCajaQuery,
  useUpdateGastoCajaMutation
} from "@/features/gastoCaja/hooks/useGastoCaja";
import { COMPROBANTES_BASE, useComprobantesGastoQuery, type ComprobanteGasto } from "@/features/comprobantesGasto/comprobantesGasto";
import { useGastoCajaOfflineQueue } from "@/features/gastoCaja/hooks/useGastoCajaOfflineQueue";
import {
  CATEGORIA_RENDICION_LABEL,
  type CategoriaRendicionGasto,
  type CategoriaRetencionGasto,
  type EstadoGastoCaja,
  type GastoCaja,
  type MonedaCaja,
  type OrigenGastoCaja,
  type ResultadoImportacionGastosCaja,
  type TipoDocumentoGasto
} from "@/features/gastoCaja/model/gastoCaja.schema";
import {
  useCajasChicasQuery,
  useCentrosCostoCajaQuery,
  useConceptosRetencionCajaQuery,
  useCuentasBancariasCajaQuery,
  useCuentasContablesCajaQuery,
  useFuncionesGastoCajaQuery,
  usePartidasPresupuestoCajaQuery
} from "@/features/parametrosCajaChica/hooks/useParametrosCajaChica";
import { encontrarCajaLipena } from "@/features/parametrosCajaChica/lib/defaultCaja";
import type { PartidaPresupuestoCaja } from "@/features/parametrosCajaChica/model/parametrosCajaChica.schema";
import { getComprobanteEgresoGasto } from "@/features/reportesCajaChica/api/reportesCajaChicaApi";
import { ApiError, mensajeDeError } from "@/shared/api/core/apiError";
import { useEstadoCuentaCajaQuery } from "@/features/reportesCajaChica/hooks/useReportesCajaChica";
import { AutocompleteSelect } from "@/shared/ui/AutocompleteSelect";
import { exportComprobanteEgresoExcel, exportComprobanteEgresoPdf } from "@/shared/lib/comprobanteEgresoExport";
import { SubrouteBackButton } from "@/shared/ui/SubrouteBackButton";
import { useToast } from "@/shared/ui/toast/ToastProvider";

// Año/mes/día LOCAL (Bolivia), nunca toISOString(): esa función convierte a
// UTC antes de recortar, así que entre las 20:00 y las 23:59 hora boliviana
// ya devolvía la fecha de MAÑANA.
function today() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function inicioDeMesActual() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
}

// Los comprobantes de respaldo (sin conexión) no tienen id: se distinguen por tratamiento.
const claveComprobante = (c: ComprobanteGasto) => (c.id ? String(c.id) : c.tratamiento);

type OrdenGastos = "fecha_desc" | "fecha_asc" | "monto_desc" | "monto_asc";

const ORDEN_LABEL: Record<OrdenGastos, string> = {
  fecha_desc: "Más recientes primero",
  fecha_asc: "Más antiguos primero",
  monto_desc: "Monto: mayor a menor",
  monto_asc: "Monto: menor a mayor"
};

function useValorDiferido<T>(valor: T, ms = 350) {
  const [diferido, setDiferido] = useState(valor);
  useEffect(() => {
    const timer = window.setTimeout(() => setDiferido(valor), ms);
    return () => window.clearTimeout(timer);
  }, [valor, ms]);
  return diferido;
}

const TIPO_DOCUMENTO_LABEL: Record<TipoDocumentoGasto, string> = {
  FACTURA: "Factura",
  RECIBO: "Recibo (sin crédito fiscal)",
  CONTRATO_RETENCION: "Sin factura, con retención",
  RECIBO_DIRECTO: "Sin comprobante",
  PLANILLA: "Por planilla"
};

const CAMPO_FALTANTE_LABEL: Record<"centroCostoCaja" | "funcionGastoCaja" | "cuentaContableCaja" | "partidaPresupuesto", string> = {
  centroCostoCaja: "Centro de costo",
  funcionGastoCaja: "Función de gasto",
  cuentaContableCaja: "Cuenta contable",
  partidaPresupuesto: "Partida de presupuesto"
};

// text-base (16px) en móvil evita el zoom automático de iOS al enfocar un
// input con font-size menor a 16px; en sm+ se reduce a como estaba antes.
const inputClassName =
  "w-full rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-highest)] px-3 py-3 text-base text-[var(--color-on-surface)] outline-none transition focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] invalid:border-[var(--color-error)] invalid:ring-1 invalid:ring-[var(--color-error)]/30 sm:py-2.5 sm:text-sm";

const MESES_CORTO = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

const buttonSecondaryClassName =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--color-outline-variant)] px-3 py-2 text-xs font-semibold text-[var(--color-on-surface-variant)] transition hover:border-[var(--color-primary)] hover:text-[var(--color-on-surface)] disabled:opacity-60";

const ESTADO_LABEL: Record<EstadoGastoCaja, string> = {
  REGISTRADO: "Registrado",
  RENDIDO: "Rendido",
  ANULADO: "Anulado"
};
const ESTADO_CLASS: Record<EstadoGastoCaja, string> = {
  REGISTRADO: "bg-[var(--color-primary)]/18 text-[var(--color-primary)]",
  RENDIDO: "bg-[var(--color-success)]/18 text-[var(--color-success)]",
  ANULADO: "bg-[var(--color-error)]/18 text-[var(--color-error)]"
};

function normalizeError(error: unknown, fallbackMessage: string) {
  return mensajeDeError(error, fallbackMessage);
}

function formatMoneda(value: string | number) {
  return Number(value).toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// timeZone: "UTC" es a propósito: item.fecha es una fecha calendario
// (medianoche UTC guardada desde un <input type="date">), no un instante —
// sin esto, un navegador en Bolivia (UTC-4) la corre un día para atrás.
function formatFecha(value: string) {
  return new Date(value).toLocaleDateString("es-BO", { timeZone: "UTC" });
}

// Para timestamps de verdad (createdAt: cuándo se guardó algo), NO se fuerza
// UTC — ahí sí queremos la hora local de Bolivia en la que ocurrió.
function formatFechaHora(value: string) {
  return new Date(value).toLocaleDateString("es-BO");
}

// Mismo patrón de overlay que FlotaPage.tsx (duplicado, no compartido, para
// no arriesgar esa pantalla): fondo fijo + panel centrado, clic afuera o la
// X para cerrar.
function ModalShell({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="relative my-8 w-full max-w-3xl rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[var(--color-on-surface-variant)] transition hover:bg-[var(--color-surface-container-highest)] hover:text-[var(--color-on-surface)]"
        >
          <X size={20} />
        </button>
        {children}
      </div>
    </div>
  );
}

// Carga masiva del reporte mensual "Caja Lipeña" (fondos recibidos +
// detalle de gastos) tal como se arma a mano en Excel — ver
// gastoCajaImport.parser.ts (backend) para el formato esperado. Los fondos
// se cargan antes que los gastos (el saldo disponible depende de que las
// remesas de ese mismo mes ya estén registradas).
function ImportarGastosModal({ onClose }: { onClose: () => void }) {
  const { showError } = useToast();
  const importarMutation = useImportarGastosCajaExcelMutation();
  const [archivo, setArchivo] = useState<File | null>(null);
  const [resultado, setResultado] = useState<ResultadoImportacionGastosCaja | null>(null);

  function handleImportar() {
    if (!archivo) {
      showError("Elige primero el archivo Excel (.xls o .xlsx).");
      return;
    }
    importarMutation.mutate(archivo, {
      onSuccess: (response) => setResultado(response.data),
      onError: (error) => showError(normalizeError(error, "No se pudo importar el archivo."))
    });
  }

  return (
    <ModalShell onClose={onClose}>
      <h2 className="mb-1 flex items-center gap-2 text-lg font-bold">
        <Upload size={16} className="text-[var(--color-primary)]" />
        Importar Caja Lipeña desde Excel
      </h2>
      <p className="mb-4 text-sm text-[var(--color-on-surface-variant)]">
        Sube el reporte mensual "Caja Lipeña" tal cual se arma hoy a mano (Fondos Recibidos + Detalle
        de Gastos por categoría). Carga a la "Caja Bolivianos Lipeña"; cada fila de gasto queda
        registrada en la categoría de su sub-sección (Materiales y Suministros, Transportes, etc.),
        y cada remesa se identifica por su código CH-xxx para no duplicarla si subes el mismo archivo
        dos veces. Puedes completar después el centro de costo/función de gasto de cada uno.
      </p>

      {!resultado ? (
        <div className="space-y-3">
          <input
            type="file"
            accept=".xls,.xlsx"
            onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
            className={inputClassName}
          />
          <button
            type="button"
            onClick={handleImportar}
            disabled={importarMutation.isPending || !archivo}
            className="w-full rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--color-on-primary)] disabled:opacity-60"
          >
            {importarMutation.isPending ? "Importando..." : "Importar"}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {resultado.mes && resultado.anio ? (
            <p className="text-xs text-[var(--color-on-surface-variant)]">
              Período detectado: {resultado.mes}/{resultado.anio}
            </p>
          ) : (
            <p className="text-xs text-[var(--color-warning)]">
              No se pudo detectar el mes/año del reporte — los gastos se cargaron con la fecha de hoy.
            </p>
          )}
          <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
            <div className="rounded-lg border border-[var(--color-outline-variant)] p-2 text-center">
              <p className="text-lg font-extrabold">{resultado.procesadas}</p>
              <p className="text-[11px] text-[var(--color-on-surface-variant)]">Filas leídas</p>
            </div>
            <div className="rounded-lg border border-[var(--color-success)]/35 bg-[var(--color-success)]/8 p-2 text-center">
              <p className="text-lg font-extrabold text-[var(--color-success)]">{resultado.creadas}</p>
              <p className="text-[11px] text-[var(--color-on-surface-variant)]">Creadas</p>
            </div>
            <div className="rounded-lg border border-[var(--color-outline-variant)] p-2 text-center">
              <p className="text-lg font-extrabold">{resultado.omitidas}</p>
              <p className="text-[11px] text-[var(--color-on-surface-variant)]">Ya existían</p>
            </div>
            <div className="rounded-lg border border-[var(--color-warning)]/35 bg-[var(--color-warning)]/8 p-2 text-center">
              <p className="text-lg font-extrabold text-[var(--color-warning)]">{resultado.paraRevisar}</p>
              <p className="text-[11px] text-[var(--color-on-surface-variant)]">Para revisar</p>
            </div>
            <div className="rounded-lg border border-[var(--color-error)]/35 bg-[var(--color-error)]/8 p-2 text-center">
              <p className="text-lg font-extrabold text-[var(--color-error)]">{resultado.errores}</p>
              <p className="text-[11px] text-[var(--color-on-surface-variant)]">Con error</p>
            </div>
          </div>
          {resultado.paraRevisar > 0 ? (
            <p className="rounded-lg border border-[var(--color-warning)]/35 bg-[var(--color-warning)]/8 p-2 text-xs text-[var(--color-on-surface-variant)]">
              {resultado.paraRevisar === 1
                ? "Hay 1 fila que no se creó ni se descartó"
                : `Hay ${resultado.paraRevisar} filas que no se crearon ni se descartaron`}{" "}
              porque coinciden en monto con un gasto ya registrado pero no en texto ni n° de respaldo — revísalas
              abajo y agrégalas a mano desde "Nuevo gasto" si de verdad son gastos distintos.
            </p>
          ) : null}
          <div className="max-h-96 overflow-y-auto rounded-lg border border-[var(--color-outline-variant)]">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-[var(--color-surface-container-high)]">
                <tr className="text-[10px] uppercase tracking-wider text-[var(--color-on-surface-variant)]">
                  <th className="py-1 px-2">Fila</th>
                  <th className="py-1 px-2">Tipo</th>
                  <th className="py-1 px-2">Resultado</th>
                  <th className="py-1 px-2">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border-soft)]">
                {resultado.resultados.map((r, index) => (
                  <tr key={`${r.fila}-${index}`}>
                    <td className="py-1 px-2">{r.fila}</td>
                    <td className="py-1 px-2 capitalize">{r.tipo}</td>
                    <td className="py-1 px-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          r.accion === "creado"
                            ? "bg-[var(--color-success)]/18 text-[var(--color-success)]"
                            : r.accion === "omitido"
                              ? "bg-[var(--color-on-surface-variant)]/15 text-[var(--color-on-surface-variant)]"
                              : r.accion === "revisar"
                                ? "bg-[var(--color-warning)]/18 text-[var(--color-warning)]"
                                : "bg-[var(--color-error)]/18 text-[var(--color-error)]"
                        }`}
                      >
                        {r.accion}
                      </span>
                    </td>
                    <td className="py-1 px-2">{r.mensaje}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setResultado(null);
                setArchivo(null);
              }}
              className={buttonSecondaryClassName}
            >
              Importar otro archivo
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--color-on-primary)]"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </ModalShell>
  );
}

export function GastosCajaPage() {
  const { showError, showSuccess } = useToast();
  const [mostrarImportarModal, setMostrarImportarModal] = useState(false);

  const cajasQuery = useCajasChicasQuery();
  const cuentasBancariasQuery = useCuentasBancariasCajaQuery();
  const centrosQuery = useCentrosCostoCajaQuery();
  const funcionesQuery = useFuncionesGastoCajaQuery();
  const cuentasQuery = useCuentasContablesCajaQuery();
  const retencionesQuery = useConceptosRetencionCajaQuery();
  const partidasQuery = usePartidasPresupuestoCajaQuery();
  const proveedoresQuery = useProveedoresCajaQuery();
  const { pendientes, encolar, sincronizar, sincronizando } = useGastoCajaOfflineQueue();

  const [filtroCaja, setFiltroCaja] = useState("");
  const [filtroFechaInicio, setFiltroFechaInicio] = useState(inicioDeMesActual);
  const [filtroFechaFin, setFiltroFechaFin] = useState(today);
  const [busqueda, setBusqueda] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState("");
  const [filtroComprobante, setFiltroComprobante] = useState("");
  const comprobantesQuery = useComprobantesGastoQuery();
  const comprobantes = comprobantesQuery.data?.data.length ? comprobantesQuery.data.data : COMPROBANTES_BASE;
  const [filtroEstado, setFiltroEstado] = useState("");
  const [filtroOrigen, setFiltroOrigen] = useState("");
  const [filtroMontoMin, setFiltroMontoMin] = useState("");
  const [filtroMontoMax, setFiltroMontoMax] = useState("");
  const [filtroClasificacion, setFiltroClasificacion] = useState<"" | "true" | "false">("");
  const [soloRepetidos, setSoloRepetidos] = useState(false);
  const [soloSinPartida, setSoloSinPartida] = useState(false);
  const [soloSinRespaldo, setSoloSinRespaldo] = useState(false);
  const [orden, setOrden] = useState<OrdenGastos>("fecha_desc");
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [pagina, setPagina] = useState(1);

  // Lo que se escribe (texto y montos) se aplica recién cuando se deja de
  // tipear, para no lanzar una consulta por cada tecla.
  const busquedaAplicada = useValorDiferido(busqueda.trim());
  const montoMinAplicado = useValorDiferido(filtroMontoMin);
  const montoMaxAplicado = useValorDiferido(filtroMontoMax);
  useEffect(() => {
    setPagina(1);
  }, [busquedaAplicada, montoMinAplicado, montoMaxAplicado]);

  const gastosQuery = useGastosCajaQuery({
    cajaId: filtroCaja.startsWith("caja:") ? Number(filtroCaja.slice(5)) : undefined,
    cuentaBancariaCajaId: filtroCaja.startsWith("banco:") ? Number(filtroCaja.slice(6)) : undefined,
    fechaInicio: filtroFechaInicio || undefined,
    fechaFin: filtroFechaFin || undefined,
    search: busquedaAplicada || undefined,
    categoriaRendicion: filtroCategoria || undefined,
    comprobanteId: filtroComprobante ? Number(filtroComprobante) : undefined,
    estado: filtroEstado || undefined,
    origen: filtroOrigen || undefined,
    montoMin: montoMinAplicado !== "" && !Number.isNaN(Number(montoMinAplicado)) ? Number(montoMinAplicado) : undefined,
    montoMax: montoMaxAplicado !== "" && !Number.isNaN(Number(montoMaxAplicado)) ? Number(montoMaxAplicado) : undefined,
    informacionIncompleta: filtroClasificacion || undefined,
    posiblesRepetidos: soloRepetidos ? "true" : undefined,
    sinPartida: soloSinPartida ? "true" : undefined,
    sinRespaldo: soloSinRespaldo ? "true" : undefined,
    orden,
    page: pagina,
    limit: 20
  });

  function conReinicioDePagina<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      setPagina(1);
    };
  }
  const handleCambiarFiltroCaja = conReinicioDePagina(setFiltroCaja);
  const handleCambiarFiltroFechaInicio = conReinicioDePagina(setFiltroFechaInicio);
  const handleCambiarFiltroFechaFin = conReinicioDePagina(setFiltroFechaFin);
  const handleCambiarCategoria = conReinicioDePagina(setFiltroCategoria);
  const handleCambiarComprobante = conReinicioDePagina(setFiltroComprobante);
  const handleCambiarEstado = conReinicioDePagina(setFiltroEstado);
  const handleCambiarOrigen = conReinicioDePagina(setFiltroOrigen);
  const handleCambiarClasificacion = conReinicioDePagina(setFiltroClasificacion);
  const handleAlternarRepetidos = () => conReinicioDePagina(setSoloRepetidos)(!soloRepetidos);
  const handleAlternarSinPartida = () => conReinicioDePagina(setSoloSinPartida)(!soloSinPartida);
  const handleAlternarSinRespaldo = () => conReinicioDePagina(setSoloSinRespaldo)(!soloSinRespaldo);
  const handleCambiarOrden = conReinicioDePagina(setOrden);

  const filtrosActivos = [
    filtroCategoria,
    filtroComprobante,
    filtroEstado,
    filtroOrigen,
    filtroMontoMin,
    filtroMontoMax,
    filtroClasificacion,
    soloRepetidos,
    soloSinPartida,
    soloSinRespaldo
  ].filter(Boolean).length;

  function handleLimpiarFiltros() {
    setBusqueda("");
    setFiltroCategoria("");
    setFiltroComprobante("");
    setFiltroEstado("");
    setFiltroOrigen("");
    setFiltroMontoMin("");
    setFiltroMontoMax("");
    setFiltroClasificacion("");
    setSoloRepetidos(false);
    setSoloSinPartida(false);
    setSoloSinRespaldo(false);
    setOrden("fecha_desc");
    setFiltroFechaInicio("");
    setFiltroFechaFin("");
    setPagina(1);
  }

  const createGastoMutation = useCreateGastoCajaMutation();
  const updateGastoMutation = useUpdateGastoCajaMutation();
  const anularGastoMutation = useAnularGastoCajaMutation();
  const clasificarMutation = useClasificarGastosCajaMutation();
  const [seleccionados, setSeleccionados] = useState<Set<string>>(new Set());
  const [mostrarClasificar, setMostrarClasificar] = useState(false);
  const clasificacionVacia = {
    cuentaContableCajaId: "",
    centroCostoCajaId: "",
    funcionGastoCajaId: "",
    partidaPresupuestoId: "",
    categoriaRendicion: ""
  };
  const [clasificacion, setClasificacion] = useState(clasificacionVacia);

  function alternarSeleccion(id: string) {
    setSeleccionados((prev) => {
      const nuevo = new Set(prev);
      if (nuevo.has(id)) nuevo.delete(id);
      else nuevo.add(id);
      return nuevo;
    });
  }

  function handleClasificar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = {
      ids: Array.from(seleccionados),
      ...(clasificacion.cuentaContableCajaId ? { cuentaContableCajaId: Number(clasificacion.cuentaContableCajaId) } : {}),
      ...(clasificacion.centroCostoCajaId ? { centroCostoCajaId: Number(clasificacion.centroCostoCajaId) } : {}),
      ...(clasificacion.funcionGastoCajaId ? { funcionGastoCajaId: Number(clasificacion.funcionGastoCajaId) } : {}),
      ...(clasificacion.partidaPresupuestoId ? { partidaPresupuestoId: Number(clasificacion.partidaPresupuestoId) } : {}),
      ...(clasificacion.categoriaRendicion ? { categoriaRendicion: clasificacion.categoriaRendicion } : {})
    };
    if (Object.keys(payload).length === 1) {
      showError("Elige al menos un dato para asignar (cuenta, centro, función, partida o categoría).");
      return;
    }
    clasificarMutation.mutate(payload, {
      onSuccess: (response) => {
        const { actualizados, omitidos } = response.data;
        showSuccess(
          `${actualizados} gasto(s) clasificados.${omitidos ? ` ${omitidos} se saltaron por estar rendidos o anulados.` : ""}`
        );
        setSeleccionados(new Set());
        setMostrarClasificar(false);
        setClasificacion(clasificacionVacia);
      },
      onError: (error) => showError(normalizeError(error, "No se pudieron clasificar los gastos."))
    });
  }

  const cajas = cajasQuery.data?.data ?? [];
  const cuentasBancarias = cuentasBancariasQuery.data?.data ?? [];
  const centros = centrosQuery.data?.data.filter((c) => c.parentId !== null) ?? [];
  const funciones = funcionesQuery.data?.data.filter((f) => f.parentId !== null) ?? [];
  const cuentas = cuentasQuery.data?.data ?? [];
  const retenciones = retencionesQuery.data?.data ?? [];
  const partidas = partidasQuery.data?.data ?? [];
  const gastos = gastosQuery.data?.data ?? [];
  const metaGastos = gastosQuery.data?.meta;
  const totalPaginasGastos = Math.max(metaGastos?.totalPages ?? 1, 1);

  const centroOptions = useMemo(
    () => centros.map((c) => ({ id: String(c.id), label: `${c.codigo} · ${c.nombre}`, searchText: c.codigo })),
    [centros]
  );
  const funcionOptions = useMemo(
    () => funciones.map((f) => ({ id: String(f.id), label: `${f.codigo} · ${f.nombre}`, searchText: f.codigo })),
    [funciones]
  );
  // Sin las cuentas de caja (10.xxx) ni de bancos (11.xxx): un gasto nunca
  // se registra contra la caja o el banco (esos van al HABER, solos, en el
  // Comprobante de Diario); elegirlas por error dejaba el gasto al DEBE del banco.
  const cuentaOptions = useMemo(
    () =>
      cuentas
        .filter((c) => !c.codigo.startsWith("10.") && !c.codigo.startsWith("11."))
        .map((c) => ({ id: String(c.id), label: `${c.codigo} · ${c.nombre}`, searchText: c.codigo })),
    [cuentas]
  );
  const proveedoresCaja = proveedoresQuery.data?.data ?? [];
  const nitDeProveedor = (nombre: string) => {
    const buscado = nombre.trim().toUpperCase().replace(/\s+/g, " ");
    return proveedoresCaja.find((p) => p.nombre.trim().toUpperCase().replace(/\s+/g, " ") === buscado)?.nit ?? null;
  };

  // Solo las partidas del presupuesto del mes del gasto ("YYYY-MM"); la que
  // ya tenía elegida se mantiene aunque sea de otro mes.
  const partidaOptionsDelMes = (meses: string[], seleccionadaId?: string) =>
    partidas
      .filter(
        (p) =>
          String(p.id) === seleccionadaId ||
          (p.presupuesto && meses.includes(`${p.presupuesto.anio}-${String(p.presupuesto.mes).padStart(2, "0")}`))
      )
      .map((p) => ({
        id: String(p.id),
        label: p.presupuesto?.nombre ? `${p.presupuesto.nombre} · ${p.descripcion}` : p.descripcion,
        searchText: p.descripcion
      }));

  // Partidas de cualquier remesa que todavía tienen saldo disponible (más
  // recientes primero), en una sola lista plana — con muchos pendientes
  // acumulados, una tarjeta por remesa se vuelve interminable, así que esto
  // se pagina de a PENDIENTES_POR_PAGINA en vez de mostrarlas todas juntas.
  const partidasPendientes = useMemo(() => {
    return partidas
      .filter((p) => (p.saldoAFavor ?? Number(p.montoPresupuestado)) > 0.009)
      .sort((a, b) => {
        const anioA = a.presupuesto?.anio ?? 0;
        const anioB = b.presupuesto?.anio ?? 0;
        if (anioA !== anioB) return anioB - anioA;
        const mesA = a.presupuesto?.mes ?? 0;
        const mesB = b.presupuesto?.mes ?? 0;
        if (mesA !== mesB) return mesB - mesA;
        return a.descripcion.localeCompare(b.descripcion);
      });
  }, [partidas]);

  const PENDIENTES_POR_PAGINA = 5;
  const [mostrarPendientes, setMostrarPendientes] = useState(false);
  const [paginaPendientes, setPaginaPendientes] = useState(0);
  const totalPaginasPendientes = Math.max(1, Math.ceil(partidasPendientes.length / PENDIENTES_POR_PAGINA));
  const paginaPendientesActual = Math.min(paginaPendientes, totalPaginasPendientes - 1);
  const partidasPendientesPagina = partidasPendientes.slice(
    paginaPendientesActual * PENDIENTES_POR_PAGINA,
    paginaPendientesActual * PENDIENTES_POR_PAGINA + PENDIENTES_POR_PAGINA
  );

  const tasaRcIva = useMemo(() => Number(retenciones.find((r) => r.codigo === "RC_IVA")?.porcentaje ?? 0) / 100, [retenciones]);
  const tasaIueCompras = useMemo(() => Number(retenciones.find((r) => r.codigo === "IUE_COMPRAS")?.porcentaje ?? 0) / 100, [retenciones]);
  const tasaIt = useMemo(() => Number(retenciones.find((r) => r.codigo === "IT")?.porcentaje ?? 0) / 100, [retenciones]);

  const [origen, setOrigen] = useState<OrigenGastoCaja>("CAJA");
  const [cajaId, setCajaId] = useState("");
  const [cuentaBancariaCajaId, setCuentaBancariaCajaId] = useState("");
  const [fecha, setFecha] = useState(today);
  const [comprobanteClave, setComprobanteClave] = useState("");
  const opcionesComprobante = comprobantes.filter((c) => c.activo);
  const comprobante: ComprobanteGasto =
    opcionesComprobante.find((c) => claveComprobante(c) === comprobanteClave) ?? opcionesComprobante[0] ?? COMPROBANTES_BASE[0]!;
  const tipoDocumento = comprobante.tratamiento;
  const [categoriaRetencion, setCategoriaRetencion] = useState<CategoriaRetencionGasto>("SERVICIO");
  const [esCombustible, setEsCombustible] = useState(false);
  const [esNoDeducible, setEsNoDeducible] = useState(false);
  const [proveedorNombre, setProveedorNombre] = useState("");
  const [proveedorNitCi, setProveedorNitCi] = useState("");
  const [glosa, setGlosa] = useState("");
  const [numeroRespaldo, setNumeroRespaldo] = useState("");
  const [montoTotal, setMontoTotal] = useState("");
  const [moneda, setMoneda] = useState<MonedaCaja>("BOB");
  const [centroCostoCajaId, setCentroCostoCajaId] = useState("");
  const [funcionGastoCajaId, setFuncionGastoCajaId] = useState("");
  const [cuentaContableCajaId, setCuentaContableCajaId] = useState("");
  const [partidaPresupuestoId, setPartidaPresupuestoId] = useState("");
  const [categoriaRendicion, setCategoriaRendicion] = useState<CategoriaRendicionGasto>("MATERIALES_SUMINISTROS");
  const cuentaBancariaSeleccionada = cuentasBancarias.find((c) => String(c.id) === cuentaBancariaCajaId);
  const esReciboDirecto = tipoDocumento === "RECIBO_DIRECTO";

  // Antes de guardar se muestra de dónde sale el dinero y cuánto queda.
  const estadoCajaQuery = useEstadoCuentaCajaQuery(origen === "CAJA" && cajaId ? Number(cajaId) : undefined);
  const montoGasto = Number(montoTotal) || 0;
  const efectoGasto = (() => {
    if (montoGasto <= 0) return null;
    if (origen === "CAJA") {
      const estado = estadoCajaQuery.data?.data;
      return estado ? { donde: estado.caja.nombre, moneda: estado.caja.monedaBase, disponible: estado.saldoActual } : null;
    }
    return cuentaBancariaSeleccionada
      ? {
          donde: `${cuentaBancariaSeleccionada.banco} · ${cuentaBancariaSeleccionada.nombreCuenta}`,
          moneda: cuentaBancariaSeleccionada.monedaBase,
          disponible: cuentaBancariaSeleccionada.saldoActual ?? 0
        }
      : null;
  })();

  // Caja Bolivianos Lipeña es la única que se usa a diario: se preselecciona en el formulario
  // sola en cuanto carga la lista.
  useEffect(() => {
    if (cajas.length === 0) return;
    const lipena = String(encontrarCajaLipena(cajas)?.id ?? "");
    if (!cajaId) setCajaId(lipena);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cajas]);

  const preview = useMemo(() => {
    const monto = Number(montoTotal) || 0;
    if (monto <= 0) return null;

    if (tipoDocumento === "FACTURA") {
      if (esNoDeducible) return { creditoFiscal: 0, retencionRcIva: 0, retencionIueCompras: 0, retencionIt: 0, noDeducible: true };
      // Combustible: el crédito fiscal sale del 70% del importe (igual que el backend).
      const base = esCombustible ? Math.round(monto * 0.7 * 100) / 100 : monto;
      return { creditoFiscal: Math.round(base * tasaRcIva * 100) / 100, retencionRcIva: 0, retencionIueCompras: 0, retencionIt: 0, noDeducible: false };
    }
    if (tipoDocumento === "RECIBO_DIRECTO") {
      return { creditoFiscal: 0, retencionRcIva: 0, retencionIueCompras: 0, retencionIt: 0, noDeducible: true };
    }
    if (tipoDocumento === "RECIBO") {
      return { creditoFiscal: 0, retencionRcIva: 0, retencionIueCompras: 0, retencionIt: 0, noDeducible: esNoDeducible };
    }
    const retencionIt = monto * tasaIt;
    if (categoriaRetencion === "SERVICIO") {
      return { creditoFiscal: 0, retencionRcIva: monto * tasaRcIva, retencionIueCompras: 0, retencionIt, noDeducible: false };
    }
    return { creditoFiscal: 0, retencionRcIva: 0, retencionIueCompras: monto * tasaIueCompras, retencionIt, noDeducible: false };
  }, [montoTotal, tipoDocumento, categoriaRetencion, esCombustible, esNoDeducible, tasaRcIva, tasaIueCompras, tasaIt]);

  function resetGastoForm() {
    setProveedorNombre("");
    setProveedorNitCi("");
    setGlosa("");
    setNumeroRespaldo("");
    setMontoTotal("");
    setEsCombustible(false);
    setEsNoDeducible(false);
  }

  // Autocompleta el formulario con la clasificación guardada en una partida
  // pendiente: solo queda por poner el origen (caja/banco) y el proveedor o
  // beneficiario real de este gasto puntual.
  function handleUsarPartida(p: PartidaPresupuestoCaja) {
    setPartidaPresupuestoId(String(p.id));
    setGlosa(p.descripcion);
    const pendiente = p.saldoAFavor ?? Number(p.montoPresupuestado);
    if (pendiente > 0) setMontoTotal(String(pendiente));
    if (p.centroCostoCajaId) setCentroCostoCajaId(String(p.centroCostoCajaId));
    if (p.funcionGastoCajaId) setFuncionGastoCajaId(String(p.funcionGastoCajaId));
    if (p.cuentaContableCajaId) setCuentaContableCajaId(String(p.cuentaContableCajaId));
    if (p.categoriaRendicion) setCategoriaRendicion(p.categoriaRendicion);
    if (p.caja?.monedaBase) setMoneda(p.caja.monedaBase);
    if (p.caja?.id) {
      setOrigen("CAJA");
      setCajaId(String(p.caja.id));
    }
    setMostrarPendientes(false);
    showSuccess(`Formulario completado con "${p.descripcion}". Falta el origen y el proveedor/beneficiario.`);
  }

  function handleCreateGasto(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (origen === "CAJA" && !cajaId) {
      showError("Elige una caja.");
      return;
    }
    if (origen === "BANCO" && !cuentaBancariaCajaId) {
      showError("Elige la cuenta bancaria de donde sale el pago.");
      return;
    }
    const payload = {
      origen,
      cajaId: origen === "CAJA" ? Number(cajaId) : undefined,
      cuentaBancariaCajaId: origen === "BANCO" ? Number(cuentaBancariaCajaId) : undefined,
      fecha,
      tipoDocumento,
      comprobanteId: comprobante.id || undefined,
      categoriaRetencion: tipoDocumento === "CONTRATO_RETENCION" ? categoriaRetencion : undefined,
      esCombustible: tipoDocumento === "FACTURA" ? esCombustible : false,
      esNoDeducible: tipoDocumento === "FACTURA" || tipoDocumento === "RECIBO" ? esNoDeducible : undefined,
      categoriaRendicion,
      proveedorNombre,
      proveedorNitCi: proveedorNitCi.trim() || undefined,
      glosa,
      numeroRespaldo: numeroRespaldo.trim() || undefined,
      montoTotal: Number(montoTotal),
      moneda: origen === "BANCO" && cuentaBancariaSeleccionada ? cuentaBancariaSeleccionada.monedaBase : moneda,
      centroCostoCajaId: centroCostoCajaId ? Number(centroCostoCajaId) : undefined,
      funcionGastoCajaId: funcionGastoCajaId ? Number(funcionGastoCajaId) : undefined,
      cuentaContableCajaId: cuentaContableCajaId ? Number(cuentaContableCajaId) : undefined,
      partidaPresupuestoId: partidaPresupuestoId ? Number(partidaPresupuestoId) : undefined
    };

    createGastoMutation.mutate(payload, {
      onSuccess: () => {
        showSuccess("Gasto registrado.");
        resetGastoForm();
      },
      onError: (error) => {
        const sinConexion = error instanceof ApiError && error.statusCode === undefined;
        if (sinConexion) {
          encolar(payload);
          showSuccess("Sin conexión: el gasto quedó guardado en este dispositivo y se enviará solo cuando vuelva la conexión.");
          resetGastoForm();
          return;
        }
        showError(normalizeError(error, "No se pudo registrar el gasto."));
      }
    });
  }

  function handleAnularGasto(id: string) {
    const motivo = window.prompt("Motivo de la anulación del gasto:");
    if (!motivo || !motivo.trim()) return;

    anularGastoMutation.mutate(
      { id, payload: { motivo: motivo.trim() } },
      {
        onSuccess: () => showSuccess("Gasto anulado."),
        onError: (error) => showError(normalizeError(error, "No se pudo anular el gasto."))
      }
    );
  }

  // Comprobante de Egresos: solo para gastos pagados desde banco (el
  // documento físico real es "Bancos - Moneda Nacional"). El folio se
  // asigna en el backend la primera vez que se pide, y queda fijo desde
  // entonces — reimprimir después muestra el mismo número.
  const [generandoComprobante, setGenerandoComprobante] = useState<string | null>(null);

  async function handleExportComprobante(id: string, formato: "excel" | "pdf") {
    setGenerandoComprobante(`${id}-${formato}`);
    try {
      const response = await getComprobanteEgresoGasto(id);
      const c = response.data;
      const config = {
        numero: c.numero,
        fecha: c.fecha,
        subtitulo: c.moneda === "USD" ? "BANCOS - MONEDA EXTRANJERA" : "BANCOS - MONEDA NACIONAL",
        monedaLabel: c.moneda === "USD" ? ("Dólares Americanos" as const) : ("Bolivianos" as const),
        montoTotal: c.montoTotal,
        glosaPrincipal: `O/ ${c.glosa}${c.numeroRespaldo ? ` FACTURA ${c.numeroRespaldo}` : ""}`.toUpperCase(),
        lineas: c.lineas.map((l) => ({
          cuentaCodigo: l.codigo,
          cuentaNombre: l.cuentaNombre,
          debeBs: l.debeBs,
          haberBs: l.haberBs,
          debeUsd: l.debeUsd || undefined,
          haberUsd: l.haberUsd || undefined
        })),
        nombreArchivo: `comprobante-egreso-${String(c.numero).padStart(6, "0")}`
      };
      if (formato === "excel") exportComprobanteEgresoExcel(config);
      else exportComprobanteEgresoPdf(config);
    } catch (error) {
      showError(normalizeError(error, "No se pudo generar el comprobante de egresos."));
    } finally {
      setGenerandoComprobante(null);
    }
  }

  // --- Editar un gasto ya registrado (para completar clasificación
  // faltante, o corregir cualquier otro dato, mientras siga REGISTRADO) ---
  const [editDraft, setEditDraft] = useState<{
    id: string;
    fecha: string;
    tipoDocumento: TipoDocumentoGasto;
    comprobanteId: number | null;
    categoriaRetencion: CategoriaRetencionGasto;
    esCombustible: boolean;
    esNoDeducible: boolean;
    categoriaRendicion: CategoriaRendicionGasto;
    proveedorNombre: string;
    proveedorNitCi: string;
    glosa: string;
    numeroRespaldo: string;
    montoTotal: string;
    moneda: MonedaCaja;
    centroCostoCajaId: string;
    funcionGastoCajaId: string;
    cuentaContableCajaId: string;
    partidaPresupuestoId: string;
  } | null>(null);

  const [viewingGasto, setViewingGasto] = useState<GastoCaja | null>(null);

  function handleStartEdit(item: GastoCaja) {
    setEditDraft({
      id: item.id,
      fecha: item.fecha.slice(0, 10),
      tipoDocumento: item.tipoDocumento,
      comprobanteId: item.comprobanteId ?? null,
      categoriaRetencion: item.categoriaRetencion ?? "SERVICIO",
      esCombustible: Boolean(item.esCombustible),
      esNoDeducible: item.tipoDocumento === "RECIBO_DIRECTO" ? false : item.esNoDeducible,
      categoriaRendicion: item.categoriaRendicion,
      proveedorNombre: item.proveedorNombre,
      proveedorNitCi: item.proveedorNitCi ?? "",
      glosa: item.glosa,
      numeroRespaldo: item.numeroRespaldo ?? "",
      montoTotal: String(item.montoTotal),
      moneda: item.moneda,
      centroCostoCajaId: item.centroCostoCajaId ? String(item.centroCostoCajaId) : "",
      funcionGastoCajaId: item.funcionGastoCajaId ? String(item.funcionGastoCajaId) : "",
      cuentaContableCajaId: item.cuentaContableCajaId ? String(item.cuentaContableCajaId) : "",
      partidaPresupuestoId: item.partidaPresupuestoId ? String(item.partidaPresupuestoId) : ""
    });
  }

  function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editDraft) return;
    const esReciboDirectoEdit = editDraft.tipoDocumento === "RECIBO_DIRECTO";

    updateGastoMutation.mutate(
      {
        id: editDraft.id,
        payload: {
          fecha: editDraft.fecha,
          tipoDocumento: editDraft.tipoDocumento,
          comprobanteId: editDraft.comprobanteId ?? undefined,
          categoriaRetencion: editDraft.tipoDocumento === "CONTRATO_RETENCION" ? editDraft.categoriaRetencion : null,
          esCombustible: editDraft.tipoDocumento === "FACTURA" ? editDraft.esCombustible : false,
          esNoDeducible: editDraft.tipoDocumento === "FACTURA" || editDraft.tipoDocumento === "RECIBO" ? editDraft.esNoDeducible : undefined,
          categoriaRendicion: editDraft.categoriaRendicion,
          proveedorNombre: editDraft.proveedorNombre,
          proveedorNitCi: esReciboDirectoEdit ? null : editDraft.proveedorNitCi.trim() || null,
          glosa: editDraft.glosa,
          numeroRespaldo: esReciboDirectoEdit ? null : editDraft.numeroRespaldo.trim() || null,
          montoTotal: Number(editDraft.montoTotal),
          moneda: editDraft.moneda,
          centroCostoCajaId: editDraft.centroCostoCajaId ? Number(editDraft.centroCostoCajaId) : null,
          funcionGastoCajaId: editDraft.funcionGastoCajaId ? Number(editDraft.funcionGastoCajaId) : null,
          cuentaContableCajaId: editDraft.cuentaContableCajaId ? Number(editDraft.cuentaContableCajaId) : null,
          partidaPresupuestoId: editDraft.partidaPresupuestoId ? Number(editDraft.partidaPresupuestoId) : null
        }
      },
      {
        onSuccess: () => {
          showSuccess("Gasto actualizado.");
          setEditDraft(null);
        },
        onError: (error) => showError(normalizeError(error, "No se pudo actualizar el gasto."))
      }
    );
  }

  return (
    <section className="space-y-6 text-[var(--color-on-surface)]">
      <datalist id="proveedores-caja">
        {proveedoresCaja.map((p) => (
          <option key={p.nombre} value={p.nombre}>
            {p.nit ? `NIT ${p.nit}` : ""}
          </option>
        ))}
      </datalist>
      <header className="rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-6">
        <div className="mb-4">
          <SubrouteBackButton />
        </div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-[var(--color-primary)]/14 p-2.5 text-[var(--color-primary)]">
              <Wallet size={18} />
            </div>
            <div>
              <h1 className="font-headline text-3xl font-extrabold">Registro de Gastos</h1>
              <p className="mt-2 max-w-2xl text-sm text-[var(--color-on-surface-variant)]">
                Carga cada gasto con su respaldo. El motor tributario calcula el crédito fiscal o las
                retenciones automáticamente, según las tasas configuradas en Parámetros. Elige si el gasto
                sale de una caja o directo del banco (ej. una transferencia sin pasar por caja chica); en
                ambos casos no se deja registrar un gasto por más de lo que hay disponible. ¿Buscas registrar
                un fondo recibido o una salida de banco hacia la caja? Eso está en "Saldos y Movimientos".
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMostrarImportarModal(true)}
            className={buttonSecondaryClassName}
          >
            <Upload size={13} /> Importar Caja Lipeña (Excel)
          </button>
        </div>
      </header>

      {mostrarImportarModal ? <ImportarGastosModal onClose={() => setMostrarImportarModal(false)} /> : null}
      {mostrarClasificar ? (
        <ModalShell onClose={() => setMostrarClasificar(false)}>
          <h2 className="mb-1 text-lg font-bold">Clasificar {seleccionados.size} gasto(s)</h2>
          <p className="mb-4 text-sm text-[var(--color-on-surface-variant)]">
            Se asigna lo que elijas a todos los gastos seleccionados; lo que dejes vacío no se cambia. No cambia montos
            ni impuestos. Los gastos ya rendidos o anulados se saltan.
          </p>
          <form className="grid grid-cols-1 gap-3 sm:grid-cols-2" onSubmit={handleClasificar}>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] text-[var(--color-on-surface-variant)]">Cuenta contable</label>
              <AutocompleteSelect value={clasificacion.cuentaContableCajaId} onChange={(v) => setClasificacion({ ...clasificacion, cuentaContableCajaId: v })} options={cuentaOptions} placeholder="Ej. 100.001.000 Costo de Producción, 50.002.000 Compensación..." className={inputClassName} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-on-surface-variant)]">Centro de costo</label>
              <AutocompleteSelect value={clasificacion.centroCostoCajaId} onChange={(v) => setClasificacion({ ...clasificacion, centroCostoCajaId: v })} options={centroOptions} placeholder="Buscar centro de costo..." className={inputClassName} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-on-surface-variant)]">Función de gasto</label>
              <AutocompleteSelect value={clasificacion.funcionGastoCajaId} onChange={(v) => setClasificacion({ ...clasificacion, funcionGastoCajaId: v })} options={funcionOptions} placeholder="Buscar función de gasto..." className={inputClassName} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-on-surface-variant)]">Partida de presupuesto</label>
              <AutocompleteSelect
                value={clasificacion.partidaPresupuestoId}
                onChange={(v) => setClasificacion({ ...clasificacion, partidaPresupuestoId: v })}
                options={partidaOptionsDelMes(
                  [...new Set(gastos.filter((g) => seleccionados.has(g.id)).map((g) => g.fecha.slice(0, 7)))],
                  clasificacion.partidaPresupuestoId
                )}
                placeholder="Buscar partida del mes de los gastos..."
                className={inputClassName}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-on-surface-variant)]">Categoría del reporte</label>
              <select value={clasificacion.categoriaRendicion} onChange={(e) => setClasificacion({ ...clasificacion, categoriaRendicion: e.target.value })} className={inputClassName}>
                <option value="">No cambiar</option>
                {(Object.keys(CATEGORIA_RENDICION_LABEL) as CategoriaRendicionGasto[]).map((key) => (
                  <option key={key} value={key}>{CATEGORIA_RENDICION_LABEL[key]}</option>
                ))}
              </select>
            </div>
            <button type="submit" disabled={clasificarMutation.isPending} className="rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--color-on-primary)] disabled:opacity-60 sm:col-span-2">
              {clasificarMutation.isPending ? "Guardando..." : "Asignar a los seleccionados"}
            </button>
          </form>
        </ModalShell>
      ) : null}

      <article className="rounded-xl border-2 border-[var(--color-tertiary)]/40 bg-[var(--color-tertiary)]/[0.06] p-4">
        <button
          type="button"
          onClick={() => setMostrarPendientes((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          <span className="flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--color-tertiary)]/20 text-[var(--color-tertiary)]">
              <ClipboardList size={14} />
            </span>
            <span className="text-sm font-bold uppercase tracking-wide text-[var(--color-tertiary)]">
              Completar un gasto desde una partida pendiente
            </span>
            <span className="rounded-full bg-[var(--color-tertiary)]/20 px-2 py-0.5 text-[11px] font-bold text-[var(--color-tertiary)]">
              {partidasPendientes.length}
            </span>
          </span>
          {mostrarPendientes ? <ChevronUp size={16} className="text-[var(--color-tertiary)]" /> : <ChevronDown size={16} className="text-[var(--color-tertiary)]" />}
        </button>

        {mostrarPendientes ? (
          <div className="mt-3">
            <p className="mb-3 text-xs text-[var(--color-on-surface-variant)]">
              Elige un pendiente y el formulario de abajo se completa solo — solo faltará poner el origen
              (caja o banco) y el proveedor o beneficiario real de este gasto.
            </p>
            {partidasPendientes.length === 0 ? (
              <p className="text-xs text-[var(--color-on-surface-variant)]">
                No hay partidas con saldo disponible todavía. Créalas en "Presupuesto".
              </p>
            ) : (
              <>
                <div className="space-y-1.5">
                  {partidasPendientesPagina.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleUsarPartida(p)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-[var(--color-tertiary)]/35 bg-[var(--color-surface-container-low)] px-3 py-2 text-left text-xs transition hover:border-[var(--color-tertiary)] hover:bg-[var(--color-tertiary)]/10"
                    >
                      <span className="min-w-0 flex-1 truncate">
                        <span className="font-semibold">{p.descripcion}</span>
                        <span className="ml-1.5 text-[var(--color-on-surface-variant)]">
                          {p.presupuesto?.nombre ?? "Remesa"}
                          {p.presupuesto ? ` · ${MESES_CORTO[p.presupuesto.mes - 1]} ${p.presupuesto.anio}` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono font-bold text-[var(--color-tertiary)]">
                        {formatMoneda(p.saldoAFavor ?? Number(p.montoPresupuestado))}
                      </span>
                    </button>
                  ))}
                </div>
                {totalPaginasPendientes > 1 ? (
                  <div className="mt-3 flex items-center justify-between text-xs text-[var(--color-on-surface-variant)]">
                    <button
                      type="button"
                      onClick={() => setPaginaPendientes((p) => Math.max(0, p - 1))}
                      disabled={paginaPendientesActual === 0}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-outline-variant)] px-2.5 py-1.5 font-semibold disabled:opacity-40"
                    >
                      <ChevronLeft size={13} /> Anterior
                    </button>
                    <span>Página {paginaPendientesActual + 1} de {totalPaginasPendientes}</span>
                    <button
                      type="button"
                      onClick={() => setPaginaPendientes((p) => Math.min(totalPaginasPendientes - 1, p + 1))}
                      disabled={paginaPendientesActual >= totalPaginasPendientes - 1}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-outline-variant)] px-2.5 py-1.5 font-semibold disabled:opacity-40"
                    >
                      Siguiente <ChevronRight size={13} />
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        ) : null}
      </article>

      <article className="rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-5">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
          <Plus size={16} className="text-[var(--color-primary)]" />
          Nuevo gasto
        </h2>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_280px]">
          <form className="grid grid-cols-1 gap-3 sm:grid-cols-2" onSubmit={handleCreateGasto}>
            <select value={origen} onChange={(e) => setOrigen(e.target.value as OrigenGastoCaja)} className={inputClassName}>
              <option value="CAJA">Sale de una caja</option>
              <option value="BANCO">Sale directo del banco (sin pasar por caja)</option>
            </select>
            {origen === "CAJA" ? (
              <select required value={cajaId} onChange={(e) => setCajaId(e.target.value)} className={inputClassName}>
                <option value="">Caja...</option>
                {cajas.map((c) => (
                  <option key={c.id} value={c.id}>{c.nombre}</option>
                ))}
              </select>
            ) : (
              <select required value={cuentaBancariaCajaId} onChange={(e) => setCuentaBancariaCajaId(e.target.value)} className={inputClassName}>
                <option value="">Cuenta bancaria...</option>
                {cuentasBancarias.map((c) => (
                  <option key={c.id} value={c.id}>{c.banco} · {c.nombreCuenta} ({c.monedaBase} {formatMoneda(c.saldoActual ?? 0)} disponible)</option>
                ))}
              </select>
            )}
            <input required type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={inputClassName} title="Fecha del gasto (hoy por defecto, editable)" />

            <div className={tipoDocumento === "CONTRATO_RETENCION" ? "" : "sm:col-span-2"}>
              <label className="mb-1 block text-[11px] text-[var(--color-on-surface-variant)]">¿Qué comprobante te dieron?</label>
              <select
                value={claveComprobante(comprobante)}
                onChange={(e) => setComprobanteClave(e.target.value)}
                className={inputClassName}
              >
                {opcionesComprobante.map((c) => (
                  <option key={claveComprobante(c)} value={claveComprobante(c)}>{c.nombre}</option>
                ))}
              </select>
              {comprobante.ayuda ? <p className="mt-1 text-[11px] text-[var(--color-on-surface-variant)]">{comprobante.ayuda}</p> : null}
            </div>
            {tipoDocumento === "CONTRATO_RETENCION" ? (
              <div>
                <label className="mb-1 block text-[11px] text-[var(--color-on-surface-variant)]">¿Qué se le pagó?</label>
                <select value={categoriaRetencion} onChange={(e) => setCategoriaRetencion(e.target.value as CategoriaRetencionGasto)} className={inputClassName}>
                  <option value="SERVICIO">Un trabajo o servicio</option>
                  <option value="COMPRA">Una compra o comida</option>
                </select>
              </div>
            ) : null}
            {tipoDocumento === "FACTURA" || tipoDocumento === "RECIBO" ? (
              <div className="flex flex-wrap gap-4 rounded-lg border border-[var(--color-border-soft)] px-3 py-2 text-xs sm:col-span-2">
                {tipoDocumento === "FACTURA" ? (
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={esCombustible} onChange={(e) => setEsCombustible(e.target.checked)} />
                    Es combustible (gasolina, diésel)
                  </label>
                ) : null}
                <label className="flex items-center gap-2" title="Marca esto si contabilidad indicó que este gasto no sirve para descontar impuestos">
                  <input type="checkbox" checked={esNoDeducible} onChange={(e) => setEsNoDeducible(e.target.checked)} />
                  No sirve para descontar impuestos
                </label>
              </div>
            ) : null}

            <input
              required
              list="proveedores-caja"
              value={proveedorNombre}
              onChange={(e) => {
                setProveedorNombre(e.target.value);
                const nit = nitDeProveedor(e.target.value);
                if (nit && !proveedorNitCi.trim()) setProveedorNitCi(nit);
              }}
              className={`${inputClassName} ${esReciboDirecto ? "sm:col-span-2" : ""}`}
              placeholder="Proveedor / beneficiario (escribe para buscar)"
            />
            {esReciboDirecto ? null : (
              <input value={proveedorNitCi} onChange={(e) => setProveedorNitCi(e.target.value)} className={inputClassName} placeholder="NIT / CI (opcional)" />
            )}

            <input required value={glosa} onChange={(e) => setGlosa(e.target.value)} className={`${inputClassName} sm:col-span-2`} placeholder="¿Qué se compró o pagó? (ej. 500 litros de gasolina)" />
            {/* Un recibo directo no tiene número de factura/recibo formal — no tiene sentido pedirlo.
                Factura y Recibo SÍ tienen respaldo físico por definición, así que aquí es obligatorio;
                Contrato con retención queda opcional (a veces el contrato en sí no trae un número). */}
            {esReciboDirecto ? null : (
              <input
                required={tipoDocumento === "FACTURA" || tipoDocumento === "RECIBO"}
                value={numeroRespaldo}
                onChange={(e) => setNumeroRespaldo(e.target.value)}
                className={inputClassName}
                placeholder={
                  tipoDocumento === "FACTURA" || tipoDocumento === "RECIBO"
                    ? "N° factura / recibo"
                    : "N° factura / recibo (opcional)"
                }
              />
            )}

            <div className={`flex gap-2 ${esReciboDirecto ? "sm:col-span-2" : ""}`}>
              <input required type="number" min="0.01" step="0.01" value={montoTotal} onChange={(e) => setMontoTotal(e.target.value)} className={inputClassName} placeholder="Monto" />
              {origen === "BANCO" && cuentaBancariaSeleccionada ? (
                <span className={`${inputClassName} flex w-24 items-center justify-center font-semibold text-[var(--color-on-surface-variant)]`}>
                  {cuentaBancariaSeleccionada.monedaBase}
                </span>
              ) : (
                <select value={moneda} onChange={(e) => setMoneda(e.target.value as MonedaCaja)} className={`${inputClassName} w-24`}>
                  <option value="BOB">BOB</option>
                  <option value="USD">USD</option>
                </select>
              )}
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-on-surface-variant)]">
                Centro de costo (opcional; se puede completar después)
              </label>
              <AutocompleteSelect
                value={centroCostoCajaId}
                onChange={setCentroCostoCajaId}
                options={centroOptions}
                placeholder="Buscar centro de costo..."
                className={inputClassName}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-on-surface-variant)]">
                Función de gasto (opcional; se puede completar después)
              </label>
              <AutocompleteSelect
                value={funcionGastoCajaId}
                onChange={setFuncionGastoCajaId}
                options={funcionOptions}
                placeholder="Buscar función de gasto..."
                className={inputClassName}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-on-surface-variant)]">
                Cuenta contable (opcional; se puede completar después)
              </label>
              <AutocompleteSelect
                value={cuentaContableCajaId}
                onChange={setCuentaContableCajaId}
                options={cuentaOptions}
                placeholder="Buscar cuenta contable..."
                className={inputClassName}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-on-surface-variant)]">
                Partida de presupuesto (opcional; se puede completar después)
              </label>
              <AutocompleteSelect
                value={partidaPresupuestoId}
                onChange={setPartidaPresupuestoId}
                options={partidaOptionsDelMes([fecha.slice(0, 7)], partidaPresupuestoId)}
                placeholder="Buscar partida del presupuesto de este mes..."
                className={inputClassName}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] text-[var(--color-on-surface-variant)]">
                Categoría del reporte mensual (agrupa este gasto en el reporte de rendición; la cuenta contable
                se resuelve sola a partir de esta categoría)
              </label>
              <select
                required
                value={categoriaRendicion}
                onChange={(e) => setCategoriaRendicion(e.target.value as CategoriaRendicionGasto)}
                className={inputClassName}
              >
                {Object.entries(CATEGORIA_RENDICION_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>

            {efectoGasto ? (
              <p
                className={`sm:col-span-2 rounded-lg px-3 py-2 text-sm ${
                  efectoGasto.disponible - montoGasto < 0
                    ? "bg-[var(--color-error)]/10 text-[var(--color-error)]"
                    : "bg-[var(--color-primary)]/8 text-[var(--color-on-surface)]"
                }`}
              >
                Al guardar se descuentan <strong>{efectoGasto.moneda} {formatMoneda(montoGasto)}</strong> de{" "}
                <strong>{efectoGasto.donde}</strong>.{" "}
                {efectoGasto.disponible - montoGasto >= 0 ? (
                  <>Quedarán <strong>{efectoGasto.moneda} {formatMoneda(efectoGasto.disponible - montoGasto)}</strong>.</>
                ) : (
                  <>
                    No alcanza: hay {efectoGasto.moneda} {formatMoneda(efectoGasto.disponible)} y faltan{" "}
                    <strong>{formatMoneda(montoGasto - efectoGasto.disponible)}</strong>.
                  </>
                )}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={createGastoMutation.isPending}
              className="sm:col-span-2 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--color-on-primary)] disabled:opacity-60"
            >
              {createGastoMutation.isPending ? "Registrando..." : "Registrar gasto"}
            </button>
          </form>

          <div className="rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-[var(--color-on-surface-variant)]">
              <Calculator size={14} /> Desglose tributario (vista previa)
            </h3>
            {preview ? (
              <div className="space-y-2 text-sm">
                {preview.creditoFiscal > 0 ? <p>Crédito fiscal IVA: <span className="font-bold">{formatMoneda(preview.creditoFiscal)}</span></p> : null}
                {preview.retencionRcIva > 0 ? <p>Retención RC-IVA: <span className="font-bold">{formatMoneda(preview.retencionRcIva)}</span></p> : null}
                {preview.retencionIueCompras > 0 ? <p>Retención IUE Compras: <span className="font-bold">{formatMoneda(preview.retencionIueCompras)}</span></p> : null}
                {preview.retencionIt > 0 ? <p>Retención IT: <span className="font-bold">{formatMoneda(preview.retencionIt)}</span></p> : null}
                {preview.noDeducible ? <p className="text-[var(--color-warning)]">100% a Gastos No Deducibles</p> : null}
                {tipoDocumento === "RECIBO" ? (
                  <p className="text-[var(--color-on-surface-variant)]">Sin crédito fiscal ni retenciones — con respaldo, gasto deducible.</p>
                ) : null}
              </div>
            ) : (
              <p className="text-xs text-[var(--color-on-surface-variant)]">Ingresa un monto para ver el cálculo.</p>
            )}
          </div>
        </div>
      </article>

      {editDraft ? (
        <ModalShell onClose={() => setEditDraft(null)}>
          <h2 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-[var(--color-primary)]">
            <Pencil size={16} /> Editando gasto
          </h2>
          <form className="grid grid-cols-1 gap-3 sm:grid-cols-2" onSubmit={handleSaveEdit}>
            <input required type="date" value={editDraft.fecha} onChange={(e) => setEditDraft({ ...editDraft, fecha: e.target.value })} className={inputClassName} />

            <select
              value={claveComprobante(
                comprobantes.find((c) => c.id === editDraft.comprobanteId && c.tratamiento === editDraft.tipoDocumento) ??
                  comprobantes.find((c) => c.tratamiento === editDraft.tipoDocumento) ??
                  comprobantes[0]!
              )}
              onChange={(e) => {
                const elegido = comprobantes.find((c) => claveComprobante(c) === e.target.value);
                if (elegido) setEditDraft({ ...editDraft, tipoDocumento: elegido.tratamiento, comprobanteId: elegido.id || null });
              }}
              className={`${inputClassName} ${editDraft.tipoDocumento === "CONTRATO_RETENCION" ? "" : "sm:col-span-2"}`}
            >
              {comprobantes
                .filter((c) => c.activo || c.id === editDraft.comprobanteId)
                .map((c) => (
                  <option key={claveComprobante(c)} value={claveComprobante(c)}>{c.nombre}</option>
                ))}
            </select>
            {editDraft.tipoDocumento === "CONTRATO_RETENCION" ? (
              <select
                value={editDraft.categoriaRetencion}
                onChange={(e) => setEditDraft({ ...editDraft, categoriaRetencion: e.target.value as CategoriaRetencionGasto })}
                className={inputClassName}
              >
                <option value="SERVICIO">Un trabajo o servicio</option>
                <option value="COMPRA">Una compra o comida</option>
              </select>
            ) : null}
            {editDraft.tipoDocumento === "FACTURA" || editDraft.tipoDocumento === "RECIBO" ? (
              <div className="flex flex-wrap gap-4 rounded-lg border border-[var(--color-border-soft)] px-3 py-2 text-xs sm:col-span-2">
                {editDraft.tipoDocumento === "FACTURA" ? (
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={editDraft.esCombustible} onChange={(e) => setEditDraft({ ...editDraft, esCombustible: e.target.checked })} />
                    Es combustible (gasolina, diésel)
                  </label>
                ) : null}
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={editDraft.esNoDeducible} onChange={(e) => setEditDraft({ ...editDraft, esNoDeducible: e.target.checked })} />
                  No sirve para descontar impuestos
                </label>
              </div>
            ) : null}

            <input
              required
              list="proveedores-caja"
              value={editDraft.proveedorNombre}
              onChange={(e) => {
                const nit = nitDeProveedor(e.target.value);
                setEditDraft({
                  ...editDraft,
                  proveedorNombre: e.target.value,
                  proveedorNitCi: nit && !editDraft.proveedorNitCi.trim() ? nit : editDraft.proveedorNitCi
                });
              }}
              className={`${inputClassName} ${editDraft.tipoDocumento === "RECIBO_DIRECTO" ? "sm:col-span-2" : ""}`}
              placeholder="Proveedor / beneficiario"
            />
            {editDraft.tipoDocumento === "RECIBO_DIRECTO" ? null : (
              <input
                value={editDraft.proveedorNitCi}
                onChange={(e) => setEditDraft({ ...editDraft, proveedorNitCi: e.target.value })}
                className={inputClassName}
                placeholder="NIT / CI (opcional)"
              />
            )}

            <input
              required
              value={editDraft.glosa}
              onChange={(e) => setEditDraft({ ...editDraft, glosa: e.target.value })}
              className={`${inputClassName} sm:col-span-2`}
              placeholder="Glosa"
            />
            {editDraft.tipoDocumento === "RECIBO_DIRECTO" ? null : (
              <input
                required={editDraft.tipoDocumento === "FACTURA" || editDraft.tipoDocumento === "RECIBO"}
                value={editDraft.numeroRespaldo}
                onChange={(e) => setEditDraft({ ...editDraft, numeroRespaldo: e.target.value })}
                className={inputClassName}
                placeholder={
                  editDraft.tipoDocumento === "FACTURA" || editDraft.tipoDocumento === "RECIBO"
                    ? "N° factura / recibo"
                    : "N° factura / recibo (opcional)"
                }
              />
            )}

            <div className="flex gap-2">
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={editDraft.montoTotal}
                onChange={(e) => setEditDraft({ ...editDraft, montoTotal: e.target.value })}
                className={inputClassName}
                placeholder="Monto"
              />
              <select
                value={editDraft.moneda}
                onChange={(e) => setEditDraft({ ...editDraft, moneda: e.target.value as MonedaCaja })}
                className={`${inputClassName} w-24`}
              >
                <option value="BOB">BOB</option>
                <option value="USD">USD</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-on-surface-variant)]">Centro de costo (opcional)</label>
              <AutocompleteSelect
                value={editDraft.centroCostoCajaId}
                onChange={(v) => setEditDraft({ ...editDraft, centroCostoCajaId: v })}
                options={centroOptions}
                placeholder="Buscar centro de costo..."
                className={inputClassName}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-on-surface-variant)]">Función de gasto (opcional)</label>
              <AutocompleteSelect
                value={editDraft.funcionGastoCajaId}
                onChange={(v) => setEditDraft({ ...editDraft, funcionGastoCajaId: v })}
                options={funcionOptions}
                placeholder="Buscar función de gasto..."
                className={inputClassName}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-on-surface-variant)]">Cuenta contable (opcional)</label>
              <AutocompleteSelect
                value={editDraft.cuentaContableCajaId}
                onChange={(v) => setEditDraft({ ...editDraft, cuentaContableCajaId: v })}
                options={cuentaOptions}
                placeholder="Buscar cuenta contable..."
                className={inputClassName}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-on-surface-variant)]">Partida de presupuesto (opcional)</label>
              <AutocompleteSelect
                value={editDraft.partidaPresupuestoId}
                onChange={(v) => setEditDraft({ ...editDraft, partidaPresupuestoId: v })}
                options={partidaOptionsDelMes([editDraft.fecha.slice(0, 7)], editDraft.partidaPresupuestoId)}
                placeholder="Buscar partida de presupuesto..."
                className={inputClassName}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] text-[var(--color-on-surface-variant)]">Categoría del reporte mensual</label>
              <select
                required
                value={editDraft.categoriaRendicion}
                onChange={(e) => setEditDraft({ ...editDraft, categoriaRendicion: e.target.value as CategoriaRendicionGasto })}
                className={inputClassName}
              >
                {Object.entries(CATEGORIA_RENDICION_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>

            <div className="flex gap-2 sm:col-span-2">
              <button
                type="submit"
                disabled={updateGastoMutation.isPending}
                className="flex-1 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--color-on-primary)] disabled:opacity-60"
              >
                {updateGastoMutation.isPending ? "Guardando..." : "Guardar cambios"}
              </button>
              <button
                type="button"
                onClick={() => setEditDraft(null)}
                className={buttonSecondaryClassName}
              >
                Cancelar
              </button>
            </div>
          </form>
        </ModalShell>
      ) : null}

      {pendientes.length > 0 ? (
        <article className="rounded-xl border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/8 p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--color-warning)]">
              <AlertTriangle size={15} /> {pendientes.length} gasto(s) pendiente(s) de sincronizar
            </h2>
            <button
              type="button"
              onClick={() => sincronizar()}
              disabled={sincronizando}
              className={buttonSecondaryClassName}
            >
              <RefreshCw size={13} className={sincronizando ? "animate-spin" : ""} />
              {sincronizando ? "Sincronizando..." : "Sincronizar ahora"}
            </button>
          </div>
          <div className="space-y-2 text-xs">
            {pendientes.map((item) => (
              <div key={item.localId} className="flex flex-col gap-1 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <div>
                  <p className="font-semibold">{item.payload.proveedorNombre} · {item.payload.glosa}</p>
                  <p className="text-[var(--color-on-surface-variant)]">
                    Guardado en este dispositivo el {formatFechaHora(item.createdAt)}
                    {item.ultimoError ? ` · último intento falló: ${item.ultimoError}` : ""}
                  </p>
                </div>
                <span className="font-mono font-bold">{item.payload.moneda} {formatMoneda(item.payload.montoTotal)}</span>
              </div>
            ))}
          </div>
        </article>
      ) : null}

      <article className="rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Gastos registrados</h2>
          <div className="flex flex-wrap gap-2">
            <select
              value={filtroCaja}
              onChange={(e) => handleCambiarFiltroCaja(e.target.value)}
              className={`${inputClassName} w-full sm:w-56`}
            >
              <option value="">Todas (cajas y bancos)</option>
              <optgroup label="Cajas">
                {cajas.map((c) => (
                  <option key={`caja-${c.id}`} value={`caja:${c.id}`}>{c.nombre}</option>
                ))}
              </optgroup>
              <optgroup label="Bancos">
                {cuentasBancarias.map((c) => (
                  <option key={`banco-${c.id}`} value={`banco:${c.id}`}>{c.banco} · {c.nombreCuenta}</option>
                ))}
              </optgroup>
            </select>
            <input
              type="date"
              value={filtroFechaInicio}
              onChange={(e) => handleCambiarFiltroFechaInicio(e.target.value)}
              className={`${inputClassName} w-full sm:w-40`}
              title="Desde"
            />
            <input
              type="date"
              value={filtroFechaFin}
              onChange={(e) => handleCambiarFiltroFechaFin(e.target.value)}
              className={`${inputClassName} w-full sm:w-40`}
              title="Hasta"
            />
          </div>
        </div>

        <div className="mb-4 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-on-surface-variant)]"
              />
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por proveedor, glosa, n° de factura/recibo, NIT o monto (ej. andrea 1200)"
                className={`${inputClassName} pl-9 pr-9`}
              />
              {busqueda ? (
                <button
                  type="button"
                  onClick={() => setBusqueda("")}
                  aria-label="Borrar búsqueda"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--color-on-surface-variant)] hover:text-[var(--color-on-surface)]"
                >
                  <X size={14} />
                </button>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setMostrarFiltros((v) => !v)}
              className={`${buttonSecondaryClassName} sm:w-auto`}
              aria-expanded={mostrarFiltros}
            >
              <SlidersHorizontal size={14} /> Filtros
              {filtrosActivos > 0 ? (
                <span className="rounded-full bg-[var(--color-primary)] px-1.5 text-[10px] font-bold text-[var(--color-on-primary)]">
                  {filtrosActivos}
                </span>
              ) : null}
            </button>
            <select
              value={orden}
              onChange={(e) => handleCambiarOrden(e.target.value as OrdenGastos)}
              className={`${inputClassName} sm:w-56`}
              aria-label="Ordenar"
            >
              {(Object.keys(ORDEN_LABEL) as OrdenGastos[]).map((key) => (
                <option key={key} value={key}>{ORDEN_LABEL[key]}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[var(--color-on-surface-variant)]">Para cerrar el mes:</span>
            <button
              type="button"
              aria-pressed={soloRepetidos}
              onClick={() => handleAlternarRepetidos()}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${soloRepetidos ? "border-[var(--color-error)] bg-[var(--color-error)]/15 text-[var(--color-error)]" : "border-[var(--color-border-soft)] text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container-highest)]"}`}
            >
              <Copy size={13} /> Posibles repetidos
            </button>
            <button
              type="button"
              aria-pressed={soloSinPartida}
              onClick={() => handleAlternarSinPartida()}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${soloSinPartida ? "border-[var(--color-warning)] bg-[var(--color-warning)]/18 text-[var(--color-warning)]" : "border-[var(--color-border-soft)] text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container-highest)]"}`}
            >
              <AlertTriangle size={13} /> Sin partida
            </button>
            <button
              type="button"
              aria-pressed={soloSinRespaldo}
              onClick={() => handleAlternarSinRespaldo()}
              title="Facturas, recibos y contratos de retención que todavía no tienen su n° de respaldo"
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${soloSinRespaldo ? "border-[var(--color-warning)] bg-[var(--color-warning)]/18 text-[var(--color-warning)]" : "border-[var(--color-border-soft)] text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container-highest)]"}`}
            >
              <FileWarning size={13} /> Sin respaldo
            </button>
          </div>

          {mostrarFiltros ? (
            <div className="grid gap-3 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-highest)]/40 p-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="space-y-1 text-xs font-semibold text-[var(--color-on-surface-variant)]">
                Categoría
                <select value={filtroCategoria} onChange={(e) => handleCambiarCategoria(e.target.value)} className={inputClassName}>
                  <option value="">Todas</option>
                  {(Object.keys(CATEGORIA_RENDICION_LABEL) as CategoriaRendicionGasto[]).map((key) => (
                    <option key={key} value={key}>{CATEGORIA_RENDICION_LABEL[key]}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs font-semibold text-[var(--color-on-surface-variant)]">
                Comprobante
                <select value={filtroComprobante} onChange={(e) => handleCambiarComprobante(e.target.value)} className={inputClassName}>
                  <option value="">Todos</option>
                  {(comprobantesQuery.data?.data ?? []).map((c) => (
                    <option key={c.id} value={c.id}>{c.nombre}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs font-semibold text-[var(--color-on-surface-variant)]">
                Estado
                <select value={filtroEstado} onChange={(e) => handleCambiarEstado(e.target.value)} className={inputClassName}>
                  <option value="">Todos</option>
                  {(Object.keys(ESTADO_LABEL) as EstadoGastoCaja[]).map((key) => (
                    <option key={key} value={key}>{ESTADO_LABEL[key]}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs font-semibold text-[var(--color-on-surface-variant)]">
                Origen
                <select value={filtroOrigen} onChange={(e) => handleCambiarOrigen(e.target.value)} className={inputClassName}>
                  <option value="">Caja y banco</option>
                  <option value="CAJA">Caja</option>
                  <option value="BANCO">Banco</option>
                </select>
              </label>
              <label className="space-y-1 text-xs font-semibold text-[var(--color-on-surface-variant)]">
                Monto desde (Bs)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={filtroMontoMin}
                  onChange={(e) => setFiltroMontoMin(e.target.value)}
                  className={inputClassName}
                  placeholder="0,00"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-[var(--color-on-surface-variant)]">
                Monto hasta (Bs)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={filtroMontoMax}
                  onChange={(e) => setFiltroMontoMax(e.target.value)}
                  className={inputClassName}
                  placeholder="Sin límite"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-[var(--color-on-surface-variant)]">
                Clasificación
                <select
                  value={filtroClasificacion}
                  onChange={(e) => handleCambiarClasificacion(e.target.value as "" | "true" | "false")}
                  className={inputClassName}
                >
                  <option value="">Todas</option>
                  <option value="true">Con información incompleta</option>
                  <option value="false">Completas</option>
                </select>
              </label>
              <div className="flex items-end">
                <button type="button" onClick={handleLimpiarFiltros} className={`${buttonSecondaryClassName} w-full`}>
                  <X size={14} /> Limpiar todo (incluye fechas)
                </button>
              </div>
            </div>
          ) : null}

          {metaGastos ? (
            <p className="text-xs text-[var(--color-on-surface-variant)]">
              {metaGastos.total} gasto(s) encontrado(s)
              {metaGastos.totalMonto !== undefined ? (
                <>
                  {" · "}Total:{" "}
                  <span className="font-mono font-bold text-[var(--color-on-surface)]">Bs {formatMoneda(metaGastos.totalMonto)}</span>
                  {filtroEstado ? "" : " (sin anulados)"}
                </>
              ) : null}
            </p>
          ) : null}
        </div>

        {seleccionados.size > 0 ? (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/8 px-3 py-2 text-sm">
            <span className="font-semibold">{seleccionados.size} gasto(s) seleccionado(s)</span>
            <div className="flex gap-2">
              <button type="button" onClick={() => setMostrarClasificar(true)} className="rounded-lg bg-[var(--color-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--color-on-primary)]">
                Clasificar seleccionados
              </button>
              <button type="button" onClick={() => setSeleccionados(new Set())} className={buttonSecondaryClassName}>
                Quitar selección
              </button>
            </div>
          </div>
        ) : null}

        {gastosQuery.isLoading ? (
          <p className="px-1 py-4 text-center text-sm text-[var(--color-on-surface-variant)]">Cargando gastos...</p>
        ) : null}
        {!gastosQuery.isLoading && gastos.length === 0 ? (
          <div className="px-1 py-4 text-center text-sm text-[var(--color-on-surface-variant)]">
            <p>No se encontraron gastos.</p>
            {filtroFechaInicio || filtroFechaFin ? (
              <button
                type="button"
                onClick={() => {
                  setFiltroFechaInicio("");
                  setFiltroFechaFin("");
                  setPagina(1);
                }}
                className="mt-2 text-xs font-semibold text-[var(--color-primary)] underline"
              >
                Buscar en todas las fechas (ahora solo del {filtroFechaInicio ? formatFecha(filtroFechaInicio) : "inicio"} al{" "}
                {filtroFechaFin ? formatFecha(filtroFechaFin) : "hoy"})
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Lista en tarjetas: mucho más legible en teléfono que una tabla ancha con scroll horizontal. */}
        <div className="space-y-2 sm:hidden">
          {gastos.map((item) => (
            <div key={item.id} className="rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-highest)] p-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <label className="flex items-start gap-2">
                  {item.estado === "REGISTRADO" ? (
                    <input type="checkbox" className="mt-1" checked={seleccionados.has(item.id)} onChange={() => alternarSeleccion(item.id)} aria-label="Seleccionar gasto" />
                  ) : null}
                  <span className="font-semibold">{item.proveedorNombre}</span>
                </label>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${ESTADO_CLASS[item.estado]}`}>{ESTADO_LABEL[item.estado]}</span>
                  {item.estado !== "ANULADO" && item.posibleRepetido ? (
                    <span className="flex items-center gap-1 rounded-full bg-[var(--color-error)]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--color-error)]">
                      <Copy size={10} /> Posible repetido
                    </span>
                  ) : null}
                  {item.estado !== "ANULADO" && !item.partidaPresupuesto ? (
                    <span className="flex items-center gap-1 rounded-full bg-[var(--color-warning)]/18 px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--color-warning)]">
                      <AlertTriangle size={10} /> Sin partida
                    </span>
                  ) : null}
                  {item.informacionIncompleta ? (
                    <span className="flex items-center gap-1 rounded-full bg-[var(--color-warning)]/18 px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--color-warning)]">
                      <AlertTriangle size={10} /> Info incompleta
                    </span>
                  ) : null}
                </div>
              </div>
              <p className="text-xs text-[var(--color-on-surface-variant)]">{item.glosa}</p>
              <p className="mt-1 text-[10px] text-[var(--color-on-surface-variant)]">
                {CATEGORIA_RENDICION_LABEL[item.categoriaRendicion]}
                {item.numeroRespaldo ? ` · Respaldo: ${item.numeroRespaldo}` : ""}
              </p>
              <div className="mt-2 flex items-center justify-between text-xs text-[var(--color-on-surface-variant)]">
                <span>{formatFecha(item.fecha)} · {item.origen === "BANCO" ? `Banco: ${item.cuentaBancariaCaja?.banco ?? "-"}` : (item.caja?.nombre ?? "-")}</span>
                <span className="font-mono font-bold text-[var(--color-on-surface)]">{item.moneda} {formatMoneda(item.montoTotal)}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setViewingGasto(item)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-outline-variant)] px-3 py-1.5 text-xs font-semibold text-[var(--color-on-surface-variant)]"
                >
                  <Eye size={12} /> Ver
                </button>
                {item.estado === "REGISTRADO" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleStartEdit(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-primary)]/45 px-3 py-1.5 text-xs font-semibold text-[var(--color-primary)]"
                    >
                      <Pencil size={12} /> Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAnularGasto(item.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-error)]/45 px-3 py-1.5 text-xs font-semibold text-[var(--color-error)]"
                    >
                      <Ban size={12} /> Anular
                    </button>
                  </>
                ) : null}
                {item.origen === "BANCO" && item.estado !== "ANULADO" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleExportComprobante(item.id, "excel")}
                      disabled={generandoComprobante === `${item.id}-excel`}
                      className={buttonSecondaryClassName}
                      title="Comprobante de Egresos (Excel)"
                    >
                      <FileSpreadsheet size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportComprobante(item.id, "pdf")}
                      disabled={generandoComprobante === `${item.id}-pdf`}
                      className={buttonSecondaryClassName}
                      title="Comprobante de Egresos (PDF)"
                    >
                      <FileText size={12} />
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          ))}
        </div>

        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr>
                <th className="px-3 py-2">
                  <input
                    type="checkbox"
                    aria-label="Seleccionar todos los registrados de esta página"
                    checked={
                      gastos.some((g) => g.estado === "REGISTRADO") &&
                      gastos.filter((g) => g.estado === "REGISTRADO").every((g) => seleccionados.has(g.id))
                    }
                    onChange={(e) =>
                      setSeleccionados((prev) => {
                        const nuevo = new Set(prev);
                        for (const g of gastos) {
                          if (g.estado !== "REGISTRADO") continue;
                          if (e.target.checked) nuevo.add(g.id);
                          else nuevo.delete(g.id);
                        }
                        return nuevo;
                      })
                    }
                  />
                </th>
                {["Fecha", "Origen", "Proveedor", "Glosa", "Respaldo", "Monto", "Estado", "Acciones"].map((title) => (
                  <th key={title} className="px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-[var(--color-on-surface-variant)]">{title}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border-soft)]">
              {gastos.map((item) => (
                <tr key={item.id} className="transition hover:bg-[var(--color-surface-container-highest)]">
                  <td className="px-3 py-2">
                    {item.estado === "REGISTRADO" ? (
                      <input type="checkbox" checked={seleccionados.has(item.id)} onChange={() => alternarSeleccion(item.id)} aria-label="Seleccionar gasto" />
                    ) : null}
                  </td>
                  <td className="px-3 py-2 text-xs">{formatFecha(item.fecha)}</td>
                  <td className="px-3 py-2 text-xs">
                    {item.origen === "BANCO"
                      ? `Banco: ${item.cuentaBancariaCaja?.banco ?? "-"}`
                      : (item.caja?.nombre ?? "-")}
                  </td>
                  <td className="px-3 py-2 text-xs font-semibold">{item.proveedorNombre}</td>
                  <td className="px-3 py-2 text-xs">
                    <p>{item.glosa}</p>
                    <p className="text-[10px] text-[var(--color-on-surface-variant)]">{CATEGORIA_RENDICION_LABEL[item.categoriaRendicion]}</p>
                  </td>
                  <td className="px-3 py-2 text-xs">{item.numeroRespaldo || "-"}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-xs">{item.moneda} {formatMoneda(item.montoTotal)}</td>
                  <td className="px-3 py-2 text-xs">
                    <div className="flex flex-col items-start gap-1">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${ESTADO_CLASS[item.estado]}`}>{ESTADO_LABEL[item.estado]}</span>
                      {item.estado !== "ANULADO" && item.posibleRepetido ? (
                        <span className="flex items-center gap-1 rounded-full bg-[var(--color-error)]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--color-error)]">
                          <Copy size={10} /> Posible repetido
                        </span>
                      ) : null}
                      {item.estado !== "ANULADO" && !item.partidaPresupuesto ? (
                        <span className="flex items-center gap-1 rounded-full bg-[var(--color-warning)]/18 px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--color-warning)]">
                          <AlertTriangle size={10} /> Sin partida
                        </span>
                      ) : null}
                      {item.informacionIncompleta ? (
                        <span className="flex items-center gap-1 rounded-full bg-[var(--color-warning)]/18 px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--color-warning)]">
                          <AlertTriangle size={10} /> Info incompleta
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-xs">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setViewingGasto(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-outline-variant)] px-3 py-1.5 text-xs font-semibold text-[var(--color-on-surface-variant)]"
                      >
                        <Eye size={12} /> Ver
                      </button>
                      {item.estado === "REGISTRADO" ? (
                        <>
                          <button type="button" onClick={() => handleStartEdit(item)} className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-primary)]/45 px-3 py-1.5 text-xs font-semibold text-[var(--color-primary)]">
                            <Pencil size={12} /> Editar
                          </button>
                          <button type="button" onClick={() => handleAnularGasto(item.id)} className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-error)]/45 px-3 py-1.5 text-xs font-semibold text-[var(--color-error)]">
                            <Ban size={12} /> Anular
                          </button>
                        </>
                      ) : null}
                      {item.origen === "BANCO" && item.estado !== "ANULADO" ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleExportComprobante(item.id, "excel")}
                            disabled={generandoComprobante === `${item.id}-excel`}
                            className={buttonSecondaryClassName}
                            title="Comprobante de Egresos (Excel)"
                          >
                            <FileSpreadsheet size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExportComprobante(item.id, "pdf")}
                            disabled={generandoComprobante === `${item.id}-pdf`}
                            className={buttonSecondaryClassName}
                            title="Comprobante de Egresos (PDF)"
                          >
                            <FileText size={12} />
                          </button>
                        </>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {gastos.length > 0 ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[var(--color-on-surface-variant)]">
              Página {metaGastos?.page ?? pagina} de {totalPaginasGastos} · {metaGastos?.total ?? gastos.length} gasto(s)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPagina((p) => Math.max(1, p - 1))}
                disabled={pagina <= 1 || gastosQuery.isFetching}
                className={buttonSecondaryClassName}
              >
                <ChevronLeft size={14} /> Anterior
              </button>
              <button
                type="button"
                onClick={() => setPagina((p) => Math.min(totalPaginasGastos, p + 1))}
                disabled={pagina >= totalPaginasGastos || gastosQuery.isFetching}
                className={buttonSecondaryClassName}
              >
                Siguiente <ChevronRight size={14} />
              </button>
            </div>
          </div>
        ) : null}
      </article>

      {viewingGasto ? (
        <ModalShell onClose={() => setViewingGasto(null)}>
          <h2 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-[var(--color-primary)]">
            <Eye size={16} /> Detalle del gasto
          </h2>
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${ESTADO_CLASS[viewingGasto.estado]}`}>
                {ESTADO_LABEL[viewingGasto.estado]}
              </span>
              <span className="rounded-full bg-[var(--color-surface-container-highest)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--color-on-surface-variant)]">
                {viewingGasto.comprobante?.nombre ?? TIPO_DOCUMENTO_LABEL[viewingGasto.tipoDocumento]}
              </span>
              {viewingGasto.esNoDeducible ? (
                <span className="rounded-full bg-[var(--color-warning)]/18 px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--color-warning)]">
                  No deducible
                </span>
              ) : null}
            </div>

            {viewingGasto.estado === "ANULADO" && viewingGasto.anulacion ? (
              <p className="rounded-lg border border-[var(--color-error)]/35 bg-[var(--color-error)]/8 px-3 py-2 text-xs text-[var(--color-error)]">
                Anulado el {formatFechaHora(viewingGasto.anulacion.createdAt)}: {viewingGasto.anulacion.motivo}
              </p>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <p className="text-[11px] uppercase tracking-wide text-[var(--color-on-surface-variant)]">Fecha</p>
                <p className="font-semibold">{formatFecha(viewingGasto.fecha)}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wide text-[var(--color-on-surface-variant)]">Origen</p>
                <p className="font-semibold">
                  {viewingGasto.origen === "BANCO"
                    ? `Banco: ${viewingGasto.cuentaBancariaCaja?.banco ?? "-"} · ${viewingGasto.cuentaBancariaCaja?.nombreCuenta ?? "-"}`
                    : (viewingGasto.caja?.nombre ?? "-")}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wide text-[var(--color-on-surface-variant)]">Proveedor / beneficiario</p>
                <p className="font-semibold">{viewingGasto.proveedorNombre}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wide text-[var(--color-on-surface-variant)]">NIT / CI</p>
                <p className="font-semibold">{viewingGasto.proveedorNitCi || "-"}</p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-[11px] uppercase tracking-wide text-[var(--color-on-surface-variant)]">Glosa</p>
                <p className="font-semibold">{viewingGasto.glosa}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wide text-[var(--color-on-surface-variant)]">N° factura / recibo</p>
                <p className="font-semibold">{viewingGasto.numeroRespaldo || "-"}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wide text-[var(--color-on-surface-variant)]">Monto</p>
                <p className="font-mono font-bold">{viewingGasto.moneda} {formatMoneda(viewingGasto.montoTotal)}</p>
              </div>
              {viewingGasto.tipoDocumento === "CONTRATO_RETENCION" ? (
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-[var(--color-on-surface-variant)]">Categoría de retención</p>
                  <p className="font-semibold">{viewingGasto.categoriaRetencion === "SERVICIO" ? "Servicio (RC-IVA + IT)" : "Compra / alimentación (IUE + IT)"}</p>
                </div>
              ) : null}
              <div>
                <p className="text-[11px] uppercase tracking-wide text-[var(--color-on-surface-variant)]">Categoría del reporte mensual</p>
                <p className="font-semibold">{CATEGORIA_RENDICION_LABEL[viewingGasto.categoriaRendicion]}</p>
              </div>
            </div>

            {Number(viewingGasto.montoCreditoFiscalIva) > 0 ||
            Number(viewingGasto.montoRetencionRcIva) > 0 ||
            Number(viewingGasto.montoRetencionIueCompras) > 0 ||
            Number(viewingGasto.montoRetencionIt) > 0 ? (
              <div className="rounded-lg border border-[var(--color-outline-variant)] bg-[var(--color-surface-container-high)] p-3">
                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--color-on-surface-variant)]">
                  <Calculator size={12} /> Desglose tributario
                </p>
                <div className="space-y-1 text-xs">
                  {Number(viewingGasto.montoCreditoFiscalIva) > 0 ? <p>Crédito fiscal IVA: <span className="font-bold">{formatMoneda(viewingGasto.montoCreditoFiscalIva)}</span></p> : null}
                  {Number(viewingGasto.montoRetencionRcIva) > 0 ? <p>Retención RC-IVA: <span className="font-bold">{formatMoneda(viewingGasto.montoRetencionRcIva)}</span></p> : null}
                  {Number(viewingGasto.montoRetencionIueCompras) > 0 ? <p>Retención IUE Compras: <span className="font-bold">{formatMoneda(viewingGasto.montoRetencionIueCompras)}</span></p> : null}
                  {Number(viewingGasto.montoRetencionIt) > 0 ? <p>Retención IT: <span className="font-bold">{formatMoneda(viewingGasto.montoRetencionIt)}</span></p> : null}
                </div>
              </div>
            ) : null}

            <div className="rounded-lg border border-[var(--color-outline-variant)] p-3">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[var(--color-on-surface-variant)]">Clasificación</p>
              <div className="space-y-1.5 text-xs">
                {(["centroCostoCaja", "funcionGastoCaja", "cuentaContableCaja", "partidaPresupuesto"] as const).map((campo) => {
                  const ref = viewingGasto[campo];
                  const label = CAMPO_FALTANTE_LABEL[campo];
                  return (
                    <div key={campo} className="flex items-center justify-between gap-2">
                      <span className="text-[var(--color-on-surface-variant)]">{label}</span>
                      {ref ? (
                        <span className="flex items-center gap-1 font-semibold text-[var(--color-success)]">
                          <CheckCircle2 size={12} />
                          {"codigo" in ref ? `${ref.codigo} · ${ref.nombre}` : ref.descripcion}
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 font-semibold text-[var(--color-warning)]">
                          <AlertTriangle size={12} /> Falta completar
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
              {viewingGasto.informacionIncompleta && viewingGasto.estado === "REGISTRADO" ? (
                <button
                  type="button"
                  onClick={() => {
                    handleStartEdit(viewingGasto);
                    setViewingGasto(null);
                  }}
                  className="mt-3 inline-flex items-center gap-1 rounded-lg border border-[var(--color-primary)]/45 px-3 py-1.5 text-xs font-semibold text-[var(--color-primary)]"
                >
                  <Pencil size={12} /> Completar clasificación
                </button>
              ) : null}
            </div>
          </div>
        </ModalShell>
      ) : null}
    </section>
  );
}
