// Envíos al campamento (en prueba): qué se manda, qué llegó y en qué va cada pedido.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { getRequest, postRequest } from "@/shared/api/core/request";

const BASE = "/api/envios";
const respuesta = <T extends z.ZodType>(data: T) => z.object({ success: z.boolean(), data });

const lineaPedidoSchema = z.object({
  id: z.string(),
  descripcion: z.string(),
  unidad: z.string(),
  pedida: z.number(),
  aprobada: z.number(),
  enCamino: z.number(),
  llego: z.number(),
  recogido: z.number(),
  porEnviar: z.number(),
  paso: z.enum(["ESPERA_APROBACION", "RECHAZADO", "NO_SE_COMPRA", "SERVICIO", "POR_ENVIAR", "EN_CAMINO", "LLEGO", "RECOGIDO"]),
  motivo: z.string().nullable(),
  proveedor: z.string().nullable(),
  cotizacion: z.object({ codigo: z.string(), aprobada: z.boolean() }).nullable(),
  pago: z.array(z.object({ numero: z.number(), pagada: z.boolean() }))
});
const pedidoSchema = z.object({
  id: z.string(),
  codigo: z.string(),
  area: z.string(),
  solicitante: z.string(),
  fecha: z.string(),
  paraQue: z.string().nullable(),
  lineas: z.array(lineaPedidoSchema)
});
const envioSchema = z.object({
  id: z.string(),
  numero: z.number(),
  fecha: z.string(),
  chofer: z.string(),
  placa: z.string().nullable(),
  nota: z.string().nullable(),
  enviadoPor: z.string(),
  anulado: z.boolean(),
  llegada: z.object({ fecha: z.string(), por: z.string(), nota: z.string().nullable() }).nullable(),
  lineas: z.array(
    z.object({
      id: z.string(),
      descripcion: z.string(),
      unidad: z.string(),
      cantidad: z.number(),
      recibida: z.number().nullable(),
      pedido: z.string().nullable(),
      area: z.string().nullable()
    })
  )
});
const resumenSchema = z.object({ pedidos: z.array(pedidoSchema), envios: z.array(envioSchema) });
const productoSchema = z.object({ id: z.number(), nombre: z.string(), unidad: z.string() });

export type PedidoEnvio = z.infer<typeof pedidoSchema>;
export type LineaPedidoEnvio = z.infer<typeof lineaPedidoSchema>;
export type Envio = z.infer<typeof envioSchema>;

export function useResumenEnvios() {
  return useQuery({
    queryKey: ["envios", "resumen"],
    queryFn: async () => (await getRequest({ url: `${BASE}/resumen`, schema: respuesta(resumenSchema) })).data,
    refetchInterval: 60_000
  });
}

export function useSugerirProductos(q: string) {
  return useQuery({
    queryKey: ["envios", "productos", q],
    queryFn: async () => (await getRequest({ url: `${BASE}/productos`, config: { params: { q } }, schema: respuesta(z.array(productoSchema)) })).data,
    enabled: q.length >= 2,
    placeholderData: keepPreviousData
  });
}

export function useAccionEnvio() {
  const qc = useQueryClient();
  return useMutation({
    // Sin reintento automático: repetir podría anotar dos veces lo mismo
    retry: false,
    mutationFn: async ({ accion, body }: { accion: "" | `/${string}/llegada` | `/${string}/anular`; body: unknown }) =>
      postRequest({ url: `${BASE}${accion}`, body, schema: respuesta(z.unknown()) }),
    onSettled: () => qc.invalidateQueries({ queryKey: ["envios"] })
  });
}
