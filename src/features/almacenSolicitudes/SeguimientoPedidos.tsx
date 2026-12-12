import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search, X } from "lucide-react";
import {
  ETAPAS_SEGUIMIENTO,
  useSeguimientoPedidosQuery,
  type EtapaSeguimiento,
  type FiltrosSeguimiento
} from "@/features/almacenSolicitudes/almacenSolicitudes";
import { ASPECTO_ETAPA, Chip, InsigniaEmpresa, cantidadTexto, dia, fechaHora } from "@/features/pedidosLocales/ui";
import { usePermisos } from "@/features/auth/hooks/usePermisos";

// Borde de color a la izquierda de cada fila: se ve de lejos en qué va cada cosa
const BORDE: Record<EtapaSeguimiento, string> = {
  APROBADA: "border-l-[var(--color-success)]",
  EN_COMPRA: "border-l-[var(--color-primary)]",
  EN_CAMINO: "border-l-[var(--color-tertiary)]",
  EN_ALMACEN: "border-l-[var(--color-warning)]",
  RECOGIDO: "border-l-[var(--color-border-soft)]"
};

const hoyBolivia = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/La_Paz" }).format(new Date());
const restarDias = (iso: string, n: number) => new Date(new Date(`${iso}T12:00:00Z`).getTime() - n * 86_400_000).toISOString().slice(0, 10);

const entrada =
  "rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-lowest)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]";

// Todos los pedidos aprobados (estén pagados o no): qué falta comprar, qué viene en camino, qué ya llegó
export function SeguimientoPedidos() {
  const { can } = usePermisos();
  const [filtros, setFiltros] = useState<FiltrosSeguimiento>({ q: "", etapa: "", empresa: "", desde: "", hasta: "", page: 1 });
  const [texto, setTexto] = useState("");

  // Busca al dejar de escribir, no en cada letra
  useEffect(() => {
    const t = setTimeout(() => setFiltros((f) => (f.q === texto ? f : { ...f, q: texto, page: 1 })), 350);
    return () => clearTimeout(t);
  }, [texto]);

  const cambiar = (parcial: Partial<FiltrosSeguimiento>) => setFiltros((f) => ({ ...f, ...parcial, page: 1 }));
  const consulta = useSeguimientoPedidosQuery(filtros);
  const filas = consulta.data?.data ?? [];
  const conteos = consulta.data?.conteos;
  const meta = consulta.data?.meta;
  const hayFiltros = Boolean(filtros.q || filtros.etapa || filtros.empresa || filtros.desde || filtros.hasta);
  const puedeRecibir = can("inventario.recepcion", "ver");

  const atajo = (dias: number | "mes") => {
    const hoy = hoyBolivia();
    cambiar({ desde: dias === "mes" ? `${hoy.slice(0, 8)}01` : restarDias(hoy, dias), hasta: hoy });
  };

  return (
    <section className="flex flex-col gap-4">
      {/* Cuántos hay en cada paso: tocar uno filtra la tabla */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => cambiar({ etapa: "" })}
          className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
            filtros.etapa === "" ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]" : "border-[var(--color-border-soft)]"
          }`}
        >
          Todos {conteos ? <span className="ml-1 opacity-80">{conteos.TODAS}</span> : null}
        </button>
        {ETAPAS_SEGUIMIENTO.map((e) => {
          const a = ASPECTO_ETAPA[e];
          const activo = filtros.etapa === e;
          return (
            <button
              key={e}
              type="button"
              title={a.ayuda}
              onClick={() => cambiar({ etapa: activo ? "" : e })}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${a.fondo} ${a.color} ${
                activo ? "border-current ring-2 ring-current/30" : "border-transparent"
              }`}
            >
              <a.icono size={15} />
              {e === "APROBADA" ? "Falta comprar" : a.etiqueta}
              <span className="rounded-full bg-[var(--color-surface-container-lowest)] px-1.5 text-xs">{conteos ? conteos[e] : "–"}</span>
            </button>
          );
        })}
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-3">
        <label className="flex min-w-[14rem] flex-1 flex-col gap-1 text-xs font-semibold text-[var(--color-on-surface-variant)]">
          Buscar
          <span className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-on-surface-variant)]" />
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Pedido, persona, área, producto, proveedor, factura…"
              className={`${entrada} w-full pl-9`}
            />
          </span>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--color-on-surface-variant)]">
          Desde
          <input type="date" value={filtros.desde} max={filtros.hasta || undefined} onChange={(e) => cambiar({ desde: e.target.value })} className={entrada} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--color-on-surface-variant)]">
          Hasta
          <input type="date" value={filtros.hasta} min={filtros.desde || undefined} onChange={(e) => cambiar({ hasta: e.target.value })} className={entrada} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--color-on-surface-variant)]">
          Empresa
          <select value={filtros.empresa} onChange={(e) => cambiar({ empresa: e.target.value as FiltrosSeguimiento["empresa"] })} className={entrada}>
            <option value="">Todas</option>
            <option value="MARTE">Marte</option>
            <option value="EMUSA">EMUSA</option>
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {([["Hoy", 0], ["7 días", 7], ["30 días", 30], ["Este mes", "mes"]] as const).map(([t, d]) => (
            <button key={t} type="button" onClick={() => atajo(d)} className="rounded-full border border-[var(--color-border-soft)] px-2.5 py-1.5 font-semibold hover:bg-[var(--color-surface-container-high)]">
              {t}
            </button>
          ))}
          {hayFiltros ? (
            <button
              type="button"
              onClick={() => {
                setTexto("");
                setFiltros({ q: "", etapa: "", empresa: "", desde: "", hasta: "", page: 1 });
              }}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 font-semibold text-[var(--color-error)] hover:bg-[var(--color-surface-container-high)]"
            >
              <X size={13} /> Quitar filtros
            </button>
          ) : null}
        </div>
      </div>

      {/* Tabla */}
      <div className="overflow-x-auto rounded-xl border border-[var(--color-border-soft)]">
        <table className="w-full min-w-[60rem] text-left text-sm">
          <thead className="bg-[var(--color-surface-container-high)] text-xs uppercase tracking-wide text-[var(--color-on-surface-variant)]">
            <tr>
              <th className="px-3 py-2.5">Pedido</th>
              <th className="px-3 py-2.5">Qué se pidió</th>
              <th className="px-3 py-2.5">Quién</th>
              <th className="px-3 py-2.5">Proveedor</th>
              <th className="px-3 py-2.5">En qué va</th>
              <th className="px-3 py-2.5">Solicitud de pago</th>
              <th className="px-3 py-2.5">Llegada</th>
            </tr>
          </thead>
          <tbody>
            {consulta.isLoading ? (
              <tr>
                <td colSpan={7} className="px-3 py-10 text-center text-[var(--color-on-surface-variant)]">Cargando…</td>
              </tr>
            ) : filas.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-10 text-center text-[var(--color-on-surface-variant)]">
                  {hayFiltros ? "No hay pedidos con esos filtros." : "Todavía no hay pedidos aprobados."}
                </td>
              </tr>
            ) : (
              filas.map((f) => (
                <tr key={f.lineaId} className={`border-t border-l-4 border-t-[var(--color-border-soft)] align-top ${BORDE[f.etapa]}`}>
                  <td className="px-3 py-2.5">
                    <Link to={`/pedidos-locales/${f.pedidoId}`} className="whitespace-nowrap font-bold text-[var(--color-primary)] hover:underline">
                      {f.pedidoCodigo || `N° ${String(f.pedidoNumero).padStart(4, "0")}`}
                    </Link>
                    <div className="flex items-center gap-1.5 text-xs text-[var(--color-on-surface-variant)]">
                      {dia(f.fecha)} <InsigniaEmpresa empresa={f.empresa} />
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold">{f.descripcion}</div>
                    <div className="flex items-center gap-1.5 text-xs text-[var(--color-on-surface-variant)]">
                      {cantidadTexto(f.cantidad)} {f.unidad ?? ""}
                      {f.esServicio ? <span className="rounded-md bg-[var(--color-surface-container-high)] px-1.5 py-0.5 font-bold">SERVICIO</span> : null}
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div>{f.solicitante}</div>
                    <div className="text-xs text-[var(--color-on-surface-variant)]">{f.area}</div>
                  </td>
                  <td className="px-3 py-2.5">{f.proveedor ?? (f.proveedorSugerido ? <span className="text-[var(--color-tertiary)]">{f.proveedorSugerido} <span className="text-xs">(sugerido)</span></span> : <span className="text-[var(--color-on-surface-variant)]">Sin definir</span>)}</td>
                  <td className="px-3 py-2.5">
                    <Chip aspecto={f.etapa === "APROBADA" ? { ...ASPECTO_ETAPA.APROBADA, etiqueta: "Falta comprar" } : ASPECTO_ETAPA[f.etapa]} />
                    {f.etapa === "EN_COMPRA" || f.etapa === "EN_CAMINO" ? (
                      <div className="mt-1 text-xs text-[var(--color-on-surface-variant)]">
                        {f.etapa === "EN_COMPRA" ? "Sin pagar todavía" : f.esServicio ? "Pagado parcial" : `Llegó ${cantidadTexto(f.recibido)} de ${cantidadTexto(f.cantidad)}`}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-3 py-2.5">
                    {f.solicitudes.length === 0 ? (
                      <span className="text-[var(--color-on-surface-variant)]">—</span>
                    ) : (
                      <div className="flex flex-col gap-0.5">
                        {f.solicitudes.map((s) =>
                          puedeRecibir && !f.esServicio && (f.etapa === "EN_CAMINO" || f.etapa === "EN_ALMACEN") ? (
                            <Link key={s.id} to="/inventario/recepcion?vista=solicitudes" className="font-semibold text-[var(--color-primary)] hover:underline">
                              Solicitud {s.numero}
                            </Link>
                          ) : (
                            <span key={s.id} className="font-semibold">Solicitud {s.numero}</span>
                          )
                        )}
                        {f.documentos.length ? <span className="text-xs text-[var(--color-on-surface-variant)]">{f.documentos.join(", ")}</span> : null}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-[var(--color-on-surface-variant)]">
                    {f.esServicio ? (
                      "No pasa por almacén"
                    ) : f.ultimaLlegada ? (
                      <>
                        <div>{fechaHora(f.ultimaLlegada)}</div>
                        {f.recogido > 0 ? <div>Recogido {cantidadTexto(f.recogido)}</div> : null}
                      </>
                    ) : (
                      "Aún no llega"
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {meta && meta.totalPages > 1 ? (
        <div className="flex items-center justify-between text-sm">
          <span className="text-[var(--color-on-surface-variant)]">
            {meta.total} resultados · página {meta.page} de {meta.totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={meta.page <= 1}
              onClick={() => setFiltros((f) => ({ ...f, page: f.page - 1 }))}
              className="rounded-lg border border-[var(--color-border-soft)] px-3 py-1.5 font-semibold disabled:opacity-40"
            >
              Anterior
            </button>
            <button
              type="button"
              disabled={meta.page >= meta.totalPages}
              onClick={() => setFiltros((f) => ({ ...f, page: f.page + 1 }))}
              className="rounded-lg border border-[var(--color-border-soft)] px-3 py-1.5 font-semibold disabled:opacity-40"
            >
              Siguiente
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
