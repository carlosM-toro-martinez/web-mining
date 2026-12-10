import { z } from "zod";
import { deleteRequest, getRequest, patchRequest, postRequest, putRequest } from "@/shared/api/core/request";
import { apiEndpoints } from "@/shared/api/endpoints";
import {
  anularPayloadSchema,
  beneficiariosResponseSchema,
  eliminarResponseSchema,
  defaultsResponseSchema,
  entregaPayloadSchema,
  facturaPayloadSchema,
  pagarPayloadSchema,
  resumenResponseSchema,
  solicitudPayloadSchema,
  solicitudResponseSchema,
  solicitudesListResponseSchema,
  solicitudesQuerySchema,
  type EntregaPayload,
  type FacturaPayload,
  type PagarPayload,
  type SolicitudPayload,
  type SolicitudesQuery
} from "@/features/solicitudesPago/model/solicitudesPago.schema";

const endpoints = apiEndpoints.solicitudesPago;

function limpiar(params: SolicitudesQuery) {
  const parsed = solicitudesQuerySchema.parse(params);
  return Object.fromEntries(Object.entries(parsed).filter(([, valor]) => valor !== undefined && valor !== ""));
}

export const getSolicitudes = (params: SolicitudesQuery) =>
  getRequest({ url: endpoints.base, config: { params: limpiar(params) }, schema: solicitudesListResponseSchema });

export const getSolicitud = (id: string) => getRequest({ url: endpoints.byId(id), schema: solicitudResponseSchema });

export const getResumenSolicitudes = (params: Pick<SolicitudesQuery, "empresa" | "anio" | "mes" | "desde" | "hasta">) =>
  getRequest({ url: endpoints.resumen, config: { params: limpiar(params) }, schema: resumenResponseSchema });

export const getDefaultsSolicitud = (anio: number, mes: number, empresa: string) =>
  getRequest({ url: endpoints.defaults, config: { params: { anio, mes, empresa } }, schema: defaultsResponseSchema });

export const getBeneficiarios = (search: string) =>
  getRequest({
    url: endpoints.beneficiarios,
    config: { params: search ? { search } : {} },
    schema: beneficiariosResponseSchema
  });

export const createSolicitud = (payload: SolicitudPayload) =>
  postRequest({ url: endpoints.base, body: solicitudPayloadSchema.parse(payload), schema: solicitudResponseSchema });

export const updateSolicitud = (id: string, payload: SolicitudPayload) => {
  // Al editar no se cambian el número ni la empresa: los mantiene el servidor
  const { numero: _numero, empresa: _empresa, ...resto } = solicitudPayloadSchema.parse(payload);
  return putRequest({ url: endpoints.byId(id), body: resto, schema: solicitudResponseSchema });
};

export const registrarFactura = (id: string, payload: FacturaPayload) =>
  patchRequest({ url: endpoints.factura(id), body: facturaPayloadSchema.parse(payload), schema: solicitudResponseSchema });

export const registrarEntrega = (id: string, payload: EntregaPayload) =>
  patchRequest({ url: endpoints.entrega(id), body: entregaPayloadSchema.parse(payload), schema: solicitudResponseSchema });

export const pagarSolicitud = (id: string, payload: PagarPayload) =>
  postRequest({ url: endpoints.pagar(id), body: pagarPayloadSchema.parse(payload), schema: solicitudResponseSchema });

export const revertirPago = (id: string) => deleteRequest({ url: endpoints.pago(id), schema: solicitudResponseSchema });

// Borrado definitivo (solo ADMIN)
export const eliminarSolicitud = (id: string) => deleteRequest({ url: endpoints.byId(id), schema: eliminarResponseSchema });

export const anularSolicitud = (id: string, motivo: string) =>
  postRequest({ url: endpoints.anular(id), body: anularPayloadSchema.parse({ motivo }), schema: solicitudResponseSchema });

export const firmarSolicitud = (id: string, tipo: string) =>
  postRequest({ url: endpoints.firma(id, tipo), body: {}, schema: solicitudResponseSchema });

export const quitarFirmaSolicitud = (id: string, tipo: string) =>
  deleteRequest({ url: endpoints.firma(id, tipo), schema: solicitudResponseSchema });

// ── Borradores: una solicitud a medio armar, sin número ni nada apartado ──
export const borradorSchema = z.object({
  id: z.string(),
  empresa: z.string(),
  titulo: z.string().nullable(),
  datos: z.record(z.string(), z.unknown()),
  creadoEn: z.string(),
  actualizadoEn: z.string(),
  creadoPor: z.object({ id: z.number(), nombre: z.string() })
});
export type BorradorSolicitud = z.infer<typeof borradorSchema>;

export const getBorradores = (empresa: string) =>
  getRequest({ url: endpoints.borradores, config: { params: { empresa } }, schema: z.object({ data: z.array(borradorSchema) }) }).then((r) => r.data);

export const guardarBorrador = (id: string, payload: { empresa: string; titulo: string | null; datos: Record<string, unknown> }) =>
  putRequest({ url: endpoints.borrador(id), body: payload, schema: z.object({ data: borradorSchema }) }).then((r) => r.data);

export const eliminarBorrador = (id: string) => deleteRequest({ url: endpoints.borrador(id), schema: z.object({ data: z.object({ id: z.string() }) }) });
