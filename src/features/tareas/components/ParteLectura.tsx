import { Clock, FileText, Lightbulb, Plus, StickyNote, TriangleAlert } from "lucide-react";
import type { ParteDiario } from "@/features/tareas/model/tareas.schema";
import { ProgressBar } from "@/features/tareas/components/charts";
import { minutosEntre, textoDuracion } from "@/features/tareas/components/ActividadesDia";
import { ESTADO_META, PRIORIDAD_META, colorAvance, fechaCorta } from "@/features/tareas/lib/tareasUi";

const card = "rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)]";

// Vista de SOLO LECTURA del parte de otra persona: lo que declaró, bien presentado, para revisarlo.
export function ParteLectura({ parte, onAsignar }: { parte: ParteDiario; onAsignar?: (() => void) | undefined }) {
  const nombre = parte.usuario.nombre.split(" ")[0];
  return (
    <>
      <article className={`${card} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-soft)] px-5 py-4">
          <div>
            <h2 className="font-headline text-lg font-bold">Actividades declaradas por {nombre}</h2>
            <p className="text-xs text-[var(--color-on-surface-variant)]">Solo lectura. Para pedir cambios, devuelve el parte con un mensaje.</p>
          </div>
          {onAsignar ? (
            <button type="button" onClick={onAsignar} className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border-soft)] px-3 py-2 text-sm font-semibold hover:border-[var(--color-primary)]">
              <Plus size={15} /> Asignarle una tarea
            </button>
          ) : null}
        </div>

        {parte.tareas.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-[var(--color-on-surface-variant)]">No hay actividades registradas este día.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="bg-[var(--color-surface-container)] text-left text-[11px] uppercase tracking-wide text-[var(--color-on-surface-variant)]">
                  <th className="w-[170px] px-5 py-2.5 font-bold">Horario</th>
                  <th className="px-3 py-2.5 font-bold">Tarea</th>
                  <th className="px-3 py-2.5 font-bold">Qué hizo</th>
                  <th className="w-[170px] px-3 py-2.5 font-bold">Avance</th>
                  <th className="w-[120px] px-5 py-2.5 font-bold">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border-soft)]">
                {parte.tareas.map((t) => {
                  const min = minutosEntre(t.horaInicio, t.horaFin);
                  const prio = PRIORIDAD_META[t.prioridad];
                  const est = ESTADO_META[t.estado];
                  const ayer = t.reportes.filter((r) => r.fecha < parte.fecha).at(-1)?.avance;
                  return (
                    <tr key={t.id} className="align-top">
                      <td className="px-5 py-3.5">
                        {t.horaInicio || t.horaFin ? (
                          <>
                            <p className="flex items-center gap-1.5 whitespace-nowrap font-semibold tabular-nums">
                              <Clock size={13} className="text-[var(--color-on-surface-variant)]" />
                              {t.horaInicio ?? "--:--"} – {t.horaFin ?? "--:--"}
                            </p>
                            {min > 0 ? <p className="mt-0.5 text-xs font-semibold text-[var(--color-primary)]">{textoDuracion(min)}</p> : null}
                          </>
                        ) : (
                          <span className="text-xs text-[var(--color-on-surface-variant)] opacity-60">Sin horario</span>
                        )}
                      </td>
                      <td className="px-3 py-3.5">
                        <p className="font-semibold">{t.titulo}</p>
                        {t.descripcion ? <p className="mt-0.5 text-xs text-[var(--color-on-surface-variant)]">{t.descripcion}</p> : null}
                        <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]">
                          <span className="rounded-full px-2 py-0.5 font-bold" style={{ background: `color-mix(in srgb, ${prio.color} 16%, transparent)`, color: prio.color }}>
                            Prioridad {prio.label.toLowerCase()}
                          </span>
                          {t.fechaLimite ? <span className="rounded-full bg-[var(--color-surface-container-highest)] px-2 py-0.5 font-semibold">Vence {fechaCorta(t.fechaLimite)}</span> : null}
                          {t.atrasada ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-error)]/15 px-2 py-0.5 font-bold text-[var(--color-error)]">
                              <TriangleAlert size={11} /> Atrasada
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-[13px]">
                        {t.nota ? <p className="whitespace-pre-wrap">{t.nota}</p> : <span className="text-xs text-[var(--color-on-surface-variant)] opacity-60">Sin detalle</span>}
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="flex items-center gap-2">
                          <ProgressBar value={t.avance} />
                          <strong className="w-10 text-right text-xs tabular-nums" style={{ color: colorAvance(t.avance) }}>{t.avance}%</strong>
                        </div>
                        {ayer !== undefined ? <p className="mt-1 text-[11px] text-[var(--color-on-surface-variant)]">Antes: {ayer}%</p> : null}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: `color-mix(in srgb, ${est.color} 16%, transparent)`, color: est.color }}>
                          <span className="h-1.5 w-1.5 rounded-full" style={{ background: est.color }} />
                          {est.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </article>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Bloque icono={<Lightbulb size={15} />} titulo="Sugerencias" texto={parte.parte.sugerencias} vacio="Sin sugerencias" />
        <Bloque icono={<FileText size={15} />} titulo="Observaciones" texto={parte.parte.observaciones} vacio="Sin observaciones" />
        <Bloque icono={<StickyNote size={15} />} titulo="Nota" texto={parte.parte.nota} vacio="Sin nota" />
      </div>
    </>
  );
}

function Bloque({ icono, titulo, texto, vacio }: { icono: React.ReactNode; titulo: string; texto: string; vacio: string }) {
  return (
    <article className={`${card} p-4`}>
      <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[var(--color-primary)]">
        {icono} {titulo}
      </h3>
      {texto.trim() ? <p className="mt-2 whitespace-pre-wrap text-sm">{texto}</p> : <p className="mt-2 text-sm text-[var(--color-on-surface-variant)] opacity-60">{vacio}</p>}
    </article>
  );
}
