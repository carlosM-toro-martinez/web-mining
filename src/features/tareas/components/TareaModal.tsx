import { useState, type FormEvent } from "react";
import { Modal } from "@/shared/ui/Modal";
import type { Equipo, PrioridadTarea, Tarea, TareaPayload, TareaUpdatePayload } from "@/features/tareas/model/tareas.schema";
import { PRIORIDAD_META } from "@/features/tareas/lib/tareasUi";

export const inputTarea =
  "w-full rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-highest)] px-3 py-2.5 text-sm text-[var(--color-on-surface)] outline-none transition focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] disabled:opacity-60";

interface TareaModalProps {
  // null = tarea nueva
  tarea: Tarea | null;
  fechaInicial: string;
  // Trabajador al que se le asigna por defecto
  asignadoAIdInicial: number;
  equipo: Equipo | undefined;
  guardando: boolean;
  onGuardar: (payload: TareaUpdatePayload) => void;
  onClose: () => void;
}

export function TareaModal({ tarea, fechaInicial, asignadoAIdInicial, equipo, guardando, onGuardar, onClose }: TareaModalProps) {
  const esNueva = tarea === null;
  // Quien solo recibió la tarea reporta avance, horas y día; lo demás es de quien la asignó.
  const soloReporte = !esNueva && !tarea.puedeEditarTodo;

  const [titulo, setTitulo] = useState(tarea?.titulo ?? "");
  const [descripcion, setDescripcion] = useState(tarea?.descripcion ?? "");
  const [fecha, setFecha] = useState(tarea?.fecha ?? fechaInicial);
  const [fechaLimite, setFechaLimite] = useState(tarea?.fechaLimite ?? "");
  const [prioridad, setPrioridad] = useState<PrioridadTarea>(tarea?.prioridad ?? "MEDIA");
  const [avance, setAvance] = useState(tarea?.avance ?? 0);
  const [asignadoAId, setAsignadoAId] = useState(tarea?.asignadoAId ?? asignadoAIdInicial);

  const asignables = (equipo?.usuarios ?? []).filter((u) => u.puedeAsignar || u.id === asignadoAId);
  const puedeElegirResponsable = !soloReporte && asignables.length > 1;

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (!titulo.trim()) return;
    if (soloReporte) {
      // El servidor solo acepta avance y día en tareas que asignó otra persona.
      onGuardar({ fecha, avance });
      return;
    }
    const payload: TareaPayload = {
      titulo: titulo.trim(),
      descripcion: descripcion.trim() || null,
      fecha,
      fechaLimite: fechaLimite || null,
      prioridad,
      avance,
      asignadoAId
    };
    onGuardar(payload);
  }

  return (
    <Modal titulo={esNueva ? "Nueva tarea" : "Editar tarea"} descripcion={tarea ? `Asignada por ${tarea.creadoPorNombre}` : undefined} onClose={onClose} anchoClassName="max-w-xl">
      <form onSubmit={enviar} className="mt-4 space-y-4">
        <label className="block text-sm">
          <span className="mb-1 block font-semibold">Tarea</span>
          <input
            autoFocus
            required
            maxLength={300}
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            disabled={soloReporte}
            placeholder="¿Qué hay que hacer?"
            className={inputTarea}
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-semibold">Detalle <span className="font-normal text-[var(--color-on-surface-variant)]">(opcional)</span></span>
          <textarea
            rows={3}
            maxLength={2000}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            disabled={soloReporte}
            className={inputTarea}
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-semibold">Empieza el</span>
            <input type="date" required value={fecha} onChange={(e) => setFecha(e.target.value)} className={inputTarea} />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-semibold">
              Debe terminar el <span className="font-normal text-[var(--color-on-surface-variant)]">(opcional)</span>
            </span>
            <input type="date" min={fecha} value={fechaLimite} onChange={(e) => setFechaLimite(e.target.value)} disabled={soloReporte} className={inputTarea} />
          </label>
        </div>
        <p className="-mt-2 text-xs text-[var(--color-on-surface-variant)]">
          Si dura varios días, pon la fecha de término: aparecerá cada día en el parte. Las horas trabajadas se anotan al reportar el avance de cada día.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="text-sm">
            <span className="mb-1 block font-semibold">Prioridad</span>
            <div className="flex gap-2">
              {(["BAJA", "MEDIA", "ALTA"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  disabled={soloReporte}
                  onClick={() => setPrioridad(p)}
                  className={`flex-1 rounded-lg border px-2 py-2 text-xs font-bold transition disabled:opacity-60 ${
                    prioridad === p ? "text-[var(--color-on-primary)]" : "border-[var(--color-border-soft)] bg-[var(--color-surface-container-highest)] text-[var(--color-on-surface-variant)]"
                  }`}
                  style={prioridad === p ? { background: PRIORIDAD_META[p].color, borderColor: PRIORIDAD_META[p].color } : undefined}
                >
                  {PRIORIDAD_META[p].label}
                </button>
              ))}
            </div>
          </div>

          {puedeElegirResponsable ? (
            <label className="block text-sm">
              <span className="mb-1 block font-semibold">¿Quién hará la tarea?</span>
              <select value={asignadoAId} onChange={(e) => setAsignadoAId(Number(e.target.value))} className={inputTarea}>
                {asignables.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nombre}
                    {u.areaNombre ? ` — ${u.areaNombre}` : ""}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>

        <div className="text-sm">
          <div className="mb-1 flex items-center justify-between">
            <span className="font-semibold">Avance</span>
            <strong className="tabular-nums">{avance}%</strong>
          </div>
          <input type="range" min={0} max={100} step={5} value={avance} onChange={(e) => setAvance(Number(e.target.value))} className="w-full accent-[var(--color-primary)]" />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="rounded-lg border border-[var(--color-border-soft)] px-4 py-2 text-sm font-semibold hover:bg-[var(--color-surface-container-highest)]">
            Cancelar
          </button>
          <button
            type="submit"
            disabled={guardando || !titulo.trim()}
            className="rounded-lg bg-[var(--color-primary)] px-5 py-2 text-sm font-bold text-[var(--color-on-primary)] transition hover:opacity-90 disabled:opacity-50"
          >
            {guardando ? "Guardando..." : esNueva ? "Agregar tarea" : "Guardar cambios"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
