import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/context/AuthContext";
import * as api from "@/features/tareas/api/tareasApi";
import type { PartesQuery, ReporteDiaPayload, ResumenQuery, TareaPayload, TareasQuery, TareaUpdatePayload } from "@/features/tareas/model/tareas.schema";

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

export function useTareasContextoQuery() {
  const { user, isAuthenticated } = useAuth();
  return useQuery({
    queryKey: keys.contexto(user?.id ?? null),
    queryFn: async () => (await api.getContexto()).data,
    enabled: isAuthenticated,
    staleTime: 60_000
  });
}

export function useEquipoQuery() {
  return useQuery({ queryKey: keys.equipo(), queryFn: async () => (await api.getEquipo()).data, staleTime: 60_000 });
}

export function useParteQuery(fecha: string, userId?: number) {
  return useQuery({ queryKey: keys.parte(fecha, userId), queryFn: async () => (await api.getParte(fecha, userId)).data, enabled: Boolean(fecha) });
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
