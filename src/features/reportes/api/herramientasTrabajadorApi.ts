import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { getRequest } from "@/shared/api/core/request";
import { apiEndpoints } from "@/shared/api/endpoints";

const solicitantesSchema = z.object({
  success: z.boolean().optional(),
  data: z.array(
    z.object({
      clave: z.string(),
      nombre: z.string(),
      ids: z.array(z.number()),
      cuentas: z.number(),
      contratista: z.boolean(),
      enLista: z.boolean(),
      vales: z.number(),
      ultimaEntrega: z.string()
    })
  )
});

const entregaSchema = z.object({ fecha: z.string(), cantidad: z.number(), vale: z.string() });
const herramientaSchema = z.object({
  codigo: z.string(),
  nombre: z.string(),
  unidad: z.string(),
  inicio: z.number(),
  total: z.number(),
  entregas: z.array(entregaSchema)
});
const trabajadorSchema = z.object({
  id: z.string(),
  nombre: z.string(),
  herramientas: z.array(herramientaSchema)
});
const reporteSchema = z.object({
  success: z.boolean().optional(),
  data: z.object({
    fechaInicio: z.string().nullable(),
    fechaFin: z.string().nullable(),
    trabajadores: z.array(trabajadorSchema)
  })
});

export type HerramientaTrabajador = z.infer<typeof herramientaSchema>;
export type TrabajadorHerramientas = z.infer<typeof trabajadorSchema>;
export type SolicitanteHerramienta = z.infer<typeof solicitantesSchema>["data"][number];

export function useSolicitantesHerramientasQuery() {
  return useQuery({
    queryKey: ["reportes", "herramientas-trabajador", "solicitantes"],
    queryFn: () =>
      getRequest({
        url: apiEndpoints.reportes.herramientasTrabajadorSolicitantes,
        schema: solicitantesSchema
      }).then((r) => r.data)
  });
}

export interface HerramientasTrabajadorParams {
  solicitanteIds: number[];
  fechaInicio: string;
  fechaFin: string;
}

export function useHerramientasTrabajadorQuery(params: HerramientasTrabajadorParams | null) {
  return useQuery({
    queryKey: ["reportes", "herramientas-trabajador", params],
    enabled: params !== null && params.solicitanteIds.length > 0,
    queryFn: () =>
      getRequest({
        url: apiEndpoints.reportes.herramientasTrabajador,
        config: {
          params: {
            solicitanteIds: params!.solicitanteIds.join(","),
            fechaInicio: params!.fechaInicio || undefined,
            fechaFin: params!.fechaFin || undefined
          }
        },
        schema: reporteSchema
      }).then((r) => r.data)
  });
}
