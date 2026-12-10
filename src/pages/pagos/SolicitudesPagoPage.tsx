import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Download, FileEdit, Plus, Search, Trash2, Wallet } from "lucide-react";
import { usePermisos } from "@/features/auth/hooks/usePermisos";
import { EMPRESAS, empresaDe } from "@/features/solicitudesPago/lib/empresas";
import { useBorradoresQuery, useEliminarBorradorMutation, useResumenSolicitudesQuery, useSolicitudesQuery } from "@/features/solicitudesPago/hooks/useSolicitudesPago";
import { exportarSolicitudesExcel, exportarSolicitudesPdf } from "@/features/solicitudesPago/lib/exportFormulario";
import { VistaPreviaPdfModal, fuenteFormularios, type FuenteVistaPrevia } from "@/features/solicitudesPago/ui/VistaPreviaFormularioModal";
import { crearPdfPlanilla, exportarPlanillaExcel, exportarPlanillaPdf } from "@/features/solicitudesPago/lib/exportPlanilla";
import { fechaCorta, firmaDe, formatBs, TIPOS_FIRMA } from "@/features/solicitudesPago/lib/etiquetas";
import type { BorradorSolicitud } from "@/features/solicitudesPago/api/solicitudesPagoApi";
import type { EstadoSolicitud, SolicitudPago } from "@/features/solicitudesPago/model/solicitudesPago.schema";
import { InsigniaDocumento, InsigniaEntrega, InsigniaPago } from "@/features/solicitudesPago/ui/Insignias";
import { SolicitudDetalleModal } from "@/features/solicitudesPago/ui/SolicitudDetalleModal";
import { SolicitudFormModal } from "@/features/solicitudesPago/ui/SolicitudFormModal";
import { ApiError, mensajeDeError } from "@/shared/api/core/apiError";
import { SubrouteBackButton } from "@/shared/ui/SubrouteBackButton";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const rangoMes = (anio: number, mes: number) => ({ desde: iso(new Date(anio, mes - 1, 1)), hasta: iso(new Date(anio, mes, 0)) });

const inputClassName =
  "rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-highest)] px-3 py-2 text-sm text-[var(--color-on-surface)] outline-none focus:border-[var(--color-primary)]";
const botonSecundario =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--color-outline-variant)] px-3 py-2 text-xs font-semibold text-[var(--color-on-surface-variant)] transition hover:border-[var(--color-primary)] hover:text-[var(--color-on-surface)] disabled:opacity-50";

type Atajo = "TODAS" | EstadoSolicitud | "SIN_FACTURA" | "POR_ENTREGAR";

export function SolicitudesPagoPage() {
  const { can } = usePermisos();
  const ahora = new Date();
  // Desde un pedido de compra se llega con ?anio=&mes=&abrir=<id>
  const [params, setParams] = useSearchParams();
  // Por defecto se ve todo el año en curso; con ?anio=&mes= (desde un pedido) se ve ese mes
  const inicial = params.get("anio") && params.get("mes")
    ? rangoMes(Number(params.get("anio")), Number(params.get("mes")))
    : { desde: `${ahora.getFullYear()}-01-01`, hasta: `${ahora.getFullYear()}-12-31` };
  const [empresa, setEmpresa] = useState(() => empresaDe(params.get("empresa")));
  const [desde, setDesde] = useState(inicial.desde);
  const [hasta, setHasta] = useState(inicial.hasta);
  const rangoValido = Boolean(desde) && Boolean(hasta) && desde <= hasta;
  // Mes que se usa para numerar una solicitud nueva: el actual si cae en el rango, si no el último del rango
  const hoyIso = iso(ahora);
  const refMes = (rangoValido && hoyIso >= desde && hoyIso <= hasta ? hoyIso : hasta || hoyIso).slice(0, 7);
  const anio = Number(refMes.slice(0, 4));
  const mes = Number(refMes.slice(5, 7));
  const [atajo, setAtajo] = useState<Atajo>("TODAS");
  const [busqueda, setBusqueda] = useState("");
  const [detalleId, setDetalleId] = useState<string | null>(params.get("abrir"));
  useEffect(() => {
    if (!params.has("abrir")) return;
    const limpio = new URLSearchParams(params);
    limpio.delete("abrir");
    setParams(limpio, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [vista, setVista] = useState<FuenteVistaPrevia | null>(null);
  const [formulario, setFormulario] = useState<{ abierto: boolean; solicitud: SolicitudPago | null; borrador: BorradorSolicitud | null }>({ abierto: false, solicitud: null, borrador: null });
  const puedeCrear = can("pagos.solicitudes", "crear");
  const borradores = useBorradoresQuery(empresa, puedeCrear);
  const eliminarBorrador = useEliminarBorradorMutation();
  const [borradorPorBorrar, setBorradorPorBorrar] = useState<string | null>(null);

  // El listado del mes se trae completo; los atajos y la búsqueda filtran en pantalla
  const lista = useSolicitudesQuery({ empresa, desde, hasta, sinPaginar: true }, rangoValido);
  const resumen = useResumenSolicitudesQuery({ empresa, desde, hasta });
  const todas = lista.data?.data ?? [];

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return todas.filter((s) => {
      if (atajo === "SIN_FACTURA" && !(s.estado === "PAGADA" && !s.tipoDocumento)) return false;
      if (atajo === "POR_ENTREGAR" && !(s.estado === "PAGADA" && s.estadoEntrega !== "COMPLETADO")) return false;
      if (atajo !== "TODAS" && atajo !== "SIN_FACTURA" && atajo !== "POR_ENTREGAR" && s.estado !== atajo) return false;
      if (!texto) return true;
      return (
        s.beneficiarioNombre.toLowerCase().includes(texto) ||
        String(s.numero) === texto ||
        (s.numeroFactura ?? "").toLowerCase().includes(texto) ||
        s.items.some((item) => item.descripcion.toLowerCase().includes(texto))
      );
    });
  }, [todas, atajo, busqueda]);

  const r = resumen.data?.data;
  const tarjetas: Array<{ clave: Atajo; titulo: string; valor: number; detalle?: string; alerta?: boolean }> = [
    { clave: "TODAS", titulo: "Todas", valor: r?.total ?? 0 },
    { clave: "BORRADOR", titulo: "Por pedir", valor: r?.estados.BORRADOR ?? 0, detalle: formatBs(r?.montos.BORRADOR ?? 0) },
    { clave: "SOLICITADA", titulo: "Pedidas · falta pago", valor: r?.estados.SOLICITADA ?? 0, detalle: formatBs(r?.montos.SOLICITADA ?? 0) },
    { clave: "PAGADA", titulo: "Pagadas", valor: r?.estados.PAGADA ?? 0, detalle: formatBs(r?.montos.PAGADA ?? 0) },
    { clave: "SIN_FACTURA", titulo: "Pagadas sin factura", valor: r?.pagadasSinDocumento ?? 0, alerta: (r?.pagadasSinDocumento ?? 0) > 0 },
    { clave: "POR_ENTREGAR", titulo: "Pagadas por entregar", valor: r?.pagadasPorEntregar ?? 0, alerta: (r?.pagadasPorEntregar ?? 0) > 0 }
  ];

  const atajosRango = [
    { texto: "Este mes", ...rangoMes(ahora.getFullYear(), ahora.getMonth() + 1) },
    { texto: "Mes anterior", ...rangoMes(ahora.getFullYear(), ahora.getMonth()) },
    { texto: "Últimos 3 meses", desde: iso(new Date(ahora.getFullYear(), ahora.getMonth() - 2, 1)), hasta: iso(new Date(ahora.getFullYear(), ahora.getMonth() + 1, 0)) },
    { texto: "Este año", desde: `${ahora.getFullYear()}-01-01`, hasta: `${ahora.getFullYear()}-12-31` }
  ];
  // Planilla en orden cronológico (la lista se muestra con lo más reciente arriba)
  const paraPlanilla = () => [...todas].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.numero - b.numero);

  return (
    <section className="space-y-6 text-[var(--color-on-surface)]">
      <header className="rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-6">
        <div className="mb-4">
          <SubrouteBackButton />
        </div>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-[var(--color-primary)]/14 p-2.5 text-[var(--color-primary)]">
              <Wallet size={18} />
            </div>
            <div>
              <h1 className="font-headline text-3xl font-extrabold">Solicitudes de pago</h1>
              <p className="mt-2 text-sm text-[var(--color-on-surface-variant)]">
                Pagos de montos altos: lo que se pide, lo que ya se pagó, las firmas y las facturas que faltan.
              </p>
            </div>
          </div>
          {can("pagos.solicitudes", "crear") ? (
            <button
              type="button"
              onClick={() => setFormulario({ abierto: true, solicitud: null, borrador: null })}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-[var(--color-on-primary)] hover:opacity-90"
            >
              <Plus size={15} /> Nueva solicitud
            </button>
          ) : null}
        </div>
      </header>

      <div className="inline-flex overflow-hidden rounded-lg border border-[var(--color-outline-variant)]" role="group" aria-label="Empresa">
        {EMPRESAS.map((e) => (
          <button
            key={e}
            type="button"
            aria-pressed={empresa === e}
            onClick={() => { setEmpresa(e); setAtajo("TODAS"); setDetalleId(null); }}
            className={`px-5 py-2 text-sm font-bold transition ${
              empresa === e
                ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                : "text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container)]"
            }`}
          >
            {e}
          </button>
        ))}
      </div>

      {puedeCrear && (borradores.data?.length ?? 0) > 0 ? (
        <div className="space-y-2 rounded-xl border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/5 p-4">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <FileEdit size={16} className="text-[var(--color-primary)]" /> Borradores ({borradores.data!.length})
          </h2>
          <p className="text-xs text-[var(--color-on-surface-variant)]">Solicitudes que empezaste y no has creado. No gastan número ni reservan nada hasta que las crees.</p>
          <ul className="divide-y divide-[var(--color-border-soft)]">
            {borradores.data!.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold">{b.titulo || "Sin proveedor todavía"}</p>
                  <p className="text-xs text-[var(--color-on-surface-variant)]">
                    {b.creadoPor?.nombre ? `${b.creadoPor.nombre} · ` : ""}editado {new Date(b.actualizadoEn).toLocaleString("es-BO", { dateStyle: "short", timeStyle: "short" })}
                  </p>
                </div>
                <div className="flex gap-2">
                  {borradorPorBorrar === b.id ? (
                    <>
                      <button type="button" className={botonSecundario} onClick={() => setBorradorPorBorrar(null)}>No</button>
                      <button
                        type="button"
                        className="rounded-lg bg-[var(--color-error)] px-3 py-2 text-xs font-semibold text-white"
                        disabled={eliminarBorrador.isPending}
                        onClick={() => eliminarBorrador.mutate(b.id, { onSettled: () => setBorradorPorBorrar(null) })}
                      >
                        Sí, eliminar
                      </button>
                    </>
                  ) : (
                    <>
                      <button type="button" className={botonSecundario} onClick={() => setBorradorPorBorrar(b.id)} aria-label="Eliminar borrador">
                        <Trash2 size={14} />
                      </button>
                      <button
                        type="button"
                        className="rounded-lg bg-[var(--color-primary)] px-3 py-2 text-xs font-semibold text-[var(--color-on-primary)]"
                        onClick={() => setFormulario({ abierto: true, solicitud: null, borrador: b })}
                      >
                        Continuar
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-xs text-[var(--color-on-surface-variant)]">
          Desde
          <input type="date" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} className={inputClassName} aria-label="Desde" />
        </label>
        <label className="flex items-center gap-2 text-xs text-[var(--color-on-surface-variant)]">
          Hasta
          <input type="date" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} className={inputClassName} aria-label="Hasta" />
        </label>
        <div className="relative min-w-[200px] flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-on-surface-variant)]" />
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar beneficiario, Nº, factura o detalle" className={`${inputClassName} w-full pl-9`} />
        </div>
        <button type="button" disabled={!todas.length} className={botonSecundario} onClick={() => {
          const filas = paraPlanilla();
          setVista({
            titulo: "Vista previa de la planilla",
            subtitulo: `${filas.length} solicitudes del ${desde} al ${hasta}.`,
            generar: () => crearPdfPlanilla(filas, { desde, hasta }),
            descargarPdf: () => exportarPlanillaPdf(filas, { desde, hasta }),
            descargarExcel: () => exportarPlanillaExcel(filas, { desde, hasta })
          });
        }}>
          <Download size={14} /> Planilla PDF
        </button>
        <button type="button" disabled={!todas.length} className={botonSecundario} onClick={() => exportarPlanillaExcel(paraPlanilla(), { desde, hasta })}>
          <Download size={14} /> Planilla Excel
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {atajosRango.map((a) => (
          <button
            key={a.texto}
            type="button"
            onClick={() => { setDesde(a.desde); setHasta(a.hasta); }}
            className={`rounded-full border px-3 py-1 font-semibold transition ${
              desde === a.desde && hasta === a.hasta
                ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-on-surface)]"
                : "border-[var(--color-outline-variant)] text-[var(--color-on-surface-variant)] hover:border-[var(--color-primary)]"
            }`}
          >
            {a.texto}
          </button>
        ))}
        {!rangoValido ? <span className="text-red-500">Elige un rango válido: la fecha “Desde” no puede ser posterior a “Hasta”.</span> : null}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {tarjetas.map((tarjeta) => (
          <button
            key={tarjeta.clave}
            type="button"
            onClick={() => setAtajo(tarjeta.clave)}
            className={`rounded-xl border p-3 text-left transition ${
              atajo === tarjeta.clave
                ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10"
                : "border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] hover:border-[var(--color-primary)]"
            }`}
          >
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-on-surface-variant)]">{tarjeta.titulo}</p>
            <p className={`mt-1 text-2xl font-extrabold tabular-nums ${tarjeta.alerta ? "text-red-500" : ""}`}>{resumen.isError ? "—" : tarjeta.valor}</p>
            {tarjeta.detalle ? <p className="text-xs text-[var(--color-on-surface-variant)]">{tarjeta.detalle}</p> : null}
          </button>
        ))}
      </div>

      <article className="rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-5">
        {lista.isLoading ? (
          <p className="py-8 text-center text-sm text-[var(--color-on-surface-variant)]">Cargando...</p>
        ) : lista.isError ? (
          <div className="space-y-3 py-8 text-center">
            <p className="text-sm font-semibold text-red-500">No se pudieron cargar las solicitudes.</p>
            <p className="text-xs text-[var(--color-on-surface-variant)]">
              {mensajeDeError(lista.error, "No hay conexión con el servidor.")}
              {lista.error instanceof ApiError && lista.error.statusCode ? ` (código ${lista.error.statusCode})` : ""}
            </p>
            <button type="button" className={botonSecundario} onClick={() => { void lista.refetch(); void resumen.refetch(); }}>
              Reintentar
            </button>
          </div>
        ) : visibles.length === 0 ? (
          <p className="py-8 text-center text-sm text-[var(--color-on-surface-variant)]">
            {todas.length === 0 ? "No hay solicitudes en este rango de fechas." : "Ninguna solicitud coincide con el filtro."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-[var(--color-on-surface-variant)]">
                  <th className="pb-2 pr-3">Nº</th>
                  <th className="pb-2 pr-3">Fecha</th>
                  <th className="pb-2 pr-3">Beneficiario y detalle</th>
                  <th className="pb-2 pr-3 text-right">Total</th>
                  <th className="pb-2 pr-3">Firmas</th>
                  <th className="pb-2 pr-3">Pago</th>
                  <th className="pb-2 pr-3">Factura</th>
                  <th className="pb-2 pr-3">Entrega</th>
                  <th className="pb-2" />
                </tr>
              </thead>
              <tbody>
                {visibles.map((s) => {
                  const firmadas = TIPOS_FIRMA.filter((tipo) => firmaDe(s, tipo)?.firmadoAt).length;
                  return (
                    <tr
                      key={s.id}
                      onClick={() => setDetalleId(s.id)}
                      className={`cursor-pointer border-t border-[var(--color-border-soft)] hover:bg-[var(--color-surface-container)] ${s.estado === "ANULADA" ? "opacity-60" : ""}`}
                    >
                      <td className="py-2.5 pr-3 font-bold tabular-nums">{s.numero}</td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">{fechaCorta(s.fecha)}</td>
                      <td className="max-w-[320px] py-2.5 pr-3">
                        <p className="truncate font-semibold">{s.beneficiarioNombre}</p>
                        <p className="truncate text-xs text-[var(--color-on-surface-variant)]">{s.items.map((item) => item.descripcion).join(" · ")}</p>
                      </td>
                      <td className={`py-2.5 pr-3 text-right tabular-nums ${s.estado === "ANULADA" ? "line-through" : ""}`}>{formatBs(s.total)}</td>
                      <td className="py-2.5 pr-3 whitespace-nowrap text-xs" title={TIPOS_FIRMA.map((t) => `${t}: ${firmaDe(s, t)?.firmadoAt ? "firmada" : "falta"}`).join("\n")}>
                        {s.estado === "ANULADA" ? "—" : `${firmadas} de 4`}
                      </td>
                      <td className="py-2.5 pr-3"><InsigniaPago estado={s.estado} /></td>
                      <td className="py-2.5 pr-3"><InsigniaDocumento solicitud={s} /></td>
                      <td className="py-2.5 pr-3"><InsigniaEntrega solicitud={s} /></td>
                      <td className="py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <button type="button" className={botonSecundario} onClick={() => setVista(fuenteFormularios([s], `Solicitud Nº ${s.numero} · ${s.beneficiarioNombre}`))} title="Ver e imprimir el formulario">
                          <Download size={13} /> PDF
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {todas.length > 0 ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border-soft)] pt-3 text-xs text-[var(--color-on-surface-variant)]">
            <span>
              {visibles.length} de {todas.length} solicitudes · las anuladas no suman al total
            </span>
            <button type="button" className={botonSecundario} onClick={() => { const vigentes = visibles.filter((s) => s.estado !== "ANULADA"); setVista(fuenteFormularios(vigentes, `${vigentes.length} formularios, uno por página.`)); }} disabled={!visibles.some((s) => s.estado !== "ANULADA")}>
              <Download size={13} /> Formularios mostrados (PDF)
            </button>
            <button type="button" className={botonSecundario} onClick={() => exportarSolicitudesExcel(visibles.filter((s) => s.estado !== "ANULADA"))} disabled={!visibles.some((s) => s.estado !== "ANULADA")}>
              <Download size={13} /> Formularios mostrados (Excel)
            </button>
          </div>
        ) : null}
      </article>

      <VistaPreviaPdfModal fuente={vista} onClose={() => setVista(null)} />
      <SolicitudDetalleModal
        id={detalleId}
        onClose={() => setDetalleId(null)}
        onEditar={(solicitud) => {
          setDetalleId(null);
          setFormulario({ abierto: true, solicitud, borrador: null });
        }}
      />
      <SolicitudFormModal
        isOpen={formulario.abierto}
        empresa={empresa}
        solicitud={formulario.solicitud}
        borrador={formulario.borrador}
        anio={anio}
        mes={mes}
        onClose={() => setFormulario({ abierto: false, solicitud: null, borrador: null })}
      />
    </section>
  );
}
