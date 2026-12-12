import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/context/AuthContext";
import * as api from "@/features/tareas/api/tareasApi";
import { esFaltaDeSenal } from "@/features/pedidosLocales/offline";
import { aplicarCola, escribirRespaldo, hoyBoliviaLocal, leerRespaldo, parteVacio, useColaParte } from "@/features/tareas/offline/parteOffline";
import type { ParteDiario, TareasContexto, PartesQuery, ReporteDiaPayload, ResumenQuery, TareaPayload, TareasQuery, TareaUpdatePayload } from "@/features/tareas/model/tareas.schema";

const keys = {
  all: ["tareas"] as const,
  contexto: (uid: number | null) => ["tareas", "contexto", uid] as const,
  equipo: () => ["tareas", "equipo"] as const,
  parte: (fecha: string, userId?: number) => ["tareas", "parte", fecha, userId ?? "yo"] as const,
  lista: (q: TareasQuery) => ["tareas", "lista", q] as const,
  resumen: (q: ResumenQuery) => ["tareas", "resumen", q] as const,
  organigrama: () => ["tareas", "organigrama"] as const,
  areas: () => ["tareas", "areas"] as const,
  usuariosAreas: () => ["tareas", "areas-usuarios"] as const
};

// Sin internet se usa lo último que se descargó (con el día de hoy tomado del teléfono)
async function conRespaldo<T>(clave: string, traer: () => Promise<T>, ajustar?: (v: T) => T): Promise<T> {
  try {
    const valor = await traer();
    await escribirRespaldo(clave, valor);
    return valor;
  } catch (error) {
    if (esFaltaDeSenal(error)) {
      const guardado = await leerRespaldo<T>(clave);
      if (guardado) return ajustar ? ajustar(guardado) : guardado;
    }
    throw error;
  }
}

export function useTareasContextoQuery() {
  const { user, isAuthenticated } = useAuth();
  const uid = user?.id ?? null;
  return useQuery({
    queryKey: keys.contexto(uid),
    queryFn: () =>
      conRespaldo(`contexto:${uid}`, async () => (await api.getContexto()).data, (c) => ({ ...c, hoy: hoyBoliviaLocal() })),
    enabled: isAuthenticated,
    staleTime: 60_000,
    retry: false
  });
}

export function useEquipoQuery() {
  return useQuery({ queryKey: keys.equipo(), queryFn: async () => (await api.getEquipo()).data, staleTime: 60_000 });
}

// El parte propio funciona sin internet: se guarda lo último visto y se le suman los cambios por enviar
export function useParteQuery(fecha: string, userId?: number) {
  const { user } = useAuth();
  const miId = user?.id ?? null;
  const propio = !userId;
  const cola = useColaParte(propio ? miId : null);
  const consulta = useQuery({
    queryKey: keys.parte(fecha, userId),
    enabled: Boolean(fecha),
    retry: propio ? false : 1,
    queryFn: async () => {
      if (!propio) return (await api.getParte(fecha, userId)).data;
      try {
        const parte = (await api.getParte(fecha, undefined)).data;
        await escribirRespaldo(`parte:${miId}:${fecha}`, parte);
        return parte;
      } catch (error) {
        if (!esFaltaDeSenal(error)) throw error;
        const guardado = await leerRespaldo<ParteDiario>(`parte:${miId}:${fecha}`);
        if (guardado) return guardado;
        const contexto = await leerRespaldo<TareasContexto>(`contexto:${miId}`);
        if (contexto) return parteVacio(contexto, fecha);
        throw error;
      }
    }
  });
  const data = useMemo(() => (propio && consulta.data ? aplicarCola(consulta.data, cola) : consulta.data), [propio, consulta.data, cola]);
  return { ...consulta, data };
}

export function useTareasQuery(query: TareasQuery, enabled = true) {
  return useQuery({ queryKey: keys.lista(query), queryFn: async () => (await api.getTareas(query)).data, enabled });
}

export function useResumenQuery(query: ResumenQuery, enabled = true) {
  return useQuery({ queryKey: keys.resumen(query), queryFn: async () => (await api.getResumen(query)).data, enabled });
}

export function useAreasQuery(enabled = true) {
  return useQuery({ queryKey: keys.areas(), queryFn: async () => (await api.getAreas()).data, enabled });
}

export function useUsuariosAreasQuery(enabled = true) {
  return useQuery({ queryKey: keys.usuariosAreas(), queryFn: async () => (await api.getUsuariosAreas()).data, enabled });
}

// Cualquier cambio en tareas/partes/áreas refresca todo lo de este módulo.
function useInvalidarTareas() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: keys.all });
}

export function useCrearTareaMutation() {
  const invalidar = useInvalidarTareas();
  return useMutation({ retry: false, mutationFn: (body: TareaPayload) => api.crearTarea(body), onSuccess: invalidar });
}

export function useActualizarTareaMutation() {
  const invalidar = useInvalidarTareas();
  return useMutation({
    retry: false,
    mutationFn: ({ id, body }: { id: number; body: TareaUpdatePayload }) => api.actualizarTarea(id, body),
    onSuccess: invalidar
  });
}

export function useReportarDiaMutation() {
  const invalidar = useInvalidarTareas();
  return useMutation({
    retry: false,
    mutationFn: ({ id, body }: { id: number; body: ReporteDiaPayload }) => api.reportarDia(id, body),
    onSuccess: invalidar
  });
}

export function useEliminarTareaMutation() {
  const invalidar = useInvalidarTareas();
  return useMutation({ retry: false, mutationFn: (id: number) => api.eliminarTarea(id), onSuccess: invalidar });
}

export function useArrastrarTareasMutation() {
  const invalidar = useInvalidarTareas();
  return useMutation({ retry: false, mutationFn: api.arrastrarTareas, onSuccess: invalidar });
}

export function useGuardarParteMutation() {
  const invalidar = useInvalidarTareas();
  return useMutation({ retry: false, mutationFn: api.guardarParte, onSuccess: invalidar });
}

export function useEntregarParteMutation() {
  const invalidar = useInvalidarTareas();
  return useMutation({ retry: false, mutationFn: api.entregarParte, onSuccess: invalidar });
}

export function useRevisarParteMutation() {
  const invalidar = useInvalidarTareas();
  return useMutation({ retry: false, mutationFn: api.revisarParte, onSuccess: invalidar });
}

export function useCrearAreaMutation() {
  const invalidar = useInvalidarTareas();
  return useMutation({ retry: false, mutationFn: api.crearArea, onSuccess: invalidar });
}

export function useActualizarAreaMutation() {
  const invalidar = useInvalidarTareas();
  return useMutation({
    retry: false,
    mutationFn: ({ id, body }: { id: number; body: { nombre?: string; codigo?: string; jefeId?: number | null; activo?: boolean } }) =>
      api.actualizarArea(id, body),
    onSuccess: invalidar
  });
}

export function useEliminarAreaMutation() {
  const invalidar = useInvalidarTareas();
  return useMutation({ retry: false, mutationFn: (id: number) => api.eliminarArea(id), onSuccess: invalidar });
}

export function useDefinirMiembrosMutation() {
  const invalidar = useInvalidarTareas();
  return useMutation({
    retry: false,
    mutationFn: ({ id, userIds }: { id: number; userIds: number[] }) => api.definirMiembros(id, userIds),
    onSuccess: invalidar
  });
}

export function useDefinirPedidoresMutation() {
  const invalidar = useInvalidarTareas();
  return useMutation({
    retry: false,
    mutationFn: ({ id, userIds }: { id: number; userIds: number[] }) => api.definirPedidores(id, userIds),
    onSuccess: invalidar
  });
}

export function useOrganigramaQuery() {
  return useQuery({ queryKey: keys.organigrama(), queryFn: async () => (await api.getOrganigrama()).data });
}

export function useAgregarSuperiorMutation() {
  const invalidar = useInvalidarTareas();
  return useMutation({ retry: false, mutationFn: api.agregarSuperior, onSuccess: invalidar });
}

export function useQuitarSuperiorMutation() {
  const invalidar = useInvalidarTareas();
  return useMutation({ retry: false, mutationFn: api.quitarSuperior, onSuccess: invalidar });
}

export function useComentarParteMutation() {
  const invalidar = useInvalidarTareas();
  return useMutation({ retry: false, mutationFn: api.comentarParte, onSuccess: invalidar });
}

export function usePartesQuery(query: PartesQuery, enabled = true) {
  return useQuery({ queryKey: ["tareas", "partes", query] as const, queryFn: async () => (await api.getPartes(query)).data, enabled });
}

// ── Campanita ────────────────────────────────────────────────────────────────
const keyNotif = ["notificaciones"] as const;

export function useNotificacionesQuery() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: keyNotif,
    queryFn: async () => (await api.getNotificaciones()).data,
    enabled: isAuthenticated,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true
  });
}

export function useLeerNotificacionMutation() {
  const qc = useQueryClient();
  return useMutation({ retry: false, mutationFn: api.leerNotificacion, onSuccess: () => qc.invalidateQueries({ queryKey: keyNotif }) });
}

export function useLeerTodasNotificacionesMutation() {
  const qc = useQueryClient();
  return useMutation({ retry: false, mutationFn: api.leerTodasNotificaciones, onSuccess: () => qc.invalidateQueries({ queryKey: keyNotif }) });
}
