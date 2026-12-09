// Consultas de pedidos locales. El contexto y el catálogo se guardan en el
// teléfono: sin internet se usa lo último que se descargó.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/context/AuthContext";
import { pedidosApi, type ContextoPedidos, type FiltrosLista, type ProductoCatalogo } from "@/features/pedidosLocales/api";
import { escribirGuardado, esFaltaDeSenal, leerGuardado } from "@/features/pedidosLocales/offline";

export const pedidosKeys = {
  all: ["pedidosLocales"] as const,
  contexto: (userId: number | null) => ["pedidosLocales", "contexto", userId] as const,
  catalogo: () => ["pedidosLocales", "catalogo"] as const,
  lista: (f: FiltrosLista) => ["pedidosLocales", "lista", f] as const,
  detalle: (id: string) => ["pedidosLocales", "detalle", id] as const
};

// En línea consulta al servidor y guarda; sin señal devuelve lo guardado
async function conRespaldo<T>(clave: string, traer: () => Promise<T>): Promise<T> {
  try {
    const valor = await traer();
    await escribirGuardado(clave, valor);
    return valor;
  } catch (error) {
    if (esFaltaDeSenal(error)) {
      const guardado = await leerGuardado<T>(clave);
      if (guardado) return guardado.valor;
    }
    throw error;
  }
}

export function useContextoPedidos() {
  const { user, isAuthenticated } = useAuth();
  const userId = user?.id ?? null;
  return useQuery<ContextoPedidos>({
    queryKey: pedidosKeys.contexto(userId),
    enabled: isAuthenticated && userId != null,
    staleTime: 60_000,
    retry: false,
    queryFn: () => conRespaldo(`contexto:${userId}`, pedidosApi.contexto)
  });
}

export function useCatalogoPedidos(habilitado: boolean) {
  return useQuery<ProductoCatalogo[]>({
    queryKey: pedidosKeys.catalogo(),
    enabled: habilitado,
    staleTime: 10 * 60_000,
    retry: false,
    queryFn: () => conRespaldo("catalogo", async () => (await pedidosApi.catalogo()).productos)
  });
}

export function useListaPedidos(f: FiltrosLista, habilitado = true) {
  return useQuery({
    queryKey: pedidosKeys.lista(f),
    enabled: habilitado,
    refetchOnMount: "always",
    refetchInterval: 60_000,
    queryFn: () => pedidosApi.listar(f)
  });
}

export function useDetallePedido(id: string | undefined) {
  return useQuery({
    queryKey: pedidosKeys.detalle(id ?? ""),
    enabled: Boolean(id),
    refetchOnMount: "always",
    queryFn: () => pedidosApi.obtener(id!)
  });
}

// Escrituras: sin reintento automático (una revisión no debe mandarse dos veces)
export function useAccionPedido<V, R>(fn: (v: V) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    retry: false,
    onSettled: () => qc.invalidateQueries({ queryKey: pedidosKeys.all })
  });
}
