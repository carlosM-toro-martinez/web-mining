import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getEmisores, getEstadoSync, getFacturas, sincronizarCorreo } from "@/features/facturasElectronicas/api/facturasElectronicasApi";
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
  return useQuery({ queryKey: queryKeys.facturasElectronicas.estado(), queryFn: getEstadoSync, refetchOnMount: "always" });
}

export function useSincronizarCorreoMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: sincronizarCorreo,
    // Leer el correo no es idempotente a nivel de pantalla: sin reintentos automáticos
    retry: false,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.facturasElectronicas.all })
  });
}
