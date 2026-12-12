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
  // Armada con pedidos locales: se recibe por línea de pedido
  conPedidos: z.boolean().default(false),
  lineasPedido: z
    .array(
      z.object({
        id: z.string(),
        solicitudItemId: z.string(),
        documento: z.string().nullable(),
        descripcion: z.string(),
        unidad: z.string(),
        productoSugerido: productoSchema.nullable(),
        cantidad: z.number(),
        montoBs: z.number(),
        recibido: z.number(),
        pendiente: z.number(),
        pedido: z.object({ id: z.string(), numero: z.number(), codigo: z.string().default(""), area: z.string(), solicitante: z.string() }).transform((p) => ({ ...p, codigo: p.codigo || `N° ${String(p.numero).padStart(4, "0")}` }))
      })
    )
    .default([]),
  // Llegadas de pedidos que el área todavía no recogió
  porRecoger: z.number().default(0),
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
          id: z.string().optional(),
          asignacionId: z.string().nullable().default(null),
          recogidoAt: z.string().nullable().default(null),
          recogidoPor: z.string().nullable().default(null),
          recogidoNota: z.string().nullable().default(null),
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
export type LineaPedidoAlmacen = SolicitudAlmacen["lineasPedido"][number];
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

export interface LlegadaPedidosPayload {
  clienteId: string;
  nota: string | null;
  fecha: string;
  sumarStock: boolean;
  tieneIva: boolean;
  esGasEspecial: boolean;
  lineas: { asignacionId: string; cantidad: number; productoId?: number | null }[];
}

// Llegada de cosas de pedidos locales (por línea de pedido)
export const useLlegadaPedidosMutation = () =>
  useAccionAlmacen((v: { solicitudId: string; payload: LlegadaPedidosPayload }) =>
    postRequest({ url: `${BASE}/${v.solicitudId}/llegadas-pedidos`, body: v.payload, schema: recibirSchema })
  );

// El área ya se llevó lo que llegó (fin del seguimiento del pedido)
export const useRecogidoMutation = () =>
  useAccionAlmacen((v: { lineaId: string; nota: string | null }) =>
    postRequest({ url: `${BASE}/recogidos/${v.lineaId}`, body: v.nota ? { nota: v.nota } : {}, schema: z.object({ data: z.object({ id: z.string() }) }) })
  );

export const useDeshacerRecogidoMutation = () =>
  useAccionAlmacen((lineaId: string) => deleteRequest({ url: `${BASE}/recogidos/${lineaId}`, schema: z.object({ data: z.object({ id: z.string() }) }) }));

// ── Seguimiento de todos los pedidos aprobados (pagados o no) ───────────────
export const ETAPAS_SEGUIMIENTO = ["APROBADA", "EN_COMPRA", "EN_CAMINO", "EN_ALMACEN", "RECOGIDO"] as const;

const filaSeguimientoSchema = z.object({
  lineaId: z.string(),
  pedidoId: z.string(),
  pedidoNumero: z.number(),
  pedidoCodigo: z.string().default(""),
  proveedorSugerido: z.string().nullable().default(null),
  precioSugerido: z.number().nullable().default(null),
  empresa: z.enum(["MARTE", "EMUSA"]),
  fecha: z.string(),
  area: z.string(),
  solicitante: z.string(),
  descripcion: z.string(),
  unidad: z.string().nullable().default(null),
  cantidad: z.number(),
  esServicio: z.boolean().default(false),
  proveedor: z.string().nullable(),
  etapa: z.enum(ETAPAS_SEGUIMIENTO),
  enCompra: z.number(),
  pagado: z.number(),
  recibido: z.number(),
  recogido: z.number(),
  solicitudes: z.array(z.object({ id: z.string(), numero: z.number(), mes: z.number(), anio: z.number(), estado: z.string() }).passthrough()),
  documentos: z.array(z.string()),
  ultimaLlegada: z.string().nullable()
});

const seguimientoSchema = z.object({
  data: z.array(filaSeguimientoSchema),
  meta: z.object({ page: z.number(), limit: z.number(), total: z.number(), totalPages: z.number() }),
  conteos: z.object({ APROBADA: z.number(), EN_COMPRA: z.number(), EN_CAMINO: z.number(), EN_ALMACEN: z.number(), RECOGIDO: z.number(), TODAS: z.number() })
});

export type FilaSeguimiento = z.infer<typeof filaSeguimientoSchema>;
export type EtapaSeguimiento = (typeof ETAPAS_SEGUIMIENTO)[number];

export interface FiltrosSeguimiento {
  q: string;
  etapa: EtapaSeguimiento | "";
  empresa: EmpresaAlmacen | "";
  desde: string;
  hasta: string;
  page: number;
}

export function useSeguimientoPedidosQuery(f: FiltrosSeguimiento, enabled = true) {
  const params = {
    ...(f.q.trim() ? { q: f.q.trim() } : {}),
    ...(f.etapa ? { etapa: f.etapa } : {}),
    ...(f.empresa ? { empresa: f.empresa } : {}),
    ...(f.desde ? { desde: f.desde } : {}),
    ...(f.hasta ? { hasta: f.hasta } : {}),
    page: f.page,
    limit: 50
  };
  return useQuery({
    queryKey: [...queryKeys.solicitudesPago.all, "seguimiento", params],
    queryFn: () => getRequest({ url: `${BASE}/seguimiento`, config: { params }, schema: seguimientoSchema }),
    enabled,
    placeholderData: (anterior) => anterior,
    refetchOnMount: "always"
  });
}
