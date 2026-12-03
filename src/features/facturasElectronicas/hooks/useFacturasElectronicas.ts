import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { aplicarObvios, crearProveedorDesdeFactura, crearProveedoresSinParecido, getConciliacion, getEmisores, getEstadoSync, getFacturas, sincronizarCorreo, vincularProveedor } from "@/features/facturasElectronicas/api/facturasElectronicasApi";
import type { FacturasQuery } from "@/features/facturasElectronicas/model/facturasElectronicas.schema";
import { queryKeys } from "@/shared/lib/queryKeys";

export function useFacturasQuery(params: FacturasQuery, enabled = true) {
  return useQuery({
    queryKey: queryKeys.facturasElectronicas.list(params),
    queryFn: () => getFacturas(params),
    enabled,
    refetchOnMount: "always"
  });
}

export function useEmisoresQuery(params: Pick<FacturasQuery, "desde" | "hasta" | "busqueda">, enabled = true) {
  return useQuery({
    queryKey: queryKeys.facturasElectronicas.emisores(params),
    queryFn: () => getEmisores(params),
    enabled,
    refetchOnMount: "always"
  });
}

export function useEstadoSyncQuery() {
  return useQuery({
    queryKey: queryKeys.facturasElectronicas.estado(),
    queryFn: getEstadoSync,
    refetchOnMount: "always",
    // Mientras se lee el correo se consulta el avance cada 2 segundos
    refetchInterval: (query) => (query.state.data?.data.progreso?.enCurso ? 2000 : false)
  });
}

export function useSincronizarCorreoMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: sincronizarCorreo,
    // Leer el correo no es idempotente a nivel de pantalla: sin reintentos automáticos
    retry: false,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.facturasElectronicas.estado() })
  });
}

export function useConciliacionQuery(enabled = true) {
  return useQuery({ queryKey: queryKeys.facturasElectronicas.conciliacion(), queryFn: getConciliacion, enabled, refetchOnMount: "always" });
}

// Acciones sobre proveedores: cambian datos, así que sin reintentos automáticos
function useAccionConciliacion<TVariables>(fn: (v: TVariables) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    retry: false,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.facturasElectronicas.all });
      await queryClient.invalidateQueries({ queryKey: queryKeys.proveedores.all });
    }
  });
}

export const useVincularProveedorMutation = () => useAccionConciliacion(vincularProveedor);
export const useCrearProveedorMutation = () => useAccionConciliacion(crearProveedorDesdeFactura);
export const useCrearSinParecidoMutation = () => useAccionConciliacion<void>(() => crearProveedoresSinParecido());
export const useAplicarObviosMutation = () => useAccionConciliacion<void>(() => aplicarObvios());
