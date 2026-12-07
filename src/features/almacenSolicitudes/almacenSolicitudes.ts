// Solicitudes de pago que recibe almacén: datos y consultas.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { deleteRequest, getRequest, postRequest } from "@/shared/api/core/request";
import { queryKeys } from "@/shared/lib/queryKeys";

const BASE = "/api/almacen-solicitudes";

const productoSchema = z.object({ id: z.number(), codigo: z.string(), nombre: z.string(), unidad: z.string() });

const solicitudAlmacenSchema = z.object({
  id: z.string(),
  empresa: z.string(),
  numero: z.number(),
  mes: z.number(),
  anio: z.number(),
  fecha: z.string(),
  estado: z.string(),
  proveedor: z.string(),
  total: z.number(),
  tipoDocumento: z.string().nullable(),
  numeroFactura: z.string().nullable(),
  informeUso: z.string().nullable(),
  llegada: z.enum(["PENDIENTE", "PARCIAL", "COMPLETA"]),
  items: z.array(
    z.object({
      id: z.string(),
      orden: z.number(),
      descripcion: z.string(),
      cantidad: z.number(),
      precioUnit: z.number(),
      total: z.number(),
      productoSugerido: productoSchema.nullable(),
      montoRecibido: z.number(),
      completa: z.boolean()
    })
  ),
  recepciones: z.array(
    z.object({
      id: z.string(),
      fecha: z.string(),
      compraId: z.string().nullable(),
      yaCargado: z.boolean(),
      usuario: z.string(),
      nota: z.string().nullable(),
      lineas: z.array(
        z.object({
          solicitudItemId: z.string(),
          codigo: z.string().nullable(),
          descripcion: z.string(),
          unidad: z.string().nullable(),
          cantidad: z.number(),
          montoBs: z.number(),
          noIngresa: z.boolean()
        })
      )
    })
  )
});

export type SolicitudAlmacen = z.infer<typeof solicitudAlmacenSchema>;
export type EmpresaAlmacen = "MARTE" | "EMUSA";

export interface LineaRecepcion {
  solicitudItemId: string;
  productoId?: number | null;
  descripcion?: string | null;
  unidad?: string | null;
  cantidad: number;
  montoBs: number;
  completa: boolean;
  noIngresa: boolean;
}

export interface RecepcionPayload {
  clienteId: string;
  nota: string | null;
  fecha: string;
  tieneIva: boolean;
  esGasEspecial: boolean;
  lineas: LineaRecepcion[];
}

const listaSchema = z.object({ data: z.array(solicitudAlmacenSchema) });
const recibirSchema = z.object({
  data: z.object({ repetida: z.boolean(), compraId: z.string().nullable(), advertencia: z.string().nullable() })
});

export function useSolicitudesAlmacenQuery(empresa: EmpresaAlmacen, todas: boolean, enabled = true) {
  return useQuery({
    queryKey: [...queryKeys.solicitudesPago.all, "almacen", empresa, todas],
    queryFn: () => getRequest({ url: BASE, config: { params: { empresa, todas: String(todas) } }, schema: listaSchema }),
    enabled,
    refetchOnMount: "always"
  });
}

// Mueven stock: sin reintentos automáticos
function useAccionAlmacen<TVariables, TResult>(fn: (v: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    retry: false,
    // Cambia stock, compras, kardex y la solicitud: se refresca todo lo cargado
    onSettled: () => queryClient.invalidateQueries()
  });
}

export const useRecibirSolicitudMutation = () =>
  useAccionAlmacen((v: { solicitudId: string; payload: RecepcionPayload }) =>
    postRequest({ url: `${BASE}/${v.solicitudId}/recepciones`, body: v.payload, schema: recibirSchema })
  );

export const useYaCargadoMutation = () =>
  useAccionAlmacen((v: { solicitudId: string; nota: string | null }) =>
    postRequest({ url: `${BASE}/${v.solicitudId}/ya-cargado`, body: v.nota ? { nota: v.nota } : {}, schema: z.object({ success: z.boolean() }) })
  );

export const useDeshacerRecepcionMutation = () =>
  useAccionAlmacen((recepcionId: string) =>
    deleteRequest({ url: `${BASE}/recepciones/${recepcionId}`, schema: z.object({ success: z.boolean() }) })
  );
