import { httpClient } from "@/shared/api/core/httpClient";
import { getRequest, postRequest } from "@/shared/api/core/request";
import { apiEndpoints } from "@/shared/api/endpoints";
import {
  accionConciliacionResponseSchema,
  conciliacionResponseSchema,
  emisoresResponseSchema,
  estadoSyncSchema,
  facturasListResponseSchema,
  facturasQuerySchema,
  resultadoSyncSchema,
  type FacturasQuery
} from "@/features/facturasElectronicas/model/facturasElectronicas.schema";

const endpoints = apiEndpoints.facturasElectronicas;

function limpiar(params: FacturasQuery) {
  const parsed = facturasQuerySchema.parse(params);
  return Object.fromEntries(Object.entries(parsed).filter(([, valor]) => valor !== undefined && valor !== ""));
}

export const getFacturas = (params: FacturasQuery) =>
  getRequest({ url: endpoints.base, config: { params: limpiar(params) }, schema: facturasListResponseSchema });

export const getEmisores = (params: Pick<FacturasQuery, "desde" | "hasta" | "busqueda">) =>
  getRequest({ url: endpoints.emisores, config: { params: limpiar(params) }, schema: emisoresResponseSchema });

export const getEstadoSync = () => getRequest({ url: endpoints.estado, schema: estadoSyncSchema });

export const sincronizarCorreo = () =>
  postRequest({ url: endpoints.sincronizar, body: {}, schema: resultadoSyncSchema });

// El PDF requiere sesión: se descarga con el token y se muestra desde una dirección local
export async function descargarPdfFactura(id: string): Promise<Blob> {
  const respuesta = await httpClient.get(endpoints.pdf(id), { responseType: "blob" });
  return respuesta.data as Blob;
}

export const getConciliacion = () => getRequest({ url: endpoints.conciliacion, schema: conciliacionResponseSchema });

export const aplicarObvios = () =>
  postRequest({ url: endpoints.aplicarObvios, body: {}, config: { params: { simular: "false" } }, schema: accionConciliacionResponseSchema });

export const vincularProveedor = (body: { nit: string; proveedorId: number; actualizarNombre?: boolean }) =>
  postRequest({ url: endpoints.vincular, body, schema: accionConciliacionResponseSchema });

export const crearProveedorDesdeFactura = (nit: string) =>
  postRequest({ url: endpoints.crearProveedor, body: { nit }, schema: accionConciliacionResponseSchema });

export const crearProveedoresSinParecido = () =>
  postRequest({ url: endpoints.crearSinParecido, body: {}, schema: accionConciliacionResponseSchema });
