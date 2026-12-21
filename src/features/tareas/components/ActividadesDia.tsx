import { useEffect, useState } from "react";
import { AlertTriangle, CalendarClock, CalendarDays, Check, Pencil, Trash2 } from "lucide-react";
import type { ReporteDiaPayload, Tarea } from "@/features/tareas/model/tareas.schema";
import { ProgressBar } from "@/features/tareas/components/charts";
import { inputTarea } from "@/features/tareas/components/TareaModal";
import { PRIORIDAD_META, colorAvance, fechaCorta } from "@/features/tareas/lib/tareasUi";

export type CambioDia = Omit<ReporteDiaPayload, "fecha">;

// Minutos entre dos horas "HH:MM" (0 si falta alguna o es inválido)
export function minutosEntre(inicio: string | null, fin: string | null) {
  if (!inicio || !fin || fin <= inicio) return 0;
  const [h1 = 0, m1 = 0] = inicio.split(":").map(Number);
  const [h2 = 0, m2 = 0] = fin.split(":").map(Number);
  return h2 * 60 + m2 - (h1 * 60 + m1);
}

export function textoDuracion(min: number) {
  if (min <= 0) return "";
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`;
}

const celdaHora =
  "w-full rounded-lg border border-[var(--color-outline-variant)] bg-[var(--color-surface-container-high)] px-2 py-2 text-sm tabular-nums outline-none focus:border-[var(--color-primary)] disabled:opacity-60";

interface Props {
  tareas: Tarea[];
  // Quién puede cambiar el parte (el dueño, o su jefe)
  onCambiar: (tarea: Tarea, cambio: CambioDia) => void;
  onEditar: (tarea: Tarea) => void;
  onEliminar: (tarea: Tarea) => void;
  // Si se indica, cada tarea ofrece registrarse como actividad extra (fuera de horario)
  onActividadExtra?: (tarea: Tarea) => void;
}

// Actividades del día, como el formulario en papel: INICIO · FINAL · TAREA · %.
// Se llena aquí mismo, sin ventanas: qué tarea se trabajó, de qué hora a qué hora y cuánto se avanzó.
export function ActividadesDia({ tareas, onCambiar, onEditar, onEliminar, onActividadExtra }: Props) {
  if (tareas.length === 0) {
    return (
      <div className="px-5 py-12 text-center text-sm text-[var(--color-on-surface-variant)]">
        <CalendarDays size={32} className="mx-auto mb-3 opacity-50" />
        No hay tareas para este día.
      </div>
    );
  }
  return (
    <div>
      <div className="hidden grid-cols-[28px_92px_92px_minmax(0,1fr)_200px_64px] items-center gap-3 border-b border-[var(--color-border-soft)] bg-[var(--color-surface-container)] px-5 py-2 text-[11px] font-bold uppercase tracking-wide text-[var(--color-on-surface-variant)] lg:grid">
        <span />
        <span>Inicio</span>
        <span>Final</span>
        <span>Tarea y qué hice</span>
        <span>Avance</span>
        <span />
      </div>
      <ul className="divide-y divide-[var(--color-border-soft)]">
        {tareas.map((t) => (
          <FilaActividad key={t.id} tarea={t} onCambiar={(c) => onCambiar(t, c)} onEditar={() => onEditar(t)} onEliminar={() => onEliminar(t)} {...(onActividadExtra ? { onActividadExtra: () => onActividadExtra(t) } : {})} />
        ))}
      </ul>
    </div>
  );
}

function FilaActividad({
  tarea,
  onCambiar,
  onEditar,
  onEliminar,
  onActividadExtra
}: {
  tarea: Tarea;
  onCambiar: (c: CambioDia) => void;
  onEditar: () => void;
  onEliminar: () => void;
  onActividadExtra?: () => void;
}) {
  const completa = tarea.estado === "COMPLETADA";
  const cancelada = tarea.estado === "CANCELADA";
  const editable = tarea.puedeActualizar && !cancelada;
  const [avance, setAvance] = useState(tarea.avance);
  const [inicio, setInicio] = useState(tarea.horaInicio ?? "");
  const [fin, setFin] = useState(tarea.horaFin ?? "");
  const [nota, setNota] = useState(tarea.nota ?? "");
  useEffect(() => setAvance(tarea.avance), [tarea.avance]);
  useEffect(() => setInicio(tarea.horaInicio ?? ""), [tarea.horaInicio]);
  useEffect(() => setFin(tarea.horaFin ?? ""), [tarea.horaFin]);
  useEffect(() => setNota(tarea.nota ?? ""), [tarea.nota]);

  const horasInvalidas = Boolean(inicio && fin && fin <= inicio);
  const duracion = textoDuracion(minutosEntre(inicio || null, fin || null));
  const prio = PRIORIDAD_META[tarea.prioridad];

  const guardarHoras = () => {
    if (horasInvalidas) return;
    if (inicio === (tarea.horaInicio ?? "") && fin === (tarea.horaFin ?? "")) return;
    onCambiar({ horaInicio: inicio || null, horaFin: fin || null });
  };
  const guardarAvance = () => {
    if (avance !== tarea.avance) onCambiar({ avance });
  };
  const guardarNota = () => {
    if (nota.trim() !== (tarea.nota ?? "")) onCambiar({ nota: nota.trim() || null });
  };

  return (
    <li className={`grid grid-cols-1 items-start gap-x-3 gap-y-3 px-5 py-4 lg:grid-cols-[28px_92px_92px_minmax(0,1fr)_200px_64px] ${cancelada ? "opacity-55" : ""}`}>
      <button
        type="button"
        disabled={!editable}
        onClick={() => onCambiar({ estado: completa ? "EN_PROCESO" : "COMPLETADA" })}
        aria-label={completa ? "Marcar como no terminada" : "Marcar como terminada"}
        title={completa ? "Terminada" : "Marcar como terminada"}
        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition disabled:cursor-not-allowed ${
          completa ? "border-[var(--color-success)] bg-[var(--color-success)] text-white" : "border-[var(--color-outline-variant)] text-transparent hover:border-[var(--color-success)] hover:text-[var(--color-success)]"
        }`}
      >
        <Check size={15} strokeWidth={3} />
      </button>

      <div className="grid grid-cols-2 gap-3 lg:contents">
        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold uppercase text-[var(--color-on-surface-variant)] lg:hidden">Inicio</span>
          {editable ? (
            <input type="time" value={inicio} onChange={(e) => setInicio(e.target.value)} onBlur={guardarHoras} aria-label="Hora de inicio" className={`${celdaHora} ${horasInvalidas ? "!border-[var(--color-error)]" : ""}`} />
          ) : (
            <span className="block py-2 text-sm tabular-nums">{inicio || <span className="opacity-40">--:--</span>}</span>
          )}
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold uppercase text-[var(--color-on-surface-variant)] lg:hidden">Final</span>
          {editable ? (
            <input type="time" value={fin} onChange={(e) => setFin(e.target.value)} onBlur={guardarHoras} aria-label="Hora final" className={`${celdaHora} ${horasInvalidas ? "!border-[var(--color-error)]" : ""}`} />
          ) : (
            <span className="block py-2 text-sm tabular-nums">{fin || <span className="opacity-40">--:--</span>}</span>
          )}
        </label>
      </div>

      <div className="min-w-0">
        <p className={`font-semibold ${completa || cancelada ? "text-[var(--color-on-surface-variant)] line-through decoration-1" : ""}`}>{tarea.titulo}</p>
        {tarea.descripcion ? <p className="mt-0.5 line-clamp-2 text-xs text-[var(--color-on-surface-variant)]">{tarea.descripcion}</p> : null}
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="inline-flex items-center rounded-full px-2 py-0.5 font-bold" style={{ background: `color-mix(in srgb, ${prio.color} 16%, transparent)`, color: prio.color }}>
            {prio.label}
          </span>
          {cancelada ? <span className="rounded-full bg-[var(--color-surface-container-highest)] px-2 py-0.5 font-bold">Cancelada</span> : null}
          {tarea.atrasada ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-error)]/15 px-2 py-0.5 font-bold text-[var(--color-error)]">
              <AlertTriangle size={11} /> Atrasada
            </span>
          ) : null}
          {tarea.creadoPorId !== tarea.asignadoAId ? <span className="text-[var(--color-on-surface-variant)]">Asignada por {tarea.creadoPorNombre}</span> : null}
          {tarea.fechaLimite ? <span className="rounded-full bg-[var(--color-surface-container-highest)] px-2 py-0.5 font-semibold">Vence {fechaCorta(tarea.fechaLimite)}</span> : null}
          {duracion ? <span className="rounded-full bg-[var(--color-primary)]/12 px-2 py-0.5 font-semibold text-[var(--color-primary)]">{duracion} hoy</span> : null}
        </div>
        {horasInvalidas ? <p className="mt-1 text-xs text-[var(--color-error)]">La hora final debe ser posterior a la de inicio.</p> : null}
        {editable ? (
          <input
            value={nota}
            maxLength={1000}
            onChange={(e) => setNota(e.target.value)}
            onBlur={guardarNota}
            placeholder="¿Qué hice hoy en esta tarea? (opcional)"
            className={`${inputTarea} mt-2 !py-1.5 text-xs`}
          />
        ) : nota ? (
          <p className="mt-2 rounded-lg bg-[var(--color-surface-container-high)] px-3 py-1.5 text-xs italic text-[var(--color-on-surface-variant)]">“{nota}”</p>
        ) : null}
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between text-xs">
          <span className="text-[var(--color-on-surface-variant)] lg:hidden">Avance</span>
          <strong className="tabular-nums" style={{ color: colorAvance(avance) }}>{avance}%</strong>
        </div>
        {editable ? (
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={avance}
            onChange={(e) => setAvance(Number(e.target.value))}
            onPointerUp={guardarAvance}
            onKeyUp={guardarAvance}
            onBlur={guardarAvance}
            aria-label="Avance de la tarea"
            className="w-full accent-[var(--color-primary)]"
          />
        ) : (
          <ProgressBar value={avance} />
        )}
        {tarea.reportes.length > 1 ? (
          <p className="mt-1 text-[10px] text-[var(--color-on-surface-variant)]">
            Ayer: {tarea.reportes.filter((r) => r.fecha < (tarea.reportes.at(-1)?.fecha ?? "")).at(-1)?.avance ?? 0}%
          </p>
        ) : null}
      </div>

      <div className="flex gap-1 lg:justify-end">
        {onActividadExtra && !cancelada ? (
          <button type="button" onClick={onActividadExtra} aria-label="Registrar como actividad extra" title="Registrar como actividad extra (fuera de horario)" className="rounded-lg p-2 text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container-highest)] hover:text-[var(--color-primary)]">
            <CalendarClock size={16} />
          </button>
        ) : null}
        {tarea.puedeEditarTodo ? (
          <button type="button" onClick={onEditar} aria-label="Editar tarea" className="rounded-lg p-2 text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container-highest)] hover:text-[var(--color-primary)]">
            <Pencil size={16} />
          </button>
        ) : null}
        {tarea.puedeEliminar ? (
          <button type="button" onClick={onEliminar} aria-label="Eliminar tarea" className="rounded-lg p-2 text-[var(--color-on-surface-variant)] hover:bg-[var(--color-error)]/12 hover:text-[var(--color-error)]">
            <Trash2 size={16} />
          </button>
        ) : null}
      </div>
    </li>
  );
}
