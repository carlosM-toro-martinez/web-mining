import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, CheckCircle2, ClipboardPen, FileSpreadsheet, FileText, ListChecks, Loader, Target, Timer } from "lucide-react";
import { normalizeApiError } from "@/shared/api/core/apiError";
import { useToast } from "@/shared/ui/toast/ToastProvider";
import { getTareas } from "@/features/tareas/api/tareasApi";
import { useEquipoQuery, useResumenQuery, useTareasContextoQuery } from "@/features/tareas/hooks/useTareas";
import { DonutChart, HBarChart, ProgressBar, ProgressRing, TrendChart } from "@/features/tareas/components/charts";
import { inputTarea } from "@/features/tareas/components/TareaModal";
import { ESTADO_META, PARTE_META, PRIORIDAD_META, colorAvance, diaMes, fechaCorta, finMes, inicioMes, inicioSemana, sumarDias } from "@/features/tareas/lib/tareasUi";
import { descargarResumenExcel, descargarResumenPdf } from "@/features/tareas/lib/tareasExport";

const card = "rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)]";

type Periodo = "hoy" | "semana" | "mes" | "mes_anterior" | "personalizado";

function rangoDe(periodo: Periodo, hoy: string, desde: string, hasta: string) {
  // Mientras no llega la fecha de hoy desde el servidor no hay período que calcular
  if (!hoy) return { desde: "", hasta: "" };
  switch (periodo) {
    case "hoy":
      return { desde: hoy, hasta: hoy };
    case "semana": {
      const ini = inicioSemana(hoy);
      return { desde: ini, hasta: sumarDias(ini, 6) };
    }
    case "mes":
      return { desde: inicioMes(hoy), hasta: finMes(hoy) };
    case "mes_anterior": {
      const finAnterior = sumarDias(inicioMes(hoy), -1);
      return { desde: inicioMes(finAnterior), hasta: finAnterior };
    }
    default:
      return { desde: desde || hoy, hasta: hasta || hoy };
  }
}

const PERIODOS: Array<{ id: Periodo; label: string }> = [
  { id: "hoy", label: "Hoy" },
  { id: "semana", label: "Esta semana" },
  { id: "mes", label: "Este mes" },
  { id: "mes_anterior", label: "Mes anterior" },
  { id: "personalizado", label: "Otro período" }
];

export function TareasAvancePage() {
  const { showError } = useToast();
  const navigate = useNavigate();
  const contexto = useTareasContextoQuery();
  const equipo = useEquipoQuery();
  const hoy = contexto.data?.hoy ?? "";

  const [periodo, setPeriodo] = useState<Periodo>("semana");
  const [desdeLibre, setDesdeLibre] = useState("");
  const [hastaLibre, setHastaLibre] = useState("");
  const [areaId, setAreaId] = useState("");
  const [userId, setUserId] = useState("");
  const [exportando, setExportando] = useState(false);

  const rango = useMemo(() => rangoDe(periodo, hoy, desdeLibre, hastaLibre), [periodo, hoy, desdeLibre, hastaLibre]);
  const rangoValido = Boolean(hoy) && Boolean(rango.desde) && rango.desde <= rango.hasta;
  const consulta = {
    desde: rango.desde,
    hasta: rango.hasta,
    ...(areaId ? { areaId: Number(areaId) } : {}),
    ...(userId ? { userId: Number(userId) } : {})
  };
  const resumenQuery = useResumenQuery(consulta, rangoValido);
  const r = resumenQuery.data;

  const puedeFiltrar = (equipo.data?.usuarios.length ?? 0) > 1;
  const multiArea = (equipo.data?.areas.length ?? 0) > 1;
  const usuariosFiltrados = (equipo.data?.usuarios ?? []).filter((u) => !areaId || u.areaId === Number(areaId));
  const verTodos = contexto.data?.global || contexto.data?.esJefe;

  const etiquetaFiltro = useMemo(() => {
    const partes: string[] = [];
    const area = equipo.data?.areas.find((a) => a.id === Number(areaId));
    const persona = equipo.data?.usuarios.find((u) => u.id === Number(userId));
    if (persona) partes.push(`Trabajador: ${persona.nombre}`);
    else if (area) partes.push(`Area: ${area.nombre}`);
    else partes.push(verTodos ? "Todas las areas" : "Mi avance");
    return partes.join(" - ");
  }, [areaId, userId, equipo.data, verTodos]);

  async function exportar(tipo: "pdf" | "excel") {
    if (!r) return;
    try {
      setExportando(true);
      if (tipo === "pdf") {
        descargarResumenPdf(r, { etiqueta: etiquetaFiltro });
      } else {
        const tareas = await getTareas({
          desde: r.desde,
          hasta: r.hasta,
          ...(areaId ? { areaId: Number(areaId) } : {}),
          ...(userId ? { userId: Number(userId) } : {})
        });
        descargarResumenExcel(r, tareas.data, { etiqueta: etiquetaFiltro });
      }
    } catch (e) {
      showError(normalizeApiError(e).message || "No se pudo generar el informe.");
    } finally {
      setExportando(false);
    }
  }

  const colorEstado = (e: keyof typeof ESTADO_META) => ESTADO_META[e].color;

  return (
    <section className="space-y-5 text-[var(--color-on-surface)]">
      <header className={`${card} p-5`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-headline text-2xl font-extrabold sm:text-3xl">{verTodos ? "Avance de tareas" : "Mi avance"}</h1>
            <p className="mt-1 text-sm text-[var(--color-on-surface-variant)]">
              {r ? `Del ${fechaCorta(r.desde)} al ${fechaCorta(r.hasta)} · ${etiquetaFiltro}` : "Cargando..."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/tareas" className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] px-3 py-2.5 text-sm font-semibold text-[var(--color-primary)] hover:border-[var(--color-primary)]">
              <ClipboardPen size={16} /> Ir al parte diario
            </Link>
            <button type="button" disabled={!r || exportando} onClick={() => exportar("pdf")} className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] px-3 py-2.5 text-sm font-semibold hover:border-[var(--color-primary)] disabled:opacity-50">
              <FileText size={16} /> PDF
            </button>
            <button type="button" disabled={!r || exportando} onClick={() => exportar("excel")} className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] px-3 py-2.5 text-sm font-semibold hover:border-[var(--color-primary)] disabled:opacity-50">
              <FileSpreadsheet size={16} /> Excel
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-end gap-3">
          <div className="flex flex-wrap gap-1.5">
            {PERIODOS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriodo(p.id)}
                className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                  periodo === p.id
                    ? "border-[var(--color-primary)] bg-[var(--color-primary)]/14 text-[var(--color-primary)]"
                    : "border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] text-[var(--color-on-surface-variant)] hover:border-[var(--color-primary)]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          {periodo === "personalizado" ? (
            <div className="flex items-center gap-2">
              <input type="date" value={desdeLibre || rango.desde} onChange={(e) => setDesdeLibre(e.target.value)} className={`${inputTarea} w-auto`} />
              <span className="text-sm text-[var(--color-on-surface-variant)]">a</span>
              <input type="date" value={hastaLibre || rango.hasta} onChange={(e) => setHastaLibre(e.target.value)} className={`${inputTarea} w-auto`} />
            </div>
          ) : null}
          {multiArea ? (
            <select value={areaId} onChange={(e) => { setAreaId(e.target.value); setUserId(""); }} className={`${inputTarea} w-auto`} aria-label="Área">
              <option value="">Todas las áreas</option>
              {equipo.data?.areas.map((a) => (
                <option key={a.id} value={a.id}>{a.nombre}</option>
              ))}
            </select>
          ) : null}
          {puedeFiltrar ? (
            <select value={userId} onChange={(e) => setUserId(e.target.value)} className={`${inputTarea} w-auto`} aria-label="Trabajador">
              <option value="">Todos los trabajadores</option>
              {usuariosFiltrados.map((u) => (
                <option key={u.id} value={u.id}>{u.nombre}</option>
              ))}
            </select>
          ) : null}
        </div>
        {!rangoValido && hoy ? <p className="mt-3 text-sm text-[var(--color-error)]">La fecha inicial no puede ser mayor a la final.</p> : null}
      </header>

      {resumenQuery.isError ? (
        <div className={`${card} p-6 text-sm text-[var(--color-error)]`}>{normalizeApiError(resumenQuery.error).message}</div>
      ) : !r ? (
        <p className="p-8 text-center text-sm text-[var(--color-on-surface-variant)]">Cargando datos...</p>
      ) : (
        <>
          {/* Indicadores */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <Kpi icono={ListChecks} etiqueta="Tareas" valor={r.kpis.total} color="var(--color-primary)" />
            <Kpi icono={CheckCircle2} etiqueta="Completadas" valor={r.kpis.completadas} color="var(--color-success)" />
            <Kpi icono={Loader} etiqueta="En proceso" valor={r.kpis.enProceso} color="var(--color-primary)" />
            <Kpi icono={Timer} etiqueta="Pendientes" valor={r.kpis.pendientes} color="var(--color-warning)" />
            <Kpi icono={AlertTriangle} etiqueta="Atrasadas" valor={r.kpis.atrasadas} color="var(--color-error)" />
            <Kpi icono={Target} etiqueta="Cumplimiento" valor={`${r.kpis.cumplimiento}%`} color={colorAvance(r.kpis.cumplimiento)} />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <article className={`${card} flex flex-col items-center justify-center gap-3 p-6`}>
              <h2 className="font-headline text-base font-bold">Avance promedio</h2>
              <ProgressRing value={r.kpis.avancePromedio} size={170} stroke={16} label="de avance" />
              <p className="text-center text-xs text-[var(--color-on-surface-variant)]">
                {r.kpis.completadas} de {r.kpis.total - r.kpis.canceladas} tareas terminadas
              </p>
            </article>

            <article className={`${card} p-6`}>
              <h2 className="mb-4 font-headline text-base font-bold">Tareas por estado</h2>
              <DonutChart
                centerValue={r.kpis.total}
                centerLabel="tareas"
                data={r.porEstado.map((e) => ({ label: ESTADO_META[e.estado].label, value: e.cantidad, color: colorEstado(e.estado) }))}
              />
            </article>

            <article className={`${card} p-6`}>
              <h2 className="mb-4 font-headline text-base font-bold">Partes diarios</h2>
              <DonutChart
                centerValue={r.kpis.partesEntregados}
                centerLabel="entregados"
                data={[
                  { label: PARTE_META.REVISADO.label, value: r.kpis.partesRevisados, color: PARTE_META.REVISADO.color },
                  { label: PARTE_META.ENTREGADO.label, value: r.kpis.partesPorRevisar, color: PARTE_META.ENTREGADO.color }
                ]}
              />
            </article>
          </div>

          <article className={`${card} p-6`}>
            <h2 className="mb-1 font-headline text-base font-bold">Evolución por día</h2>
            <p className="mb-4 text-xs text-[var(--color-on-surface-variant)]">Tareas del día, cuántas se completaron y el % de avance promedio.</p>
            <TrendChart data={r.porDia.map((d) => ({ label: diaMes(d.fecha), total: d.total, completadas: d.completadas, avance: d.avance }))} />
          </article>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {verTodos ? (
              <article className={`${card} p-6`}>
                <h2 className="mb-4 font-headline text-base font-bold">Avance por área</h2>
                <HBarChart
                  items={r.porArea.map((a) => ({
                    key: a.areaId,
                    label: a.nombre,
                    right: `${a.completadas}/${a.total} tareas`,
                    value: a.avance
                  }))}
                />
              </article>
            ) : null}
            <article className={`${card} p-6`}>
              <h2 className="mb-4 font-headline text-base font-bold">Prioridad de las tareas</h2>
              <div className="space-y-3">
                {r.porPrioridad.map((p) => {
                  const total = r.porPrioridad.reduce((s, x) => s + x.cantidad, 0);
                  const pct = total ? Math.round((p.cantidad / total) * 100) : 0;
                  return (
                    <div key={p.prioridad}>
                      <div className="mb-1 flex justify-between text-sm">
                        <span className="font-semibold">{PRIORIDAD_META[p.prioridad].label}</span>
                        <span className="tabular-nums text-[var(--color-on-surface-variant)]">{p.cantidad} · {pct}%</span>
                      </div>
                      <ProgressBar value={pct} color={PRIORIDAD_META[p.prioridad].color} />
                    </div>
                  );
                })}
              </div>
            </article>
          </div>

          {/* Por trabajador */}
          {r.porPersona.length > 1 || verTodos ? (
            <article className={`${card} overflow-hidden`}>
              <div className="border-b border-[var(--color-border-soft)] px-6 py-4">
                <h2 className="font-headline text-base font-bold">Avance por trabajador</h2>
                <p className="text-xs text-[var(--color-on-surface-variant)]">Haz clic en un nombre para abrir su parte diario.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                  <thead>
                    <tr className="bg-[var(--color-surface-container-high)] text-left text-xs uppercase tracking-wide text-[var(--color-on-surface-variant)]">
                      <th className="px-4 py-3">Trabajador</th>
                      <th className="px-3 py-3 text-center">Tareas</th>
                      <th className="px-3 py-3 text-center">Listas</th>
                      <th className="px-3 py-3 text-center">En proceso</th>
                      <th className="px-3 py-3 text-center">Pend.</th>
                      <th className="px-3 py-3 text-center">Atras.</th>
                      <th className="px-3 py-3 text-center">Partes</th>
                      <th className="w-[190px] px-4 py-3">Avance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border-soft)]">
                    {r.porPersona.map((p) => (
                      <tr key={p.userId} className="hover:bg-[var(--color-surface-container)]">
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => navigate(`/tareas?userId=${p.userId}&fecha=${r.hasta < r.hoy ? r.hasta : r.hoy}`)}
                            className="text-left font-semibold text-[var(--color-primary)] hover:underline"
                          >
                            {p.nombre}
                          </button>
                          {p.areaNombre ? <div className="text-xs text-[var(--color-on-surface-variant)]">{p.areaNombre}</div> : null}
                        </td>
                        <td className="px-3 py-3 text-center tabular-nums">{p.total}</td>
                        <td className="px-3 py-3 text-center tabular-nums text-[var(--color-success)]">{p.completadas}</td>
                        <td className="px-3 py-3 text-center tabular-nums">{p.enProceso}</td>
                        <td className="px-3 py-3 text-center tabular-nums">{p.pendientes}</td>
                        <td className={`px-3 py-3 text-center tabular-nums ${p.atrasadas > 0 ? "font-bold text-[var(--color-error)]" : ""}`}>{p.atrasadas}</td>
                        <td className="px-3 py-3 text-center tabular-nums" title="Entregados / revisados">
                          {p.partesEntregados}
                          <span className="text-[var(--color-on-surface-variant)]"> / {p.partesRevisados}</span>
                        </td>
                        <td className="px-4 py-3">
                          {p.total > 0 ? (
                            <div className="flex items-center gap-2">
                              <div className="flex-1"><ProgressBar value={p.avance} /></div>
                              <span className="w-10 text-right text-xs font-bold tabular-nums">{p.avance}%</span>
                            </div>
                          ) : (
                            <span className="text-xs text-[var(--color-on-surface-variant)]">Sin tareas</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          ) : null}
        </>
      )}
    </section>
  );
}

function Kpi({ icono: Icono, etiqueta, valor, color }: { icono: typeof Target; etiqueta: string; valor: number | string; color: string }) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-4">
      <div className="absolute inset-y-0 left-0 w-1" style={{ background: color }} />
      <div className="flex items-center gap-3">
        <div className="rounded-lg p-2" style={{ background: `color-mix(in srgb, ${color} 15%, transparent)`, color }}>
          <Icono size={18} />
        </div>
        <div>
          <div className="font-headline text-2xl font-extrabold leading-none">{valor}</div>
          <div className="mt-1 text-xs text-[var(--color-on-surface-variant)]">{etiqueta}</div>
        </div>
      </div>
    </div>
  );
}
