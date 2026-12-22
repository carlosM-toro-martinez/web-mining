import { useMemo, useState } from "react";
import { FileSpreadsheet, Search, Wrench } from "lucide-react";
import { SubrouteBackButton } from "@/shared/ui/SubrouteBackButton";
import {
  useHerramientasTrabajadorQuery,
  useSolicitantesHerramientasQuery,
  type HerramientasTrabajadorParams
} from "@/features/reportes/api/herramientasTrabajadorApi";
import { exportHerramientasTrabajadorExcel } from "@/features/reportes/lib/herramientasExport";

const inputClassName =
  "w-full rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-highest)] px-3 py-2.5 text-sm text-[var(--color-on-surface)] outline-none transition focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)]";
const labelClassName =
  "mb-1 block text-xs font-bold uppercase tracking-wider text-[var(--color-on-surface-variant)]";

const fmtFecha = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};
const fmtNum = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function HerramientasTrabajadorPage() {
  const hoy = new Date().toISOString().slice(0, 10);
  const solicitantesQuery = useSolicitantesHerramientasQuery();
  const solicitantes = solicitantesQuery.data ?? [];

  const [busqueda, setBusqueda] = useState("");
  const [seleccion, setSeleccion] = useState<Set<string>>(() => new Set());
  const [desde, setDesde] = useState(`${hoy.slice(0, 4)}-01-01`);
  const [hasta, setHasta] = useState(hoy);
  const [aplicado, setAplicado] = useState<HerramientasTrabajadorParams | null>(null);
  const [escogidos, setEscogidos] = useState(0);

  const visibles = useMemo(() => {
    const q = sinTildes(busqueda.trim());
    return q ? solicitantes.filter((s) => sinTildes(s.nombre).includes(q)) : solicitantes;
  }, [solicitantes, busqueda]);

  const reporteQuery = useHerramientasTrabajadorQuery(aplicado);
  const trabajadores = reporteQuery.data?.trabajadores ?? [];

  const lista = useMemo(() => solicitantes.filter((s) => s.enLista), [solicitantes]);
  const marcarLista = () => setSeleccion(new Set(lista.map((s) => s.clave)));

  const alternar = (id: string) =>
    setSeleccion((prev) => {
      const nuevo = new Set(prev);
      if (nuevo.has(id)) nuevo.delete(id);
      else nuevo.add(id);
      return nuevo;
    });

  const marcarVisibles = () =>
    setSeleccion((prev) => new Set([...prev, ...visibles.map((s) => s.clave)]));

  const fechasInvalidas = Boolean(desde && hasta && desde > hasta);
  const puedeVer = seleccion.size > 0 && !fechasInvalidas;

  return (
    <section className="space-y-6 text-[var(--color-on-surface)]">
      <header className="rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-6">
        <div className="mb-4">
          <SubrouteBackButton to="/inventario/reportes" />
        </div>
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-[var(--color-primary)]/14 p-2.5 text-[var(--color-primary)]">
            <Wrench size={18} />
          </div>
          <div>
            <h1 className="font-headline text-3xl font-extrabold">Herramientas por trabajador</h1>
            <p className="mt-2 text-sm text-[var(--color-on-surface-variant)]">
              Escoge los trabajadores y mira qué herramientas recibieron y en qué fecha. Solo cuenta lo
              entregado en vales (los anulados no entran).
            </p>
          </div>
        </div>
      </header>

      <article className="grid grid-cols-1 gap-4 rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <p className={labelClassName}>1. Escoge los trabajadores o solicitantes</p>
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-3 text-[var(--color-on-surface-variant)]" />
            <input
              className={`${inputClassName} pl-9`}
              placeholder="Buscar por nombre..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <button type="button" onClick={marcarVisibles} className="rounded-lg border border-[var(--color-border-soft)] px-3 py-1.5 font-semibold hover:border-[var(--color-primary)]">
              Marcar los que se ven ({visibles.length})
            </button>
            <button type="button" onClick={marcarLista} className="rounded-lg border border-[var(--color-primary)] bg-[var(--color-primary)]/10 px-3 py-1.5 font-bold text-[var(--color-primary)]">
              Marcar la lista de almacén ({lista.length})
            </button>
            <button type="button" onClick={() => setSeleccion(new Set())} className="rounded-lg border border-[var(--color-border-soft)] px-3 py-1.5 font-semibold hover:border-[var(--color-primary)]">
              Quitar todos
            </button>
            <span className="text-[var(--color-on-surface-variant)]">
              {seleccion.size} escogido{seleccion.size === 1 ? "" : "s"} de {solicitantes.length}
            </span>
          </div>
          <div className="mt-2 max-h-72 overflow-y-auto rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)]">
            {solicitantesQuery.isLoading && <p className="p-3 text-sm">Cargando trabajadores...</p>}
            {solicitantesQuery.isError && <p className="p-3 text-sm text-red-500">No se pudo cargar la lista.</p>}
            {!solicitantesQuery.isLoading && visibles.length === 0 && (
              <p className="p-3 text-sm text-[var(--color-on-surface-variant)]">No hay nadie con ese nombre.</p>
            )}
            {visibles.map((s) => (
              <label key={s.clave} className="flex cursor-pointer items-center gap-3 border-b border-[var(--color-border-soft)] px-3 py-2 text-sm last:border-b-0 hover:bg-[var(--color-surface-container-highest)]">
                <input type="checkbox" checked={seleccion.has(s.clave)} onChange={() => alternar(s.clave)} />
                <span className="flex-1 font-semibold">
                  {s.nombre}
                  {s.contratista && <span className="ml-2 rounded bg-[var(--color-primary)]/14 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--color-primary)]">Contratista</span>}
                  {s.enLista && <span className="ml-2 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-600">Lista de almacén</span>}
                  {s.cuentas > 1 && <span className="ml-2 text-[10px] font-normal text-[var(--color-on-surface-variant)]">({s.cuentas} cuentas sumadas)</span>}
                </span>
                <span className="text-xs text-[var(--color-on-surface-variant)]">
                  {s.vales} vale{s.vales === 1 ? "" : "s"} · último {fmtFecha(s.ultimaEntrega)}
                </span>
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <p className={labelClassName}>2. Desde y hasta qué fecha</p>
          <div>
            <label className={labelClassName}>Desde</label>
            <input type="date" className={inputClassName} value={desde} onChange={(e) => setDesde(e.target.value)} />
          </div>
          <div>
            <label className={labelClassName}>Hasta</label>
            <input type="date" className={inputClassName} value={hasta} onChange={(e) => setHasta(e.target.value)} />
          </div>
          {fechasInvalidas && <p className="text-xs text-red-500">La fecha "desde" no puede ser mayor que "hasta".</p>}
          <button
            type="button"
            disabled={!puedeVer}
            onClick={() => { setEscogidos(seleccion.size); setAplicado({ solicitanteIds: solicitantes.filter((x) => seleccion.has(x.clave)).flatMap((x) => x.ids), fechaInicio: desde, fechaFin: hasta }); }}
            className="w-full rounded-lg bg-[var(--color-primary)] px-4 py-3 text-sm font-bold text-[var(--color-on-primary)] disabled:opacity-40"
          >
            Ver herramientas
          </button>
          {seleccion.size === 0 && <p className="text-xs text-[var(--color-on-surface-variant)]">Marca al menos un trabajador.</p>}
        </div>
      </article>

      {aplicado && (
        <article className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[var(--color-on-surface-variant)]">
              Del {fmtFecha(aplicado.fechaInicio)} al {fmtFecha(aplicado.fechaFin)} ·{" "}
              {reporteQuery.isLoading ? "cargando..." : `${trabajadores.length} de ${escogidos} trabajadores con herramientas`}
            </p>
            <button
              type="button"
              disabled={trabajadores.length === 0}
              onClick={() => exportHerramientasTrabajadorExcel({ trabajadores, fechaInicio: aplicado.fechaInicio, fechaFin: aplicado.fechaFin })}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border-soft)] px-4 py-2 text-sm font-bold hover:border-[var(--color-primary)] disabled:opacity-40"
            >
              <FileSpreadsheet size={16} /> Descargar Excel (formato kardex)
            </button>
          </div>

          {reporteQuery.isError && <p className="text-sm text-red-500">No se pudo generar el reporte.</p>}
          {!reporteQuery.isLoading && !reporteQuery.isError && trabajadores.length === 0 && (
            <p className="rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-5 text-sm">
              Los trabajadores escogidos no recibieron herramientas en esas fechas.
            </p>
          )}

          {trabajadores.map((t) => (
            <section key={t.id} className="overflow-hidden rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)]">
              <h2 className="border-b border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] px-4 py-3 text-base font-extrabold">
                {t.nombre}
                <span className="ml-2 text-xs font-semibold text-[var(--color-on-surface-variant)]">
                  {t.herramientas.length} herramienta{t.herramientas.length === 1 ? "" : "s"}
                </span>
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase tracking-wider text-[var(--color-on-surface-variant)]">
                    <tr>
                      <th className="px-4 py-2">Herramienta</th>
                      <th className="px-4 py-2 text-right">Total</th>
                      <th className="px-4 py-2">Cuándo se entregó</th>
                    </tr>
                  </thead>
                  <tbody>
                    {t.herramientas.map((h) => (
                      <tr key={h.codigo} className="border-t border-[var(--color-border-soft)] align-top">
                        <td className="px-4 py-2 font-semibold">{h.nombre}</td>
                        <td className="whitespace-nowrap px-4 py-2 text-right font-bold">
                          {fmtNum(h.total)} <span className="text-xs font-normal text-[var(--color-on-surface-variant)]">{h.unidad.toLowerCase()}</span>
                        </td>
                        <td className="px-4 py-2">
                          <ul className="space-y-0.5">
                            {h.entregas.map((e, i) => (
                              <li key={i} className="text-xs">
                                <span className="font-bold">{fmtFecha(e.fecha)}</span> · {fmtNum(e.cantidad)} · vale {e.vale}
                              </li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </article>
      )}
    </section>
  );
}
