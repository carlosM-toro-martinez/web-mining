import { apiEndpoints } from "@/shared/api/endpoints";
import { deleteRequest, getRequest, patchRequest, postRequest, putRequest } from "@/shared/api/core/request";
import {
  areasResponseSchema,
  arrastrarResponseSchema,
  contextoResponseSchema,
  equipoResponseSchema,
  notificacionesResponseSchema,
  okResponseSchema,
  partesResponseSchema,
  organigramaResponseSchema,
  parteResponseSchema,
  resumenResponseSchema,
  tareaResponseSchema,
  tareasResponseSchema,
  usuariosAreasResponseSchema,
  type PartesQuery,
  type ReporteDiaPayload,
  type ResumenQuery,
  type TareaPayload,
  type TareasQuery,
  type TareaUpdatePayload
} from "@/features/tareas/model/tareas.schema";

const t = apiEndpoints.tareas;
const n = apiEndpoints.notificaciones;

function limpiar<T extends object>(params: T) {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== "" && v !== false));
}

export const getContexto = () => getRequest({ url: t.contexto, schema: contextoResponseSchema });
export const getEquipo = () => getRequest({ url: t.equipo, schema: equipoResponseSchema });

export const getParte = (fecha: string, userId?: number) =>
  getRequest({ url: t.parte, config: { params: limpiar({ fecha, userId }) }, schema: parteResponseSchema });

export const guardarParte = (body: {
  fecha: string;
  userId?: number;
  sugerencias?: string;
  observaciones?: string;
  nota?: string;
}) => putRequest({ url: t.parte, body, schema: parteResponseSchema });

export const entregarParte = (fecha: string) =>
  postRequest({ url: t.entregarParte, body: { fecha }, schema: parteResponseSchema });

export const revisarParte = (body: { fecha: string; userId: number; accion: "revisar" | "devolver"; comentario?: string }) =>
  postRequest({ url: t.revisarParte, body, schema: parteResponseSchema });

export const getTareas = (query: TareasQuery) =>
  getRequest({ url: t.tareas, config: { params: limpiar(query) }, schema: tareasResponseSchema });

export const crearTarea = (body: TareaPayload) =>
  postRequest({ url: t.tareas, body, schema: tareaResponseSchema });

export const actualizarTarea = (id: number, body: TareaUpdatePayload) =>
  patchRequest({ url: t.tareaById(id), body, schema: tareaResponseSchema });

export const reportarDia = (id: number, body: ReporteDiaPayload) =>
  putRequest({ url: t.reporteTarea(id), body, schema: tareaResponseSchema });

export const eliminarTarea = (id: number) => deleteRequest({ url: t.tareaById(id), schema: okResponseSchema });

export const arrastrarTareas = (body: { fecha: string; userId?: number }) =>
  postRequest({ url: t.arrastrar, body, schema: arrastrarResponseSchema });

export const getResumen = (query: ResumenQuery) =>
  getRequest({ url: t.resumen, config: { params: limpiar(query) }, schema: resumenResponseSchema });

export const getAreas = () => getRequest({ url: t.areas, schema: areasResponseSchema });
export const getUsuariosAreas = () => getRequest({ url: t.areasUsuarios, schema: usuariosAreasResponseSchema });

export const crearArea = (body: { nombre: string; jefeId?: number | null }) =>
  postRequest({ url: t.areas, body, schema: okResponseSchema });

export const actualizarArea = (id: number, body: { nombre?: string; codigo?: string; jefeId?: number | null; activo?: boolean }) =>
  patchRequest({ url: t.areaById(id), body, schema: okResponseSchema });

export const eliminarArea = (id: number) => deleteRequest({ url: t.areaById(id), schema: okResponseSchema });

export const definirMiembros = (id: number, userIds: number[]) =>
  putRequest({ url: t.areaMiembros(id), body: { userIds }, schema: okResponseSchema });

export const definirPedidores = (id: number, userIds: number[]) =>
  putRequest({ url: t.areaPedidores(id), body: { userIds }, schema: okResponseSchema });

export const getOrganigrama = () => getRequest({ url: t.organigrama, schema: organigramaResponseSchema });

export const agregarSuperior = (body: { userIds: number[]; superiorId: number }) =>
  postRequest({ url: t.organigramaSuperiores, body, schema: organigramaResponseSchema });

export const quitarSuperior = (body: { userId: number; superiorId: number }) =>
  deleteRequest({ url: t.organigramaSuperiores, config: { data: body }, schema: organigramaResponseSchema });

export const comentarParte = (body: { fecha: string; userId: number; texto: string }) =>
  postRequest({ url: t.comentariosParte, body, schema: parteResponseSchema });

export const getPartes = (query: PartesQuery) =>
  getRequest({ url: t.partes, config: { params: limpiar(query) }, schema: partesResponseSchema });

export const getNotificaciones = () => getRequest({ url: n.lista, schema: notificacionesResponseSchema });
export const leerNotificacion = (id: number) => postRequest({ url: n.leer(id), body: {}, schema: okResponseSchema });
export const leerTodasNotificaciones = () => postRequest({ url: n.leerTodas, body: {}, schema: okResponseSchema });
