import { useMemo, useState, type FormEvent } from "react";
import { Link2 } from "lucide-react";
import { Modal } from "@/shared/ui/Modal";
import { inputTarea } from "@/features/tareas/components/TareaModal";
import { PersonasSelector } from "@/features/actividadesExtra/components/PersonasSelector";
import { TIPO_META, TIPOS, minutosActividad, textoDuracion } from "@/features/actividadesExtra/lib/actividadesUi";
import type { Actividad, ActividadPayload, ContextoActividades, Personas, TipoActividad } from "@/features/actividadesExtra/model/actividadesExtra.schema";

export interface ValoresIniciales {
  titulo?: string;
  fecha?: string;
  horaInicio?: string;
  horaFin?: string;
  tareaId?: number;
}

interface Props {
  // null = actividad nueva
  actividad: Actividad | null;
  inicial?: ValoresIniciales;
  contexto: ContextoActividades;
  personas: Personas["personas"];
  areas: { id: number; nombre: string }[];
  guardando: boolean;
  onGuardar: (payload: ActividadPayload) => void;
  onClose: () => void;
}

const etiqueta = "mb-1 block text-sm font-semibold";
const ayuda = "font-normal text-[var(--color-on-surface-variant)]";

export function ActividadFormModal({ actividad, inicial, contexto, personas, areas, guardando, onGuardar, onClose }: Props) {
  const esNueva = actividad === null;
  const [tipo, setTipo] = useState<TipoActividad>(actividad?.tipo ?? "FUERA_DE_HORARIO");
  const [titulo, setTitulo] = useState(actividad?.titulo ?? inicial?.titulo ?? "");
  const [fecha, setFecha] = useState(actividad?.fecha ?? inicial?.fecha ?? contexto.hoy);
  const [horaInicio, setHoraInicio] = useState(actividad?.horaInicio ?? inicial?.horaInicio ?? "18:00");
  const [horaFin, setHoraFin] = useState(actividad?.horaFin ?? inicial?.horaFin ?? "22:00");
  const [lugar, setLugar] = useState(actividad?.lugar ?? "");
  const [motivo, setMotivo] = useState(actividad?.motivo ?? "");
  const [autorizadoPor, setAutorizadoPor] = useState(actividad?.autorizadoPor ?? "");
  const [descripcion, setDescripcion] = useState(actividad?.descripcion ?? "");
  const [areaId, setAreaId] = useState<number | null>(actividad ? actividad.areaId : contexto.usuario.areaId);
  const [participantes, setParticipantes] = useState<number[]>(actividad?.participantes.map((p) => p.id) ?? []);
  const [yaRealizada, setYaRealizada] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tareaId = actividad?.tareaId ?? inicial?.tareaId ?? null;

  const duracion = useMemo(() => (horaInicio && horaFin && horaInicio !== horaFin ? textoDuracion(minutosActividad(horaInicio, horaFin)) : ""), [horaInicio, horaFin]);
  const areaElegida = areas.find((a) => a.id === areaId);
  const puedeYaRealizada = esNueva && fecha <= contexto.hoy;

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (!titulo.trim()) return setError("Escriba qué se va a hacer.");
    if (!horaInicio || !horaFin) return setError("Indique la hora de inicio y la de fin.");
    if (horaInicio === horaFin) return setError("La hora final debe ser distinta de la inicial.");
    if (participantes.length === 0) return setError("Agregue al menos a una persona.");
    setError(null);
    onGuardar({
      tipo,
      titulo: titulo.trim(),
      descripcion: descripcion.trim() || null,
      lugar: lugar.trim() || null,
      motivo: motivo.trim() || null,
      autorizadoPor: autorizadoPor.trim() || null,
      fecha,
      horaInicio,
      horaFin,
      areaId,
      tareaId,
      participantes,
      ...(puedeYaRealizada && yaRealizada ? { yaRealizada: true } : {})
    });
  }

  return (
    <Modal
      titulo={esNueva ? "Nueva actividad extra" : "Editar actividad extra"}
      descripcion="Trabajo fuera del horario laboral. Seguridad se entera al instante."
      onClose={onClose}
      anchoClassName="max-w-2xl"
    >
      <form onSubmit={enviar} className="mt-4 space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_220px]">
          <label className="block text-sm">
            <span className={etiqueta}>¿Qué se va a hacer?</span>
            <input autoFocus required maxLength={200} value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej.: Carguío de camión de mineral" className={inputTarea} />
          </label>
          <label className="block text-sm">
            <span className={etiqueta}>Tipo</span>
            <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoActividad)} className={inputTarea}>
              {TIPOS.map((t) => (
                <option key={t} value={t}>
                  {TIPO_META[t].label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {tareaId ? (
          <p className="flex items-center gap-2 rounded-lg bg-[var(--color-primary)]/10 px-3 py-2 text-xs text-[var(--color-primary)]">
            <Link2 size={14} /> Relacionada con la tarea del parte diario{actividad?.tareaTitulo ? `: ${actividad.tareaTitulo}` : inicial?.titulo ? `: ${inicial.titulo}` : ""}.
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block text-sm">
            <span className={etiqueta}>Día</span>
            <input type="date" required value={fecha} onChange={(e) => setFecha(e.target.value)} className={inputTarea} />
          </label>
          <label className="block text-sm">
            <span className={etiqueta}>Desde</span>
            <input type="time" required value={horaInicio} onChange={(e) => setHoraInicio(e.target.value)} className={inputTarea} />
          </label>
          <label className="block text-sm">
            <span className={etiqueta}>Hasta</span>
            <input type="time" required value={horaFin} onChange={(e) => setHoraFin(e.target.value)} className={inputTarea} />
          </label>
        </div>
        {duracion ? (
          <p className="-mt-2 text-xs text-[var(--color-on-surface-variant)]">
            Dura {duracion}
            {horaFin < horaInicio ? " y termina al día siguiente" : ""}.
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className={etiqueta}>
              Lugar <span className={ayuda}>(opcional)</span>
            </span>
            <input maxLength={200} value={lugar} onChange={(e) => setLugar(e.target.value)} placeholder="Ej.: Patio de acopio" className={inputTarea} />
          </label>
          <label className="block text-sm">
            <span className={etiqueta}>Área</span>
            <select value={areaId ?? ""} onChange={(e) => setAreaId(e.target.value ? Number(e.target.value) : null)} className={inputTarea}>
              <option value="">Sin área</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className={etiqueta}>
              ¿Por qué fuera de horario? <span className={ayuda}>(opcional)</span>
            </span>
            <textarea rows={2} maxLength={1000} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: El camión llegó tarde" className={inputTarea} />
          </label>
          <label className="block text-sm">
            <span className={etiqueta}>
              Autorizado por <span className={ayuda}>(opcional)</span>
            </span>
            <input maxLength={200} value={autorizadoPor} onChange={(e) => setAutorizadoPor(e.target.value)} placeholder="Ej.: Superintendente" className={inputTarea} />
          </label>
        </div>

        <label className="block text-sm">
          <span className={etiqueta}>
            Detalle <span className={ayuda}>(opcional)</span>
          </span>
          <textarea rows={2} maxLength={2000} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} className={inputTarea} />
        </label>

        <div className="text-sm">
          <span className={etiqueta}>
            Personas que participan <span className={ayuda}>({participantes.length})</span>
          </span>
          <PersonasSelector personas={personas} value={participantes} onChange={setParticipantes} areaId={areaId} areaNombre={areaElegida?.nombre ?? null} />
        </div>

        {puedeYaRealizada ? (
          <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] px-3 py-2.5 text-sm">
            <input type="checkbox" checked={yaRealizada} onChange={(e) => setYaRealizada(e.target.checked)} className="mt-0.5 accent-[var(--color-primary)]" />
            <span>
              <strong>Ya se realizó</strong>
              <span className="block text-xs text-[var(--color-on-surface-variant)]">Se guarda como realizada, con estas horas y con todos los anotados como asistentes.</span>
            </span>
          </label>
        ) : null}

        {error ? <p role="alert" className="rounded-lg bg-[var(--color-error)]/12 px-3 py-2 text-sm font-semibold text-[var(--color-error)]">{error}</p> : null}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="rounded-lg border border-[var(--color-border-soft)] px-4 py-2 text-sm font-semibold hover:bg-[var(--color-surface-container-highest)]">
            Cancelar
          </button>
          <button type="submit" disabled={guardando} className="rounded-lg bg-[var(--color-primary)] px-5 py-2 text-sm font-bold text-[var(--color-on-primary)] transition hover:opacity-90 disabled:opacity-50">
            {guardando ? "Guardando..." : esNueva ? (yaRealizada ? "Registrar realizada" : "Avisar actividad") : "Guardar cambios"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
