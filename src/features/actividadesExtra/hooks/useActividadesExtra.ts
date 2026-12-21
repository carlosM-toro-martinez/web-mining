import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/context/AuthContext";
import * as api from "@/features/actividadesExtra/api/actividadesExtraApi";
import { esFaltaDeSenal } from "@/features/pedidosLocales/offline";
import { escribirRespaldo, hoyBoliviaLocal, leerRespaldo } from "@/features/tareas/offline/parteOffline";
import type {
  Actividad,
  ActividadUpdatePayload,
  ActividadesQuery,
  ConfirmarPayload,
  ContextoActividades,
  Personas,
  SeguimientoPayload
} from "@/features/actividadesExtra/model/actividadesExtra.schema";

// Todas las consultas empiezan con "actividades-extra": el aviso en tiempo real las refresca juntas
const keys = {
  all: ["actividades-extra"] as const,
  contexto: (uid: number | null) => ["actividades-extra", "contexto", uid] as const,
  personas: () => ["actividades-extra", "personas"] as const,
  lista: (q: ActividadesQuery) => ["actividades-extra", "lista", q] as const,
  una: (id: number) => ["actividades-extra", "una", id] as const
};

// Sin internet se usa lo último que se descargó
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

export function useActividadesContextoQuery() {
  const { user, isAuthenticated } = useAuth();
  const uid = user?.id ?? null;
  return useQuery({
    queryKey: keys.contexto(uid),
    queryFn: () =>
      conRespaldo<ContextoActividades>(
        `actividades:contexto:${uid}`,
        async () => (await api.getContexto()).data,
        (c) => ({ ...c, hoy: hoyBoliviaLocal() })
      ),
    enabled: isAuthenticated,
    staleTime: 60_000,
    retry: false
  });
}

export function usePersonasQuery(enabled: boolean) {
  const { user } = useAuth();
  return useQuery({
    queryKey: keys.personas(),
    queryFn: () => conRespaldo<Personas>(`actividades:personas:${user?.id ?? 0}`, async () => (await api.getPersonas()).data),
    enabled,
    staleTime: 5 * 60_000,
    retry: false
  });
}

export function useActividadesQuery(q: ActividadesQuery, enabled = true) {
  return useQuery({ queryKey: keys.lista(q), queryFn: async () => (await api.getActividades(q)).data.items, enabled });
}

// `inicial` es lo que ya se tenía en la lista: se muestra mientras llega la versión al día
export function useActividadQuery(id: number | null, inicial?: Actividad) {
  return useQuery({
    queryKey: keys.una(id ?? 0),
    queryFn: async () => (await api.getActividad(id as number)).data,
    enabled: id !== null,
    retry: false,
    ...(inicial ? { placeholderData: inicial } : {})
  });
}

function useRefrescar() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: keys.all });
}

export function useActualizarActividadMutation() {
  const refrescar = useRefrescar();
  return useMutation({
    retry: false,
    mutationFn: ({ id, ...body }: { id: number } & ActividadUpdatePayload) => api.actualizarActividad(id, body),
    onSuccess: refrescar
  });
}

export function useConfirmarActividadMutation() {
  const refrescar = useRefrescar();
  return useMutation({
    retry: false,
    mutationFn: ({ id, ...body }: { id: number } & ConfirmarPayload) => api.confirmarActividad(id, body),
    onSuccess: refrescar
  });
}

export function useCancelarActividadMutation() {
  const refrescar = useRefrescar();
  return useMutation({
    retry: false,
    mutationFn: ({ id, motivo }: { id: number; motivo?: string | null }) => api.cancelarActividad(id, { motivo: motivo ?? null }),
    onSuccess: refrescar
  });
}

export function useSeguimientoMutation() {
  const refrescar = useRefrescar();
  return useMutation({
    retry: false,
    mutationFn: ({ id, ...body }: { id: number } & SeguimientoPayload) => api.registrarSeguimiento(id, body),
    onSuccess: refrescar
  });
}
