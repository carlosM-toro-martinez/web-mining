import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, CalendarClock, CloudOff, Eye, Plus, Search, Trash2, Users } from "lucide-react";
import { normalizeApiError } from "@/shared/api/core/apiError";
import { useToast } from "@/shared/ui/toast/ToastProvider";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useEstadoConexion } from "@/shared/lib/conexion";
import { useAreasQuery } from "@/features/tareas/hooks/useTareas";
import { inputTarea } from "@/features/tareas/components/TareaModal";
import { fechaCorta, finMes, inicioMes, inicioSemana, sumarDias } from "@/features/tareas/lib/tareasUi";
import {
  useActividadesContextoQuery,
  useActividadesQuery,
  useActualizarActividadMutation,
  usePersonasQuery
} from "@/features/actividadesExtra/hooks/useActividadesExtra";
import { crearOGuardar, descartarPendiente, sincronizarActividades, useColaActividades } from "@/features/actividadesExtra/offline/actividadesOffline";
import { ActividadFormModal, type ValoresIniciales } from "@/features/actividadesExtra/components/ActividadFormModal";
import { ActividadDetalleModal } from "@/features/actividadesExtra/components/ActividadDetalleModal";
import { ESTADO_ACTIVIDAD_META, TIPO_META, rangoHoras } from "@/features/actividadesExtra/lib/actividadesUi";
import type { Actividad, ActividadPayload, EstadoActividad } from "@/features/actividadesExtra/model/actividadesExtra.schema";

const card = "rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)]";
const mensajeError = (e: unknown, porDefecto: string) => normalizeApiError(e).message || porDefecto;
const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
function tituloDia(fecha: string, hoy: string) {
  if (fecha === hoy) return "Hoy";
  if (fecha === sumarDias(hoy, 1)) return "Mañana";
  if (fecha === sumarDias(hoy, -1)) return "Ayer";
  const dia = DIAS[new Date(`${fecha}T00:00:00.000Z`).getUTCDay()] ?? "";
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)} ${fechaCorta(fecha)}`;
}

function Chip({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span className="rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}>
      {children}
    </span>
  );
}

export function ActividadesExtraPage() {
  const { showError, showSuccess } = useToast();
  const { user } = useAuth();
  const enLinea = useEstadoConexion() === "en_linea";
  const [params, setParams] = useSearchParams();
  const contexto = useActividadesContextoQuery();
  const ctx = contexto.data;
  const hoy = ctx?.hoy ?? "";

  // Rango y filtros
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [estado, setEstado] = useState<EstadoActividad | "">("");
  const [areaId, setAreaId] = useState("");
  const [busqueda, setBusqueda] = useState("");
  useEffect(() => {
    if (hoy && !desde) {
      setDesde(sumarDias(hoy, -7));
      setHasta(sumarDias(hoy, 30));
    }
  }, [hoy, desde]);

  const consulta = useActividadesQuery(
    { desde, hasta, ...(estado ? { estado } : {}), ...(areaId ? { areaId: Number(areaId) } : {}) },
    Boolean(desde && hasta)
  );
  const areas = useAreasQuery(Boolean(ctx));
  const personas = usePersonasQuery(Boolean(ctx?.puedeRegistrar));
  const cola = useColaActividades(user?.id ?? null);
  const actualizar = useActualizarActividadMutation();

  // Ventanas: detalle (?actividad=ID) y formulario (nueva o edición)
  const abiertaId = params.get("actividad") ? Number(params.get("actividad")) : null;
  const [form, setForm] = useState<{ actividad: Actividad | null; inicial?: ValoresIniciales } | null>(null);
  const [guardando, setGuardando] = useState(false);

  // Llegar desde el parte diario con la tarea ya cargada
  useEffect(() => {
    if (params.get("nueva") && ctx?.puedeRegistrar) {
      const tarea = Number(params.get("tarea"));
      setForm({
        actividad: null,
        inicial: {
          ...(params.get("titulo") ? { titulo: params.get("titulo") as string } : {}),
          ...(params.get("fecha") ? { fecha: params.get("fecha") as string } : {}),
          ...(params.get("desde") ? { horaInicio: params.get("desde") as string } : {}),
          ...(params.get("hasta") ? { horaFin: params.get("hasta") as string } : {}),
          ...(tarea > 0 ? { tareaId: tarea } : {})
        }
      });
      const limpio = new URLSearchParams(params);
      ["nueva", "titulo", "fecha", "desde", "hasta", "tarea"].forEach((k) => limpio.delete(k));
      setParams(limpio, { replace: true });
    }
  }, [params, ctx?.puedeRegistrar, setParams]);

  const items = useMemo(() => {
    const q = normalizar(busqueda.trim());
    const lista = consulta.data ?? [];
    if (!q) return lista;
    return lista.filter((a) => normalizar(`${a.titulo} ${a.lugar ?? ""} ${a.areaNombre ?? ""} ${a.creadoPorNombre} ${a.participantes.map((p) => p.nombre).join(" ")}`).includes(q));
  }, [consulta.data, busqueda]);

  const porDia = useMemo(() => {
    const mapa = new Map<string, Actividad[]>();
    for (const a of items) mapa.set(a.fecha, [...(mapa.get(a.fecha) ?? []), a]);
    return [...mapa.entries()];
  }, [items]);

  const resumen = useMemo(() => {
    const lista = consulta.data ?? [];
    return {
      hoy: lista.filter((a) => a.fecha === hoy && a.estado !== "CANCELADA").length,
      proximas: lista.filter((a) => a.fecha > hoy && a.estado === "PROGRAMADA").length,
      realizadas: lista.filter((a) => a.estado === "REALIZADA").length,
      sinVer: lista.filter((a) => a.estado !== "CANCELADA" && !a.seguimiento.some((s) => s.tipo === "VISTO" && s.userId === user?.id)).length
    };
  }, [consulta.data, hoy, user?.id]);

  function abrir(id: number | null) {
    const nuevo = new URLSearchParams(params);
    if (id) nuevo.set("actividad", String(id));
    else nuevo.delete("actividad");
    setParams(nuevo, { replace: true });
  }

  function rango(d: string, h: string) {
    setDesde(d);
    setHasta(h);
  }

  async function guardar(payload: ActividadPayload) {
    const editando = form?.actividad ?? null;
    if (editando) {
      const { yaRealizada: _yaRealizada, clienteId: _clienteId, ...cambios } = payload;
      actualizar.mutate(
        { id: editando.id, ...cambios },
        {
          onSuccess: () => {
            showSuccess("Cambios guardados. Se avisó a los interesados.");
            setForm(null);
          },
          onError: (e) => showError(mensajeError(e, "No se pudo guardar la actividad."))
        }
      );
      return;
    }
    setGuardando(true);
    try {
      const r = await crearOGuardar(payload);
      if (r === "enviado") showSuccess(payload.yaRealizada ? "Actividad registrada." : "Actividad registrada. Seguridad ya lo sabe.");
      else showSuccess("Sin internet: la actividad quedó guardada en tu teléfono y se enviará sola al volver la señal.");
      setForm(null);
    } catch (e) {
      showError(mensajeError(e, "No se pudo registrar la actividad."));
    } finally {
      setGuardando(false);
    }
  }

  if (contexto.isError) {
    return <div className={`${card} p-6 text-sm text-[var(--color-error)]`}>{mensajeError(contexto.error, "No se pudo cargar las actividades extra.")}</div>;
  }
  if (!ctx) return <p className="p-8 text-center text-sm text-[var(--color-on-surface-variant)]">Cargando...</p>;

  const verAreas = ctx.puedeVerTodas || ctx.esJefe;
  const filtrosActivos = Boolean(estado || areaId || busqueda.trim());

  return (
    <section className="space-y-5 text-[var(--color-on-surface)]">
      <header className={`${card} p-5`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-[var(--color-primary)]/14 p-2.5 text-[var(--color-primary)]">
              <CalendarClock size={22} />
            </div>
            <div>
              <h1 className="font-headline text-2xl font-extrabold sm:text-3xl">Actividades extra</h1>
              <p className="mt-1 max-w-2xl text-sm text-[var(--color-on-surface-variant)]">
                Trabajo fuera del horario laboral: se avisa antes, se confirma después y Seguridad lo sabe al instante.
              </p>
            </div>
          </div>
          {ctx.puedeRegistrar ? (
            <button type="button" onClick={() => setForm({ actividad: null })} className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-[var(--color-on-primary)] transition hover:opacity-90">
              <Plus size={16} /> Nueva actividad
            </button>
          ) : null}
        </div>

        <div className="mt-5 flex flex-wrap items-end gap-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { t: "Próximos 30 días", d: sumarDias(hoy, -7), h: sumarDias(hoy, 30) },
              { t: "Hoy", d: hoy, h: hoy },
              { t: "Esta semana", d: inicioSemana(hoy), h: sumarDias(inicioSemana(hoy), 6) },
              { t: "Este mes", d: inicioMes(hoy), h: finMes(hoy) }
            ].map((r) => (
              <button
                key={r.t}
                type="button"
                onClick={() => rango(r.d, r.h)}
                className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${desde === r.d && hasta === r.h ? "border-[var(--color-primary)] bg-[var(--color-primary)]/14 text-[var(--color-primary)]" : "border-[var(--color-border-soft)] hover:bg-[var(--color-surface-container-highest)]"}`}
              >
                {r.t}
              </button>
            ))}
          </div>
          <label className="text-sm">
            <span className="mb-1 block text-xs font-semibold text-[var(--color-on-surface-variant)]">Desde</span>
            <input type="date" value={desde} onChange={(e) => e.target.value && setDesde(e.target.value)} className={`${inputTarea} w-auto`} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-xs font-semibold text-[var(--color-on-surface-variant)]">Hasta</span>
            <input type="date" value={hasta} min={desde} onChange={(e) => e.target.value && setHasta(e.target.value)} className={`${inputTarea} w-auto`} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-xs font-semibold text-[var(--color-on-surface-variant)]">Estado</span>
            <select value={estado} onChange={(e) => setEstado(e.target.value as EstadoActividad | "")} className={`${inputTarea} w-auto`}>
              <option value="">Todos</option>
              {(Object.keys(ESTADO_ACTIVIDAD_META) as EstadoActividad[]).map((e) => (
                <option key={e} value={e}>
                  {ESTADO_ACTIVIDAD_META[e].label}
                </option>
              ))}
            </select>
          </label>
          {verAreas ? (
            <label className="text-sm">
              <span className="mb-1 block text-xs font-semibold text-[var(--color-on-surface-variant)]">Área</span>
              <select value={areaId} onChange={(e) => setAreaId(e.target.value)} className={`${inputTarea} w-auto`}>
                <option value="">Todas</option>
                {(areas.data ?? []).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nombre}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label className="min-w-[200px] flex-1 text-sm">
            <span className="mb-1 block text-xs font-semibold text-[var(--color-on-surface-variant)]">Buscar</span>
            <span className="relative block">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-on-surface-variant)]" />
              <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Actividad, lugar o persona..." className={`${inputTarea} pl-9`} />
            </span>
          </label>
        </div>
      </header>

      {/* Lo que se registró sin internet y aún no llegó */}
      {cola.length > 0 ? (
        <div className="space-y-2 rounded-xl border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/10 p-4">
          <p className="flex items-center gap-2 text-sm font-bold">
            <CloudOff size={16} className="text-[var(--color-warning)]" /> Por enviar ({cola.length})
            <span className="font-normal text-[var(--color-on-surface-variant)]">{enLinea ? "se envían solas" : "se enviarán al volver el internet"}</span>
          </p>
          <ul className="space-y-1.5">
            {cola.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-[var(--color-surface-container-low)] px-3 py-2 text-sm">
                <strong>{p.payload.titulo}</strong>
                <span className="tabular-nums text-[var(--color-on-surface-variant)]">
                  {fechaCorta(p.payload.fecha)} · {rangoHoras(p.payload.horaInicio, p.payload.horaFin)}
                </span>
                {p.error ? <span className="text-xs font-semibold text-[var(--color-error)]">No se pudo enviar: {p.error}</span> : null}
                <span className="ml-auto flex gap-1">
                  {p.error ? (
                    <button type="button" onClick={() => void sincronizarActividades()} className="rounded-lg px-2 py-1 text-xs font-semibold text-[var(--color-primary)] hover:bg-[var(--color-primary)]/10">
                      Reintentar
                    </button>
                  ) : null}
                  <button type="button" onClick={() => void descartarPendiente(p.id)} aria-label="Descartar" className="rounded-lg p-1.5 text-[var(--color-on-surface-variant)] hover:bg-[var(--color-error)]/12 hover:text-[var(--color-error)]">
                    <Trash2 size={15} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Resumen */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { t: "Hoy", v: resumen.hoy, c: "var(--color-primary)" },
          { t: "Próximas programadas", v: resumen.proximas, c: "var(--color-tertiary)" },
          { t: "Realizadas", v: resumen.realizadas, c: "var(--color-success)" },
          ...(ctx.puedeSeguimiento ? [{ t: "Sin marcar como vistas", v: resumen.sinVer, c: "var(--color-warning)" }] : [])
        ].map((k) => (
          <div key={k.t} className={`${card} px-4 py-3`}>
            <p className="text-xs font-semibold text-[var(--color-on-surface-variant)]">{k.t}</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums" style={{ color: k.c }}>
              {k.v}
            </p>
          </div>
        ))}
      </div>

      {/* Lista por día */}
      {consulta.isLoading ? (
        <p className="p-8 text-center text-sm text-[var(--color-on-surface-variant)]">Cargando actividades...</p>
      ) : consulta.isError ? (
        <div className={`${card} flex items-center gap-2 p-6 text-sm text-[var(--color-error)]`}>
          <AlertTriangle size={16} /> {enLinea ? mensajeError(consulta.error, "No se pudieron cargar las actividades.") : "Sin internet: no se puede consultar la lista ahora. Lo que registres se enviará al volver la señal."}
        </div>
      ) : porDia.length === 0 ? (
        <div className={`${card} px-5 py-14 text-center text-sm text-[var(--color-on-surface-variant)]`}>
          <CalendarClock size={32} className="mx-auto mb-3 opacity-50" />
          {filtrosActivos ? "No hay actividades con esos filtros." : "No hay actividades extra en estas fechas."}
        </div>
      ) : (
        <div className="space-y-4">
          {porDia.map(([fecha, lista]) => (
            <article key={fecha} className={card}>
              <h2 className="border-b border-[var(--color-border-soft)] px-5 py-2.5 text-sm font-bold">
                {tituloDia(fecha, hoy)} <span className="font-normal text-[var(--color-on-surface-variant)]">· {lista.length} {lista.length === 1 ? "actividad" : "actividades"}</span>
              </h2>
              <ul className="divide-y divide-[var(--color-border-soft)]">
                {lista.map((a) => {
                  const est = ESTADO_ACTIVIDAD_META[a.estado];
                  const tipo = TIPO_META[a.tipo];
                  const vista = a.seguimiento.some((s) => s.tipo === "VISTO");
                  const mensajes = a.seguimiento.filter((s) => s.tipo === "MENSAJE").length;
                  return (
                    <li key={a.id}>
                      <button type="button" onClick={() => abrir(a.id)} className={`grid w-full grid-cols-1 items-center gap-x-4 gap-y-1 px-5 py-3 text-left transition hover:bg-[var(--color-surface-container-high)] lg:grid-cols-[150px_minmax(0,1fr)_170px_150px_110px] ${a.estado === "CANCELADA" ? "opacity-60" : ""}`}>
                        <span className="text-sm font-semibold tabular-nums">{rangoHoras(a.horaInicio, a.horaFin)}</span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-bold">{a.titulo}</span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--color-on-surface-variant)]">
                            <span style={{ color: tipo.color }} className="font-semibold">{tipo.label}</span>
                            {a.lugar ? <span>· {a.lugar}</span> : null}
                            {vista ? (
                              <span className="inline-flex items-center gap-1 text-[var(--color-success)]">
                                <Eye size={12} /> Vista
                              </span>
                            ) : null}
                            {mensajes > 0 ? <span>· {mensajes} {mensajes === 1 ? "mensaje" : "mensajes"}</span> : null}
                          </span>
                        </span>
                        <span className="truncate text-sm text-[var(--color-on-surface-variant)]">{a.areaNombre ?? "Sin área"}</span>
                        <span className="inline-flex items-center gap-1.5 text-sm text-[var(--color-on-surface-variant)]">
                          <Users size={14} />
                          {a.estado === "REALIZADA" ? `${a.participantes.filter((p) => p.asistio).length} de ${a.participantes.length}` : a.participantes.length}
                        </span>
                        <span>
                          <Chip color={est.color}>{est.label}</Chip>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </article>
          ))}
        </div>
      )}

      {abiertaId ? (
        <ActividadDetalleModal
          id={abiertaId}
          {...(consulta.data?.find((a) => a.id === abiertaId) ? { inicial: consulta.data.find((a) => a.id === abiertaId) as Actividad } : {})}
          personas={personas.data?.personas ?? []}
          onEditar={(actividad) => {
            abrir(null);
            setForm({ actividad });
          }}
          onClose={() => abrir(null)}
        />
      ) : null}

      {form ? (
        <ActividadFormModal
          actividad={form.actividad}
          {...(form.inicial ? { inicial: form.inicial } : {})}
          contexto={ctx}
          personas={personas.data?.personas ?? []}
          areas={areas.data ?? []}
          guardando={guardando || actualizar.isPending}
          onGuardar={(p) => void guardar(p)}
          onClose={() => setForm(null)}
        />
      ) : null}
    </section>
  );
}
