import { apiEndpoints } from "@/shared/api/endpoints";
import { getRequest, patchRequest, postRequest } from "@/shared/api/core/request";
import {
  actividadResponseSchema,
  actividadesResponseSchema,
  contextoActividadesResponseSchema,
  personasResponseSchema,
  type ActividadPayload,
  type ActividadUpdatePayload,
  type ActividadesQuery,
  type ConfirmarPayload,
  type SeguimientoPayload
} from "@/features/actividadesExtra/model/actividadesExtra.schema";

const e = apiEndpoints.actividadesExtra;

function limpiar<T extends object>(params: T) {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ""));
}

export const getContexto = () => getRequest({ url: e.contexto, schema: contextoActividadesResponseSchema });
export const getPersonas = () => getRequest({ url: e.personas, schema: personasResponseSchema });
export const getActividades = (q: ActividadesQuery) =>
  getRequest({ url: e.lista, config: { params: limpiar(q) }, schema: actividadesResponseSchema });
export const getActividad = (id: number) => getRequest({ url: e.porId(id), schema: actividadResponseSchema });

export const crearActividad = (body: ActividadPayload) => postRequest({ url: e.lista, body, schema: actividadResponseSchema });
export const actualizarActividad = (id: number, body: ActividadUpdatePayload) =>
  patchRequest({ url: e.porId(id), body, schema: actividadResponseSchema });
export const confirmarActividad = (id: number, body: ConfirmarPayload) =>
  postRequest({ url: e.confirmar(id), body, schema: actividadResponseSchema });
export const cancelarActividad = (id: number, body: { motivo?: string | null }) =>
  postRequest({ url: e.cancelar(id), body, schema: actividadResponseSchema });
export const registrarSeguimiento = (id: number, body: SeguimientoPayload) =>
  postRequest({ url: e.seguimiento(id), body, schema: actividadResponseSchema });
