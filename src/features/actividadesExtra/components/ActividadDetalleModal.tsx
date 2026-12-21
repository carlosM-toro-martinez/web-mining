import { useMemo, useState } from "react";
import { Check, CheckCircle2, Clock, Eye, MapPin, Pencil, Send, ShieldCheck, UserCheck, UserX, XCircle } from "lucide-react";
import { Modal } from "@/shared/ui/Modal";
import { normalizeApiError } from "@/shared/api/core/apiError";
import { useToast } from "@/shared/ui/toast/ToastProvider";
import { useAuth } from "@/features/auth/context/AuthContext";
import { inputTarea } from "@/features/tareas/components/TareaModal";
import { fechaLarga } from "@/features/tareas/lib/tareasUi";
import { PersonasSelector } from "@/features/actividadesExtra/components/PersonasSelector";
import { ESTADO_ACTIVIDAD_META, TIPO_META, minutosActividad, rangoHoras, textoDuracion } from "@/features/actividadesExtra/lib/actividadesUi";
import {
  useActividadQuery,
  useCancelarActividadMutation,
  useConfirmarActividadMutation,
  useSeguimientoMutation
} from "@/features/actividadesExtra/hooks/useActividadesExtra";
import type { Actividad, Personas } from "@/features/actividadesExtra/model/actividadesExtra.schema";

const cuando = (iso: string) =>
  new Date(iso).toLocaleString("es-BO", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });

const mensajeError = (e: unknown, porDefecto: string) => normalizeApiError(e).message || porDefecto;

interface Props {
  id: number;
  // Lo que ya se tenía en la lista, para mostrar algo mientras llega la versión al día
  inicial?: Actividad;
  personas: Personas["personas"];
  onEditar: (actividad: Actividad) => void;
  onClose: () => void;
}

type Modo = "ver" | "confirmar" | "cancelar";

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-bold uppercase tracking-wide text-[var(--color-on-surface-variant)]">{etiqueta}</dt>
      <dd className="mt-0.5 text-sm">{children}</dd>
    </div>
  );
}

export function ActividadDetalleModal({ id, inicial, personas, onEditar, onClose }: Props) {
  const consulta = useActividadQuery(id, inicial);
  const act = consulta.data;
  const [modo, setModo] = useState<Modo>("ver");

  if (!act) {
    return (
      <Modal titulo="Actividad extra" onClose={onClose}>
        <p className="py-8 text-center text-sm text-[var(--color-on-surface-variant)]">
          {consulta.isError ? mensajeError(consulta.error, "No se pudo abrir la actividad.") : "Cargando..."}
        </p>
      </Modal>
    );
  }

  const tipo = TIPO_META[act.tipo];
  const estado = ESTADO_ACTIVIDAD_META[act.estado];
  const minutos = minutosActividad(act.horaInicio, act.horaFin);

  return (
    <Modal titulo={act.titulo} descripcion={`${fechaLarga(act.fecha)} · ${rangoHoras(act.horaInicio, act.horaFin)}`} onClose={onClose} anchoClassName="max-w-3xl">
      <div className="mt-3 space-y-5 text-[var(--color-on-surface)]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full px-2.5 py-1 text-xs font-bold" style={{ color: estado.color, background: `color-mix(in srgb, ${estado.color} 14%, transparent)` }}>
            {estado.label}
          </span>
          <span className="rounded-full px-2.5 py-1 text-xs font-bold" style={{ color: tipo.color, background: `color-mix(in srgb, ${tipo.color} 14%, transparent)` }}>
            {tipo.label}
          </span>
          <span className="text-xs text-[var(--color-on-surface-variant)]">Dura {textoDuracion(minutos)}</span>
          {act.puedeEditar ? (
            <button type="button" onClick={() => onEditar(act)} className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border-soft)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--color-surface-container-highest)]">
              <Pencil size={13} /> Editar
            </button>
          ) : null}
        </div>

        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
          <Dato etiqueta="Área">{act.areaNombre ?? "Sin área"}</Dato>
          <Dato etiqueta="Lugar">
            {act.lugar ? (
              <span className="inline-flex items-center gap-1">
                <MapPin size={13} /> {act.lugar}
              </span>
            ) : (
              "—"
            )}
          </Dato>
          <Dato etiqueta="Registrada por">
            {act.creadoPorNombre} <span className="text-xs text-[var(--color-on-surface-variant)]">· {cuando(act.createdAt)}</span>
          </Dato>
          <Dato etiqueta="Autorizada por">{act.autorizadoPor ?? "—"}</Dato>
          {act.motivo ? <Dato etiqueta="Por qué fuera de horario">{act.motivo}</Dato> : null}
          {act.tareaTitulo ? <Dato etiqueta="Tarea relacionada">{act.tareaTitulo}</Dato> : null}
          {act.descripcion ? (
            <div className="sm:col-span-2">
              <Dato etiqueta="Detalle">{act.descripcion}</Dato>
            </div>
          ) : null}
        </dl>

        {act.estado === "REALIZADA" ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-[var(--color-success)]/10 px-3 py-2.5 text-sm">
            <CheckCircle2 size={16} className="text-[var(--color-success)]" />
            <span>
              Horas reales: <strong>{act.horaInicioReal && act.horaFinReal ? rangoHoras(act.horaInicioReal, act.horaFinReal) : "—"}</strong>
            </span>
            {act.cierre ? <span className="text-[var(--color-on-surface-variant)]">“{act.cierre}”</span> : null}
          </div>
        ) : null}
        {act.estado === "CANCELADA" ? (
          <div className="flex items-center gap-2 rounded-lg bg-[var(--color-on-surface-variant)]/10 px-3 py-2.5 text-sm">
            <XCircle size={16} />
            <span>Cancelada{act.cierre ? `: ${act.cierre}` : "."}</span>
          </div>
        ) : null}

        <section>
          <h3 className="mb-2 text-sm font-bold">
            Personas ({act.participantes.length})
            {act.estado === "REALIZADA" ? (
              <span className="ml-2 font-normal text-[var(--color-on-surface-variant)]">asistieron {act.participantes.filter((p) => p.asistio).length}</span>
            ) : null}
          </h3>
          <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {act.participantes.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--color-surface-container-high)] px-3 py-2 text-sm">
                <span className="min-w-0 truncate font-semibold">{p.nombre}</span>
                <span className="flex shrink-0 items-center gap-2 text-xs text-[var(--color-on-surface-variant)]">
                  {p.areaNombre ?? ""}
                  {p.asistio === true ? <UserCheck size={15} className="text-[var(--color-success)]" aria-label="Asistió" /> : null}
                  {p.asistio === false ? <UserX size={15} className="text-[var(--color-error)]" aria-label="No asistió" /> : null}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {modo === "confirmar" ? <ConfirmarForm act={act} personas={personas} onListo={() => setModo("ver")} onVolver={() => setModo("ver")} /> : null}
        {modo === "cancelar" ? <CancelarForm act={act} onListo={() => setModo("ver")} onVolver={() => setModo("ver")} /> : null}

        {modo === "ver" && (act.puedeConfirmar || act.puedeCancelar) ? (
          <div className="flex flex-wrap gap-2">
            {act.puedeConfirmar ? (
              <button type="button" onClick={() => setModo("confirmar")} className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-success)] px-4 py-2 text-sm font-bold text-white hover:opacity-90">
                <Check size={16} /> Confirmar que se realizó
              </button>
            ) : null}
            {act.puedeCancelar ? (
              <button type="button" onClick={() => setModo("cancelar")} className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border-soft)] px-4 py-2 text-sm font-semibold hover:bg-[var(--color-surface-container-highest)]">
                <XCircle size={16} /> Cancelar actividad
              </button>
            ) : null}
          </div>
        ) : null}
        {modo === "ver" && act.estado === "PROGRAMADA" && !act.puedeConfirmar && act.puedeEditar ? (
          <p className="flex items-center gap-1.5 text-xs text-[var(--color-on-surface-variant)]">
            <Clock size={13} /> Se podrá confirmar a partir del día de la actividad.
          </p>
        ) : null}

        <Seguimiento act={act} />
      </div>
    </Modal>
  );
}

// ── Confirmar que se realizó ─────────────────────────────────────────────────
function ConfirmarForm({ act, personas, onListo, onVolver }: { act: Actividad; personas: Personas["personas"]; onListo: () => void; onVolver: () => void }) {
  const { showError, showSuccess } = useToast();
  const confirmar = useConfirmarActividadMutation();
  const [inicio, setInicio] = useState(act.horaInicio);
  const [fin, setFin] = useState(act.horaFin);
  const [fueron, setFueron] = useState<Set<number>>(new Set(act.participantes.map((p) => p.id)));
  const [extras, setExtras] = useState<number[]>([]);
  const [cierre, setCierre] = useState("");
  const anotados = act.participantes.map((p) => p.id);

  function alternar(id: number) {
    setFueron((previo) => {
      const nuevo = new Set(previo);
      if (nuevo.has(id)) nuevo.delete(id);
      else nuevo.add(id);
      return nuevo;
    });
  }

  function enviar() {
    if (inicio === fin) return showError("La hora final debe ser distinta de la inicial.");
    confirmar.mutate(
      { id: act.id, horaInicioReal: inicio, horaFinReal: fin, asistentes: [...fueron, ...extras], cierre: cierre.trim() || null },
      {
        onSuccess: () => {
          showSuccess("Actividad confirmada. Seguridad ya lo sabe.");
          onListo();
        },
        onError: (e) => showError(mensajeError(e, "No se pudo confirmar la actividad."))
      }
    );
  }

  return (
    <section className="space-y-3 rounded-xl border border-[var(--color-success)]/40 bg-[var(--color-success)]/6 p-4">
      <h3 className="text-sm font-bold">Confirmar lo que realmente pasó</h3>
      <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
        <label className="block text-sm">
          <span className="mb-1 block font-semibold">Empezó</span>
          <input type="time" value={inicio} onChange={(e) => setInicio(e.target.value)} className={inputTarea} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-semibold">Terminó</span>
          <input type="time" value={fin} onChange={(e) => setFin(e.target.value)} className={inputTarea} />
        </label>
      </div>
      <div>
        <span className="mb-1 block text-sm font-semibold">¿Quiénes estuvieron?</span>
        <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
          {act.participantes.map((p) => (
            <li key={p.id}>
              <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-[var(--color-surface-container-high)] px-3 py-2 text-sm">
                <input type="checkbox" checked={fueron.has(p.id)} onChange={() => alternar(p.id)} className="accent-[var(--color-success)]" />
                {p.nombre}
              </label>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <span className="mb-1 block text-sm font-semibold">
          ¿Fue alguien que no estaba anotado? <span className="font-normal text-[var(--color-on-surface-variant)]">(opcional)</span>
        </span>
        <PersonasSelector personas={personas} value={extras} onChange={setExtras} excluir={anotados} />
      </div>
      <label className="block text-sm">
        <span className="mb-1 block font-semibold">
          Nota <span className="font-normal text-[var(--color-on-surface-variant)]">(opcional)</span>
        </span>
        <input maxLength={1000} value={cierre} onChange={(e) => setCierre(e.target.value)} placeholder="Ej.: Terminó antes de lo previsto" className={inputTarea} />
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onVolver} className="rounded-lg border border-[var(--color-border-soft)] px-4 py-2 text-sm font-semibold hover:bg-[var(--color-surface-container-highest)]">
          Volver
        </button>
        <button type="button" onClick={enviar} disabled={confirmar.isPending} className="rounded-lg bg-[var(--color-success)] px-5 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50">
          {confirmar.isPending ? "Guardando..." : `Confirmar (${fueron.size + extras.length} ${fueron.size + extras.length === 1 ? "persona" : "personas"})`}
        </button>
      </div>
    </section>
  );
}

// ── Cancelar ─────────────────────────────────────────────────────────────────
function CancelarForm({ act, onListo, onVolver }: { act: Actividad; onListo: () => void; onVolver: () => void }) {
  const { showError, showSuccess } = useToast();
  const cancelar = useCancelarActividadMutation();
  const [motivo, setMotivo] = useState("");
  return (
    <section className="space-y-3 rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] p-4">
      <h3 className="text-sm font-bold">Cancelar la actividad</h3>
      <label className="block text-sm">
        <span className="mb-1 block font-semibold">
          Motivo <span className="font-normal text-[var(--color-on-surface-variant)]">(opcional)</span>
        </span>
        <input maxLength={1000} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: Ya no hace falta" className={inputTarea} />
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onVolver} className="rounded-lg border border-[var(--color-border-soft)] px-4 py-2 text-sm font-semibold hover:bg-[var(--color-surface-container-highest)]">
          Volver
        </button>
        <button
          type="button"
          disabled={cancelar.isPending}
          onClick={() =>
            cancelar.mutate(
              { id: act.id, motivo: motivo.trim() || null },
              {
                onSuccess: () => {
                  showSuccess("Actividad cancelada.");
                  onListo();
                },
                onError: (e) => showError(mensajeError(e, "No se pudo cancelar la actividad."))
              }
            )
          }
          className="rounded-lg bg-[var(--color-error)] px-5 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
        >
          {cancelar.isPending ? "Cancelando..." : "Sí, cancelar"}
        </button>
      </div>
    </section>
  );
}

// ── Seguimiento: visto y observaciones ───────────────────────────────────────
function Seguimiento({ act }: { act: Actividad }) {
  const { user } = useAuth();
  const { showError } = useToast();
  const seguimiento = useSeguimientoMutation();
  const [texto, setTexto] = useState("");
  const yoVi = act.seguimiento.some((s) => s.tipo === "VISTO" && s.userId === user?.id);
  const hilo = useMemo(() => act.seguimiento, [act.seguimiento]);

  if (hilo.length === 0 && !act.puedeVisto && !act.puedeMensaje) return null;

  function enviar() {
    const mensaje = texto.trim();
    if (!mensaje) return;
    seguimiento.mutate(
      { id: act.id, tipo: "MENSAJE", texto: mensaje },
      { onSuccess: () => setTexto(""), onError: (e) => showError(mensajeError(e, "No se pudo enviar el mensaje.")) }
    );
  }

  return (
    <section className="space-y-3 border-t border-[var(--color-border-soft)] pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-bold">
          <ShieldCheck size={16} className="text-[var(--color-primary)]" /> Seguimiento de Seguridad
        </h3>
        {act.puedeVisto ? (
          yoVi ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-success)]">
              <Eye size={14} /> Ya la marcaste como vista
            </span>
          ) : (
            <button
              type="button"
              disabled={seguimiento.isPending}
              onClick={() => seguimiento.mutate({ id: act.id, tipo: "VISTO" }, { onError: (e) => showError(mensajeError(e, "No se pudo marcar como vista.")) })}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3 py-1.5 text-xs font-bold text-[var(--color-on-primary)] hover:opacity-90 disabled:opacity-50"
            >
              <Eye size={14} /> Marcar como vista
            </button>
          )
        ) : null}
      </div>

      {hilo.length === 0 ? (
        <p className="text-xs text-[var(--color-on-surface-variant)]">Todavía nadie la marcó como vista ni dejó observaciones.</p>
      ) : (
        <ul className="space-y-2">
          {hilo.map((s) =>
            s.tipo === "VISTO" ? (
              <li key={s.id} className="flex items-center gap-2 text-xs text-[var(--color-on-surface-variant)]">
                <Eye size={13} className="text-[var(--color-success)]" /> Vista por <strong className="text-[var(--color-on-surface)]">{s.autorNombre}</strong> · {cuando(s.createdAt)}
              </li>
            ) : (
              <li key={s.id} className={`rounded-lg px-3 py-2 text-sm ${s.userId === user?.id ? "bg-[var(--color-primary)]/12" : "bg-[var(--color-surface-container-high)]"}`}>
                <div className="mb-0.5 flex items-center justify-between gap-2 text-xs text-[var(--color-on-surface-variant)]">
                  <strong className="text-[var(--color-on-surface)]">{s.autorNombre}</strong>
                  <span>{cuando(s.createdAt)}</span>
                </div>
                <p className="whitespace-pre-wrap">{s.texto}</p>
              </li>
            )
          )}
        </ul>
      )}

      {act.puedeMensaje ? (
        <div className="flex gap-2">
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && enviar()}
            maxLength={2000}
            placeholder="Escribe una observación o una respuesta..."
            aria-label="Mensaje"
            className={inputTarea}
          />
          <button type="button" onClick={enviar} disabled={seguimiento.isPending || !texto.trim()} aria-label="Enviar mensaje" className="rounded-lg bg-[var(--color-primary)] px-3 text-[var(--color-on-primary)] hover:opacity-90 disabled:opacity-50">
            <Send size={16} />
          </button>
        </div>
      ) : null}
    </section>
  );
}
