import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/lib/queryKeys";
import { Download, Mail, Printer, ReceiptText, RefreshCw, Search, X } from "lucide-react";
import { usePermisos } from "@/features/auth/hooks/usePermisos";
import { descargarPdfFactura } from "@/features/facturasElectronicas/api/facturasElectronicasApi";
import { useEmisoresQuery, useEstadoSyncQuery, useFacturasQuery, useSincronizarCorreoMutation } from "@/features/facturasElectronicas/hooks/useFacturasElectronicas";
import type { EmisorResumen, FacturaElectronica } from "@/features/facturasElectronicas/model/facturasElectronicas.schema";
import { formatBs } from "@/features/solicitudesPago/lib/etiquetas";
import { ApiError, mensajeDeError } from "@/shared/api/core/apiError";
import { ProveedoresPanel } from "@/features/facturasElectronicas/ui/ProveedoresPanel";
import { SubrouteBackButton } from "@/shared/ui/SubrouteBackButton";
import { useToast } from "@/shared/ui/toast/ToastProvider";

const inputClassName =
  "rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-highest)] px-3 py-2 text-sm text-[var(--color-on-surface)] outline-none focus:border-[var(--color-primary)]";
const botonSecundario =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--color-outline-variant)] px-3 py-2 text-xs font-semibold text-[var(--color-on-surface-variant)] transition hover:border-[var(--color-primary)] hover:text-[var(--color-on-surface)] disabled:opacity-50";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const rangoMes = (anio: number, mes: number) => ({ desde: iso(new Date(anio, mes - 1, 1)), hasta: iso(new Date(anio, mes, 0)) });

// Las fechas del SIAT son hora de Bolivia: se muestran siempre en esa zona
const fechaHora = (valor: string) =>
  new Date(valor).toLocaleString("es-BO", { timeZone: "America/La_Paz", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });

type Vista = "PROVEEDORES" | "PROVEEDOR" | "FACTURAS";
type FiltroEstado = "TODAS" | "VIGENTE" | "ANULADA";

function Insignia({ estado }: { estado: FacturaElectronica["estado"] }) {
  return estado === "VIGENTE" ? (
    <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600">Vigente</span>
  ) : (
    <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-red-500">Anulada</span>
  );
}

// Factura completa: líneas del detalle y representación gráfica (PDF) que mandó el SIAT
function FacturaModal({ factura, onClose }: { factura: FacturaElectronica | null; onClose: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [sinPdf, setSinPdf] = useState(false);
  const marco = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!factura) return;
    let direccion: string | null = null;
    let activo = true;
    setUrl(null);
    setSinPdf(false);
    descargarPdfFactura(factura.id)
      .then((blob) => {
        if (!activo) return;
        direccion = URL.createObjectURL(blob);
        setUrl(direccion);
      })
      .catch(() => activo && setSinPdf(true));
    return () => {
      activo = false;
      if (direccion) URL.revokeObjectURL(direccion);
    };
  }, [factura]);

  useEffect(() => {
    if (!factura) return;
    function alPulsar(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.stopImmediatePropagation();
      onClose();
    }
    window.addEventListener("keydown", alPulsar, true);
    return () => window.removeEventListener("keydown", alPulsar, true);
  }, [factura, onClose]);

  if (!factura) return null;
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Factura electrónica"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-[94vh] w-full max-w-6xl flex-col rounded-xl bg-[var(--color-surface-container-high)] shadow-lg">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-soft)] px-5 py-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold">
              Factura Nº {factura.numeroFactura} <Insignia estado={factura.estado} />
            </h2>
            <p className="text-xs text-[var(--color-on-surface-variant)]">
              {factura.razonSocialEmisor} · NIT {factura.nitEmisor} · {fechaHora(factura.fechaEmision)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className={botonSecundario} disabled={!url} onClick={() => marco.current?.contentWindow?.print()}>
              <Printer size={14} /> Imprimir
            </button>
            {url ? (
              <a className={botonSecundario} href={url} download={`Factura-${factura.nitEmisor}-${factura.numeroFactura}.pdf`}>
                <Download size={14} /> Descargar PDF
              </a>
            ) : null}
            <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-lg p-1.5 text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container-highest)]">
              <X size={18} />
            </button>
          </div>
        </header>
        <div className="grid min-h-0 flex-1 gap-3 p-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="min-h-0 space-y-3 overflow-y-auto pr-1 text-sm">
            <div className="rounded-lg border border-[var(--color-border-soft)] p-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-on-surface-variant)]">Comprador</p>
              <p className="font-semibold">{factura.razonSocialComprador}</p>
              <p className="text-xs text-[var(--color-on-surface-variant)]">NIT {factura.nitComprador}</p>
            </div>
            <div className="rounded-lg border border-[var(--color-border-soft)] p-3">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--color-on-surface-variant)]">Detalle</p>
              {factura.detalle.map((linea, i) => (
                <div key={i} className="flex justify-between gap-3 border-t border-[var(--color-border-soft)] py-2 first:border-t-0 first:pt-0">
                  <div className="min-w-0">
                    <p className="whitespace-pre-line break-words">{linea.descripcion}</p>
                    <p className="text-xs text-[var(--color-on-surface-variant)]">
                      {linea.cantidad} × {linea.precioUnitario.toFixed(2)}
                      {linea.montoDescuento ? ` − desc. ${linea.montoDescuento.toFixed(2)}` : ""}
                    </p>
                  </div>
                  <p className="whitespace-nowrap tabular-nums">{formatBs(linea.subTotal)}</p>
                </div>
              ))}
              <p className="mt-2 flex justify-between border-t border-[var(--color-border-soft)] pt-2 font-bold">
                <span>Total</span>
                <span className={`tabular-nums ${factura.estado === "ANULADA" ? "line-through" : ""}`}>{formatBs(factura.montoTotal)}</span>
              </p>
            </div>
            {factura.estado === "ANULADA" && factura.anuladaAt ? (
              <p className="rounded-lg bg-red-500/10 p-3 text-xs text-red-500">Anulada el {fechaHora(factura.anuladaAt)}. No cuenta para los totales.</p>
            ) : null}
            <div className="rounded-lg border border-[var(--color-border-soft)] p-3 text-xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-on-surface-variant)]">Código de autorización (CUF)</p>
              <p className="break-all font-mono">{factura.cuf}</p>
              <p className="mt-2 text-[var(--color-on-surface-variant)]">
                Proveedor en el sistema: {factura.proveedor ? <b className="text-[var(--color-on-surface)]">{factura.proveedor.nombre}</b> : "no registrado con este NIT"}
              </p>
            </div>
          </div>
          <div className="min-h-0 rounded bg-neutral-500/20 p-2">
            {sinPdf ? (
              <p className="py-10 text-center text-sm text-[var(--color-on-surface-variant)]">Esta factura no trae PDF.</p>
            ) : url ? (
              <iframe ref={marco} title="Factura (PDF)" src={url} className="h-full w-full rounded bg-white" />
            ) : (
              <p className="py-10 text-center text-sm text-[var(--color-on-surface-variant)]">Cargando PDF...</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function FacturasElectronicasPage() {
  const { can } = usePermisos();
  const { showError, showSuccess } = useToast();
  const ahora = new Date();
  const [desde, setDesde] = useState(`${ahora.getFullYear()}-01-01`);
  const [hasta, setHasta] = useState(`${ahora.getFullYear()}-12-31`);
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState<FiltroEstado>("TODAS");
  const [vista, setVista] = useState<Vista>("PROVEEDORES");
  const [nit, setNit] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<FacturaElectronica | null>(null);
  const rangoValido = Boolean(desde) && Boolean(hasta) && desde <= hasta;

  const emisores = useEmisoresQuery({ desde, hasta, busqueda: busqueda.trim() }, rangoValido && vista !== "PROVEEDORES");
  const lista = useFacturasQuery(
    { desde, hasta, sinPaginar: true, ...(nit ? { nit } : {}), ...(estado !== "TODAS" ? { estado } : {}), ...(busqueda.trim() ? { busqueda: busqueda.trim() } : {}) },
    rangoValido && vista === "FACTURAS"
  );
  const queryClient = useQueryClient();
  const sync = useEstadoSyncQuery();
  const sincronizar = useSincronizarCorreoMutation();

  const facturas = lista.data?.data ?? [];
  const meta = lista.data?.meta;
  const filasEmisor = emisores.data?.data ?? [];
  const totales = useMemo(
    () => filasEmisor.reduce((acc, e) => ({ vigentes: acc.vigentes + e.vigentes, anuladas: acc.anuladas + e.anuladas, monto: acc.monto + e.montoVigente }), { vigentes: 0, anuladas: 0, monto: 0 }),
    [filasEmisor]
  );

  const atajos = [
    { texto: "Este mes", ...rangoMes(ahora.getFullYear(), ahora.getMonth() + 1) },
    { texto: "Mes anterior", ...rangoMes(ahora.getFullYear(), ahora.getMonth()) },
    { texto: "Últimos 3 meses", desde: iso(new Date(ahora.getFullYear(), ahora.getMonth() - 2, 1)), hasta: iso(new Date(ahora.getFullYear(), ahora.getMonth() + 1, 0)) },
    { texto: "Este año", desde: `${ahora.getFullYear()}-01-01`, hasta: `${ahora.getFullYear()}-12-31` }
  ];

  function verEmisor(fila: EmisorResumen) {
    setNit(fila.nitEmisor);
    setVista("FACTURAS");
  }

  async function leerCorreo() {
    try {
      await sincronizar.mutateAsync();
    } catch (error) {
      showError(mensajeDeError(error, "No se pudo leer el correo."));
    }
  }

  const s = sync.data?.data;
  const progreso = s?.progreso ?? null;
  const leyendo = progreso?.enCurso ?? false;

  // Al terminar la lectura (aunque la haya lanzado otra persona) se refresca todo y se avisa el resultado
  const eraLeyendo = useRef(false);
  useEffect(() => {
    if (leyendo) {
      eraLeyendo.current = true;
      return;
    }
    if (!eraLeyendo.current || !progreso) return;
    eraLeyendo.current = false;
    void queryClient.invalidateQueries({ queryKey: queryKeys.facturasElectronicas.all });
    if (progreso.error) showError(`No se pudo leer el correo: ${progreso.error}`);
    else showSuccess(`Correo leído: ${progreso.facturasNuevas} facturas nuevas, ${progreso.anulaciones} anulaciones${progreso.fallidos ? `, ${progreso.fallidos} con error` : ""}.`);
  }, [leyendo, progreso, queryClient]);
  const errorLista = vista === "FACTURAS" ? lista.error : vista === "PROVEEDOR" ? emisores.error : null;

  return (
    <section className="space-y-6 text-[var(--color-on-surface)]">
      <header className="rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-6">
        <div className="mb-4">
          <SubrouteBackButton />
        </div>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-[var(--color-primary)]/14 p-2.5 text-[var(--color-primary)]">
              <ReceiptText size={18} />
            </div>
            <div>
              <h1 className="font-headline text-3xl font-extrabold">Facturas SIAT</h1>
              <p className="mt-2 text-sm text-[var(--color-on-surface-variant)]">
                Facturas electrónicas y anulaciones que llegan al correo de la empresa, ordenadas por proveedor (NIT).
              </p>
            </div>
          </div>
          {can("pagos.facturas", "sincronizar") ? (
            <button type="button" onClick={() => void leerCorreo()} disabled={sincronizar.isPending || leyendo || s?.configurado === false} className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-[var(--color-on-primary)] hover:opacity-90 disabled:opacity-50">
              <RefreshCw size={15} className={sincronizar.isPending || leyendo ? "animate-spin" : ""} /> {sincronizar.isPending || leyendo ? "Leyendo correo..." : "Leer correo ahora"}
            </button>
          ) : null}
        </div>
        <p className="mt-4 flex flex-wrap items-center gap-x-2 text-xs text-[var(--color-on-surface-variant)]">
          <Mail size={13} />
          {leyendo && progreso
            ? progreso.total > 0
              ? `Leyendo el correo: ${progreso.revisados} de ${progreso.total} mensajes · ${progreso.facturasNuevas} facturas nuevas. Puedes seguir usando el sistema.`
              : "Conectando con el correo y buscando mensajes nuevos del SIAT..."
            : s?.configurado === false
            ? "El correo todavía no está conectado: falta configurarlo en el servidor."
            : s?.ultimaSyncAt
              ? `Última lectura del correo: ${fechaHora(s.ultimaSyncAt)} · ${s.total} facturas guardadas.`
              : "Todavía no se leyó el correo."}
          {s?.ultimoError ? <span className="text-red-500">Último aviso: {s.ultimoError}</span> : null}
        </p>
      </header>

      {vista !== "PROVEEDORES" ? (
        <>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-xs text-[var(--color-on-surface-variant)]">
          Desde
          <input type="date" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} className={inputClassName} aria-label="Desde" />
        </label>
        <label className="flex items-center gap-2 text-xs text-[var(--color-on-surface-variant)]">
          Hasta
          <input type="date" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} className={inputClassName} aria-label="Hasta" />
        </label>
        <div className="relative min-w-[220px] flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-on-surface-variant)]" />
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar proveedor, NIT, Nº de factura o CUF" className={`${inputClassName} w-full pl-9`} />
        </div>
        {vista === "FACTURAS" ? (
          <select value={estado} onChange={(e) => setEstado(e.target.value as FiltroEstado)} className={inputClassName} aria-label="Estado">
            <option value="TODAS">Vigentes y anuladas</option>
            <option value="VIGENTE">Solo vigentes</option>
            <option value="ANULADA">Solo anuladas</option>
          </select>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {atajos.map((a) => (
          <button
            key={a.texto}
            type="button"
            onClick={() => { setDesde(a.desde); setHasta(a.hasta); }}
            className={`rounded-full border px-3 py-1 font-semibold transition ${
              desde === a.desde && hasta === a.hasta ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-on-surface)]" : "border-[var(--color-outline-variant)] text-[var(--color-on-surface-variant)] hover:border-[var(--color-primary)]"
            }`}
          >
            {a.texto}
          </button>
        ))}
        {!rangoValido ? <span className="text-red-500">Elige un rango válido: “Desde” no puede ser posterior a “Hasta”.</span> : null}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { t: "Proveedores", v: String(filasEmisor.length) },
          { t: "Facturas vigentes", v: String(totales.vigentes) },
          { t: "Anuladas", v: String(totales.anuladas), alerta: totales.anuladas > 0 },
          { t: "Monto vigente", v: formatBs(totales.monto) }
        ].map((c) => (
          <div key={c.t} className="rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-on-surface-variant)]">{c.t}</p>
            <p className={`mt-1 text-2xl font-extrabold tabular-nums ${c.alerta ? "text-red-500" : ""}`}>{emisores.isError ? "—" : c.v}</p>
          </div>
        ))}
      </div>

        </>
      ) : null}

      <article className="rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-5">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {(["PROVEEDORES", "PROVEEDOR", "FACTURAS"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => { setVista(v); if (v !== "FACTURAS") setNit(null); }}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${vista === v ? "bg-[var(--color-primary)]/14 text-[var(--color-primary)]" : "text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container)]"}`}
            >
              {v === "PROVEEDORES" ? "Proveedores" : v === "PROVEEDOR" ? "Resumen por NIT" : "Todas las facturas"}
            </button>
          ))}
          {nit ? (
            <button type="button" className={botonSecundario} onClick={() => setNit(null)}>
              NIT {nit} <X size={12} />
            </button>
          ) : null}
        </div>

        {errorLista ? (
          <div className="space-y-3 py-8 text-center">
            <p className="text-sm font-semibold text-red-500">No se pudieron cargar las facturas.</p>
            <p className="text-xs text-[var(--color-on-surface-variant)]">
              {mensajeDeError(errorLista, "No hay conexión con el servidor.")}
              {errorLista instanceof ApiError && errorLista.statusCode ? ` (código ${errorLista.statusCode})` : ""}
            </p>
            <button type="button" className={botonSecundario} onClick={() => { void emisores.refetch(); void lista.refetch(); }}>Reintentar</button>
          </div>
        ) : vista === "PROVEEDORES" ? (
          <ProveedoresPanel />
        ) : vista === "PROVEEDOR" ? (
          emisores.isLoading ? (
            <p className="py-8 text-center text-sm text-[var(--color-on-surface-variant)]">Cargando...</p>
          ) : filasEmisor.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--color-on-surface-variant)]">No hay facturas en este rango de fechas.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-[var(--color-on-surface-variant)]">
                    <th className="pb-2 pr-3">NIT</th>
                    <th className="pb-2 pr-3">Proveedor</th>
                    <th className="pb-2 pr-3 text-right">Facturas</th>
                    <th className="pb-2 pr-3 text-right">Anuladas</th>
                    <th className="pb-2 pr-3 text-right">Monto vigente</th>
                    <th className="pb-2">Última</th>
                  </tr>
                </thead>
                <tbody>
                  {filasEmisor.map((f) => (
                    <tr key={f.nitEmisor} onClick={() => verEmisor(f)} className="cursor-pointer border-t border-[var(--color-border-soft)] hover:bg-[var(--color-surface-container)]">
                      <td className="py-2.5 pr-3 font-semibold tabular-nums">{f.nitEmisor}</td>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold">{f.razonSocialEmisor}</p>
                        <p className="text-xs text-[var(--color-on-surface-variant)]">{f.proveedor ? `En el sistema como ${f.proveedor.nombre}` : "No está en la lista de proveedores"}</p>
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{f.vigentes}</td>
                      <td className={`py-2.5 pr-3 text-right tabular-nums ${f.anuladas ? "text-red-500" : ""}`}>{f.anuladas}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{formatBs(f.montoVigente)}</td>
                      <td className="py-2.5 whitespace-nowrap text-xs">{f.ultima ? fechaHora(f.ultima).slice(0, 10) : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : lista.isLoading ? (
          <p className="py-8 text-center text-sm text-[var(--color-on-surface-variant)]">Cargando...</p>
        ) : facturas.length === 0 ? (
          <p className="py-8 text-center text-sm text-[var(--color-on-surface-variant)]">Ninguna factura coincide con el filtro.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-[var(--color-on-surface-variant)]">
                  <th className="pb-2 pr-3">Fecha</th>
                  <th className="pb-2 pr-3">Nº</th>
                  <th className="pb-2 pr-3">Emisor</th>
                  <th className="pb-2 pr-3">Detalle</th>
                  <th className="pb-2 pr-3 text-right">Total</th>
                  <th className="pb-2">Estado</th>
                </tr>
              </thead>
              <tbody>
                {facturas.map((f) => (
                  <tr key={f.id} onClick={() => setAbierta(f)} className={`cursor-pointer border-t border-[var(--color-border-soft)] hover:bg-[var(--color-surface-container)] ${f.estado === "ANULADA" ? "opacity-60" : ""}`}>
                    <td className="py-2.5 pr-3 whitespace-nowrap">{fechaHora(f.fechaEmision)}</td>
                    <td className="py-2.5 pr-3 font-bold tabular-nums">{f.numeroFactura}</td>
                    <td className="max-w-[260px] py-2.5 pr-3">
                      <p className="truncate font-semibold">{f.razonSocialEmisor}</p>
                      <p className="text-xs text-[var(--color-on-surface-variant)]">NIT {f.nitEmisor}</p>
                    </td>
                    <td className="max-w-[320px] truncate py-2.5 pr-3 text-xs text-[var(--color-on-surface-variant)]">{f.detalle.map((l) => l.descripcion.replace(/\s+/g, " ")).join(" · ")}</td>
                    <td className={`py-2.5 pr-3 text-right tabular-nums ${f.estado === "ANULADA" ? "line-through" : ""}`}>{formatBs(f.montoTotal)}</td>
                    <td className="py-2.5"><Insignia estado={f.estado} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {meta ? (
              <p className="mt-3 border-t border-[var(--color-border-soft)] pt-3 text-xs text-[var(--color-on-surface-variant)]">
                {meta.total} facturas · {meta.vigentes} vigentes por {formatBs(meta.montoVigente)} · {meta.anuladas} anuladas (no suman)
              </p>
            ) : null}
          </div>
        )}
      </article>

      <FacturaModal factura={abierta} onClose={() => setAbierta(null)} />
    </section>
  );
}
