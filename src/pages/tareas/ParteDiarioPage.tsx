import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ClipboardPen,
  FileSpreadsheet,
  FileText,
  ChartColumn,
  Plus,
  Printer,
} from "lucide-react";
import { normalizeApiError } from "@/shared/api/core/apiError";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { useToast } from "@/shared/ui/toast/ToastProvider";
import {
  useActualizarTareaMutation,
  useArrastrarTareasMutation,
  useCrearTareaMutation,
  useEliminarTareaMutation,
  useEquipoQuery,
  useGuardarParteMutation,
  useParteQuery,
  useTareasContextoQuery
} from "@/features/tareas/hooks/useTareas";
import type { ParteDiario, Tarea, TareaUpdatePayload } from "@/features/tareas/model/tareas.schema";
import { ProgressRing } from "@/features/tareas/components/charts";
import { ParteLectura } from "@/features/tareas/components/ParteLectura";
import { PanelRevision } from "@/features/tareas/components/PanelRevision";
import { ActividadesDia, minutosEntre, textoDuracion, type CambioDia } from "@/features/tareas/components/ActividadesDia";
import { TareaModal, inputTarea } from "@/features/tareas/components/TareaModal";
import { PARTE_META, esFinDeSemana, fechaLarga, sumarDias } from "@/features/tareas/lib/tareasUi";
import { hacerOGuardar } from "@/features/tareas/offline/parteOffline";
import { ActividadesExtraDelDia } from "@/features/actividadesExtra/components/ActividadesExtraDelDia";
import { useActividadesContextoQuery } from "@/features/actividadesExtra/hooks/useActividadesExtra";
import { descargarParteExcel, descargarPartePdf, imprimirParte } from "@/features/tareas/lib/tareasExport";

const card = "rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)]";

function mensajeError(error: unknown, porDefecto: string) {
  return normalizeApiError(error).message || porDefecto;
}

export function ParteDiarioPage() {
  const { showError, showSuccess } = useToast();
  const [params, setParams] = useSearchParams();
  const contexto = useTareasContextoQuery();
  const navigate = useNavigate();
  const puedeRegistrarExtra = useActividadesContextoQuery().data?.puedeRegistrar ?? false;
  const equipo = useEquipoQuery();

  const hoy = contexto.data?.hoy;
  const fecha = params.get("fecha") ?? hoy ?? "";
  const userIdParam = params.get("userId");
  const miId = contexto.data?.usuario.id;
  const userId = userIdParam && Number(userIdParam) !== miId ? Number(userIdParam) : undefined;

  const parteQuery = useParteQuery(fecha, userId);
  const crear = useCrearTareaMutation();
  const actualizar = useActualizarTareaMutation();
  const eliminar = useEliminarTareaMutation();
  const arrastrar = useArrastrarTareasMutation();
  const guardarParte = useGuardarParteMutation();

  const [modal, setModal] = useState<{ tarea: Tarea | null } | null>(null);
  const [aBorrar, setABorrar] = useState<Tarea | null>(null);
  const [rapida, setRapida] = useState("");

  const parte = parteQuery.data;
  const esPropio = !userId;

  function cambiarParametros(cambios: { fecha?: string; userId?: number | null }) {
    const siguiente = new URLSearchParams(params);
    if (cambios.fecha !== undefined) siguiente.set("fecha", cambios.fecha);
    if (cambios.userId !== undefined) {
      if (cambios.userId === null) siguiente.delete("userId");
      else siguiente.set("userId", String(cambios.userId));
    }
    setParams(siguiente, { replace: true });
  }

  function agregarRapida() {
    const titulo = rapida.trim();
    if (!titulo || !parte) return;
    // Con internet se manda al instante; sin internet queda en el teléfono y se envía sola al volver
    setRapida("");
    hacerOGuardar({ tipo: "crear", payload: { titulo, fecha, prioridad: "MEDIA" } })
      .then((r) => r === "guardado" && avisarGuardado())
      .catch((e) => {
        setRapida(titulo);
        showError(mensajeError(e, "No se pudo agregar la tarea."));
      });
  }

  function avisarGuardado() {
    showSuccess("Guardado en tu teléfono. Se enviará solo cuando haya internet.");
  }

  function guardarTarea(payload: TareaUpdatePayload) {
    if (!parte) return;
    const edicion = modal?.tarea;
    const esMio = !payload.asignadoAId || payload.asignadoAId === miId;
    // Lo propio funciona sin internet; asignar a otra persona necesita conexión
    if (esMio && (edicion ? edicion.asignadoAId === miId : esPropio)) {
      const resto = { ...payload };
      delete resto.asignadoAId;
      const pedido = edicion
        ? hacerOGuardar({ tipo: "actualizar", tareaId: edicion.id, payload: resto })
        : payload.titulo && payload.fecha
          ? hacerOGuardar({ tipo: "crear", payload: { ...resto, titulo: payload.titulo, fecha: payload.fecha } })
          : null;
      pedido
        ?.then((r) => {
          setModal(null);
          if (r === "guardado") avisarGuardado();
          else showSuccess(edicion ? "Tarea actualizada." : "Tarea agregada.");
        })
        .catch((e) => showError(mensajeError(e, edicion ? "No se pudo guardar la tarea." : "No se pudo crear la tarea.")));
      return;
    }
    if (edicion) {
      actualizar.mutate(
        { id: edicion.id, body: payload },
        {
          onSuccess: () => {
            setModal(null);
            showSuccess("Tarea actualizada.");
          },
          onError: (e) => showError(mensajeError(e, "No se pudo guardar la tarea."))
        }
      );
      return;
    }
    if (!payload.titulo || !payload.fecha) return;
    crear.mutate(
      { ...payload, titulo: payload.titulo, fecha: payload.fecha },
      {
        onSuccess: () => {
          setModal(null);
          showSuccess("Tarea agregada.");
        },
        onError: (e) => showError(mensajeError(e, "No se pudo crear la tarea."))
      }
    );
  }

  // Avance o "terminada" desde la fila: siempre queda registrado como reporte de este día
  function cambiarTarea(t: Tarea, body: CambioDia) {
    hacerOGuardar({ tipo: "reportar", tareaId: t.id, payload: { fecha, ...body } }).catch((e) => showError(mensajeError(e, "No se pudo actualizar la tarea.")));
  }

  if (contexto.isLoading || !hoy) {
    return <p className="p-8 text-center text-sm text-[var(--color-on-surface-variant)]">Cargando...</p>;
  }

  const verOtro = (equipo.data?.usuarios.length ?? 0) > 1;

  return (
    <section className="space-y-5 text-[var(--color-on-surface)]">
      {/* Encabezado */}
      <header className={`${card} p-5`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-[var(--color-primary)]/14 p-2.5 text-[var(--color-primary)]">
              <ClipboardPen size={22} />
            </div>
            <div>
              <h1 className="font-headline text-2xl font-extrabold sm:text-3xl">Parte de actividades diarias</h1>
              <p className="mt-1 text-sm text-[var(--color-on-surface-variant)]">
                {esPropio ? "Tus tareas del día. Llénalo al terminar tu jornada." : `Parte de ${parte?.usuario.nombre ?? "..."} · solo lectura`}
              </p>
            </div>
          </div>
          <Link
            to="/tareas/avance"
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] px-3 py-2 text-sm font-semibold text-[var(--color-primary)] transition hover:border-[var(--color-primary)]"
          >
            <ChartColumn size={16} /> Ver avance y gráficas
          </Link>
        </div>

        <div className="mt-5 flex flex-wrap items-end gap-3">
          <div>
            <span className="mb-1 block text-xs font-semibold text-[var(--color-on-surface-variant)]">Día</span>
            <div className="flex items-center gap-1">
              <button type="button" aria-label="Día anterior" onClick={() => cambiarParametros({ fecha: sumarDias(fecha, -1) })} className="rounded-lg border border-[var(--color-border-soft)] p-2.5 hover:bg-[var(--color-surface-container-highest)]">
                <ChevronLeft size={16} />
              </button>
              <input type="date" value={fecha} onChange={(e) => e.target.value && cambiarParametros({ fecha: e.target.value })} className={`${inputTarea} w-auto`} />
              <button type="button" aria-label="Día siguiente" onClick={() => cambiarParametros({ fecha: sumarDias(fecha, 1) })} className="rounded-lg border border-[var(--color-border-soft)] p-2.5 hover:bg-[var(--color-surface-container-highest)]">
                <ChevronRight size={16} />
              </button>
              {fecha !== hoy ? (
                <button type="button" onClick={() => cambiarParametros({ fecha: hoy })} className="ml-1 rounded-lg bg-[var(--color-primary)]/14 px-3 py-2.5 text-sm font-semibold text-[var(--color-primary)] hover:bg-[var(--color-primary)]/22">
                  Hoy
                </button>
              ) : null}
            </div>
          </div>

          {verOtro ? (
            <label className="min-w-[220px] text-sm">
              <span className="mb-1 block text-xs font-semibold text-[var(--color-on-surface-variant)]">Trabajador</span>
              <select
                value={userId ?? ""}
                onChange={(e) => cambiarParametros({ userId: e.target.value ? Number(e.target.value) : null })}
                className={inputTarea}
              >
                <option value="">Mi parte</option>
                {equipo.data?.usuarios
                  .filter((u) => u.id !== miId)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nombre}
                      {u.areaNombre ? ` — ${u.areaNombre}` : ""}
                    </option>
                  ))}
              </select>
            </label>
          ) : null}

          {parte ? (
            <div className="ml-auto flex flex-wrap gap-2">
              <button type="button" onClick={() => imprimirParte(parte)} className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] px-3 py-2.5 text-sm font-semibold hover:border-[var(--color-primary)]">
                <Printer size={16} /> Imprimir
              </button>
              <button type="button" onClick={() => descargarPartePdf(parte)} className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] px-3 py-2.5 text-sm font-semibold hover:border-[var(--color-primary)]">
                <FileText size={16} /> PDF
              </button>
              <button type="button" onClick={() => descargarParteExcel(parte)} className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] px-3 py-2.5 text-sm font-semibold hover:border-[var(--color-primary)]">
                <FileSpreadsheet size={16} /> Excel
              </button>
            </div>
          ) : null}
        </div>
      </header>

      {parteQuery.isError ? (
        <div className={`${card} p-6 text-sm text-[var(--color-error)]`}>{mensajeError(parteQuery.error, "No se pudo cargar el parte.")}</div>
      ) : !parte ? (
        <p className="p-8 text-center text-sm text-[var(--color-on-surface-variant)]">Cargando parte...</p>
      ) : (
        <>
          <ResumenDia parte={parte} fecha={fecha} />

          {!esPropio ? (
            <ParteLectura parte={parte} onAsignar={parte.permisos.puedeAsignar ? () => setModal({ tarea: null }) : undefined} />
          ) : (
            <>
          {parte.atrasadas > 0 && parte.permisos.puedeAsignar ? (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/10 px-4 py-3 text-sm">
              <AlertTriangle size={18} className="shrink-0 text-[var(--color-warning)]" />
              <span className="flex-1">
                {esPropio ? "Tienes" : "Tiene"} <strong>{parte.atrasadas}</strong> {parte.atrasadas === 1 ? "tarea sin terminar" : "tareas sin terminar"} de días anteriores.
              </span>
              <button
                type="button"
                disabled={arrastrar.isPending}
                onClick={() =>
                  arrastrar.mutate(
                    { fecha, ...(userId ? { userId } : {}) },
                    {
                      onSuccess: (r) => showSuccess(`${r.data.movidas} tarea(s) pasaron a este día.`),
                      onError: (e) => showError(mensajeError(e, "No se pudieron mover las tareas."))
                    }
                  )
                }
                className="rounded-lg bg-[var(--color-warning)] px-3 py-1.5 text-xs font-bold text-black hover:opacity-90 disabled:opacity-50"
              >
                Traerlas a este día
              </button>
            </div>
          ) : null}

          {/* Tareas */}
          <article className={`${card} overflow-hidden`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-soft)] px-5 py-4">
              <div>
                <h2 className="font-headline text-lg font-bold">Actividades del día</h2>
                <p className="text-xs text-[var(--color-on-surface-variant)]">Anota de qué hora a qué hora trabajaste en cada tarea, cuánto avanzaste y qué hiciste. Se guarda al salir de cada casilla.</p>
              </div>
              {parte.permisos.puedeAsignar ? (
                <button type="button" onClick={() => setModal({ tarea: null })} className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-[var(--color-on-primary)] hover:opacity-90">
                  <Plus size={16} /> Nueva tarea
                </button>
              ) : null}
            </div>

            {parte.permisos.puedeAsignar ? (
              <div className="border-b border-[var(--color-border-soft)] px-5 py-3">
                <input
                  value={rapida}
                  onChange={(e) => setRapida(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && agregarRapida()}
                  disabled={crear.isPending}
                  placeholder={esPropio ? "Escribe una tarea y presiona Enter para agregarla..." : `Asignar tarea a ${parte.usuario.nombre} y presionar Enter...`}
                  className={inputTarea}
                />
              </div>
            ) : null}

            <ActividadesDia
              tareas={parte.tareas}
              onCambiar={cambiarTarea}
              onEditar={(t) => setModal({ tarea: t })}
              onEliminar={(t) => setABorrar(t)}
              {...(puedeRegistrarExtra
                ? {
                    onActividadExtra: (t: Tarea) => {
                      const q = new URLSearchParams({ nueva: "1", titulo: t.titulo, fecha, tarea: String(t.id) });
                      if (t.horaInicio) q.set("desde", t.horaInicio);
                      if (t.horaFin) q.set("hasta", t.horaFin);
                      navigate(`/tareas/actividades-extra?${q.toString()}`);
                    }
                  }
                : {})}
            />
          </article>

          {/* Sugerencias, observaciones, nota */}
          <NotasParte
            key={`${parte.usuario.id}-${parte.fecha}`}
            parte={parte}
            guardando={guardarParte.isPending}
            onGuardar={(vals) =>
              hacerOGuardar({ tipo: "parte", payload: { fecha, ...vals } })
                .then((r) => (r === "guardado" ? avisarGuardado() : showSuccess("Parte guardado.")))
                .catch((e) => showError(mensajeError(e, "No se pudo guardar el parte.")))
            }
          />

            </>
          )}

          <ActividadesExtraDelDia userId={parte.usuario.id} fecha={fecha} />

          <PanelRevision parte={parte} fecha={fecha} esPropio={esPropio} />
        </>
      )}

      {modal && parte ? (
        <TareaModal
          tarea={modal.tarea}
          fechaInicial={fecha}
          asignadoAIdInicial={parte.usuario.id}
          equipo={equipo.data}
          guardando={crear.isPending || actualizar.isPending}
          onGuardar={guardarTarea}
          onClose={() => setModal(null)}
        />
      ) : null}

      <ConfirmDialog
        open={aBorrar !== null}
        title="Eliminar tarea"
        confirmLabel="Eliminar"
        tone="danger"
        isLoading={eliminar.isPending}
        onCancel={() => setABorrar(null)}
        onConfirm={() => {
          if (!aBorrar) return;
          hacerOGuardar({ tipo: "eliminar", tareaId: aBorrar.id })
            .then((r) => {
              setABorrar(null);
              if (r === "guardado") avisarGuardado();
              else showSuccess("Tarea eliminada.");
            })
            .catch((e) => showError(mensajeError(e, "No se pudo eliminar la tarea.")));
        }}
      >
        ¿Eliminar la tarea <strong>{aBorrar?.titulo}</strong>? Si ya no aplica pero quieres conservar el registro, mejor cámbiala a cancelada.
      </ConfirmDialog>

    </section>
  );
}

// ── Resumen del día ──────────────────────────────────────────────────────────
function ResumenDia({ parte, fecha }: { parte: ParteDiario; fecha: string }) {
  const meta = PARTE_META[parte.parte.estado];
  const minutos = parte.tareas.reduce((s, t) => s + minutosEntre(t.horaInicio, t.horaFin), 0);
  const horasTrabajadas = textoDuracion(minutos);
  const abiertas = parte.tareas.filter((t) => t.estado === "PENDIENTE" || t.estado === "EN_PROCESO").length;
  return (
    <article className={`${card} p-5`}>
      <div className="flex flex-wrap items-center gap-6">
        <ProgressRing value={parte.resumen.avance} label="avance del día" />
        <div className="min-w-[200px] flex-1 space-y-2">
          <p className="font-headline text-xl font-bold first-letter:uppercase">{fechaLarga(fecha)}</p>
          {esFinDeSemana(fecha) ? <p className="text-xs text-[var(--color-on-surface-variant)]">Fin de semana</p> : null}
          <p className="text-sm text-[var(--color-on-surface-variant)]">
            <strong className="text-[var(--color-on-surface)]">{parte.usuario.nombre}</strong>
            {parte.usuario.areaNombre ? ` · ${parte.usuario.areaNombre}` : " · Sin área asignada"}
            {parte.usuario.jefeNombre && parte.usuario.jefeNombre !== parte.usuario.nombre ? ` · Jefe: ${parte.usuario.jefeNombre}` : ""}
          </p>
          <span className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold" style={{ background: `color-mix(in srgb, ${meta.color} 18%, transparent)`, color: meta.color }}>
            <span className="h-2 w-2 rounded-full" style={{ background: meta.color }} />
            {meta.label}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
          <Dato valor={parte.resumen.total} etiqueta="Tareas" />
          <Dato valor={parte.resumen.completadas} etiqueta="Listas" color="var(--color-success)" />
          <Dato valor={abiertas} etiqueta="Abiertas" color="var(--color-warning)" />
          <DatoTexto valor={horasTrabajadas || "—"} etiqueta="Trabajadas" />
        </div>
      </div>
    </article>
  );
}

function DatoTexto({ valor, etiqueta }: { valor: string; etiqueta: string }) {
  return (
    <div className="min-w-[72px] rounded-lg bg-[var(--color-surface-container-high)] px-4 py-3">
      <div className="font-headline text-lg font-extrabold leading-8">{valor}</div>
      <div className="text-[11px] text-[var(--color-on-surface-variant)]">{etiqueta}</div>
    </div>
  );
}

function Dato({ valor, etiqueta, color }: { valor: number; etiqueta: string; color?: string }) {
  return (
    <div className="min-w-[72px] rounded-lg bg-[var(--color-surface-container-high)] px-4 py-3">
      <div className="font-headline text-2xl font-extrabold" style={color ? { color } : undefined}>{valor}</div>
      <div className="text-[11px] text-[var(--color-on-surface-variant)]">{etiqueta}</div>
    </div>
  );
}

// ── Sugerencias / Observaciones / Nota ───────────────────────────────────────
function NotasParte({
  parte,
  guardando,
  onGuardar
}: {
  parte: ParteDiario;
  guardando: boolean;
  onGuardar: (vals: { sugerencias: string; observaciones: string; nota: string }) => void;
}) {
  const [sugerencias, setSugerencias] = useState(parte.parte.sugerencias);
  const [observaciones, setObservaciones] = useState(parte.parte.observaciones);
  const [nota, setNota] = useState(parte.parte.nota);
  const editable = parte.permisos.puedeEditarParte;
  const sucio = useMemo(
    () => sugerencias !== parte.parte.sugerencias || observaciones !== parte.parte.observaciones || nota !== parte.parte.nota,
    [sugerencias, observaciones, nota, parte.parte]
  );

  return (
    <article className={`${card} p-5`}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block font-headline text-sm font-bold text-[var(--color-primary)]">SUGERENCIAS</span>
          <textarea rows={4} value={sugerencias} onChange={(e) => setSugerencias(e.target.value)} disabled={!editable} maxLength={4000} placeholder="Ideas o mejoras que propones" className={inputTarea} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-headline text-sm font-bold text-[var(--color-primary)]">OBSERVACIONES</span>
          <textarea rows={4} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} disabled={!editable} maxLength={4000} placeholder="Novedades, problemas o pendientes del día" className={inputTarea} />
        </label>
      </div>
      <label className="mt-4 block text-sm">
        <span className="mb-1 block font-semibold">Nota</span>
        <textarea rows={2} value={nota} onChange={(e) => setNota(e.target.value)} disabled={!editable} maxLength={4000} className={inputTarea} />
      </label>
      {editable ? (
        <div className="mt-3 flex items-center justify-end gap-3">
          {sucio ? <span className="text-xs text-[var(--color-warning)]">Cambios sin guardar</span> : null}
          <button
            type="button"
            disabled={!sucio || guardando}
            onClick={() => onGuardar({ sugerencias, observaciones, nota })}
            className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-[var(--color-on-primary)] hover:opacity-90 disabled:opacity-40"
          >
            {guardando ? "Guardando..." : "Guardar"}
          </button>
        </div>
      ) : null}
    </article>
  );
}

// ── Pasos del parte ──────────────────────────────────────────────────────────
