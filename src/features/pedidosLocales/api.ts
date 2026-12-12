// Pedidos locales: datos que vienen del servidor.
import { z } from "zod";
import { deleteRequest, getRequest, postRequest, putRequest } from "@/shared/api/core/request";

const BASE = "/api/pedidos-locales";

export const contextoSchema = z.object({
  usuario: z.object({ id: z.number(), nombre: z.string() }),
  areas: z.array(z.object({ id: z.number(), nombre: z.string() })),
  puedeAprobar: z.boolean(),
  puedeVerTodo: z.boolean(),
  puedeCotizar: z.boolean().default(false),
  puedeAprobarCotizacion: z.boolean().default(false),
  puedeEliminarCotizacion: z.boolean().default(false),
  puedeUsar: z.boolean()
});
export type ContextoPedidos = z.infer<typeof contextoSchema>;

export const productoCatalogoSchema = z.object({ id: z.number(), codigo: z.string(), nombre: z.string(), unidad: z.string() });
export type ProductoCatalogo = z.infer<typeof productoCatalogoSchema>;

const catalogoSchema = z.object({ productos: z.array(productoCatalogoSchema), actualizado: z.string() });

export const estadoLineaSchema = z.enum(["PENDIENTE", "APROBADA", "RECHAZADA", "CERRADA"]);
export type EstadoLinea = z.infer<typeof estadoLineaSchema>;

export const estadoPedidoSchema = z.enum(["ESPERANDO", "EN_REVISION", "REVISADO", "RECHAZADO", "CANCELADO"]);
export type EstadoPedido = z.infer<typeof estadoPedidoSchema>;

const personaSchema = z.object({ id: z.number(), nombre: z.string() });

// Dónde está lo aprobado: en compra → en camino (pagado) → en almacén → recogido
export const etapaSchema = z.enum(["APROBADA", "EN_COMPRA", "EN_CAMINO", "EN_ALMACEN", "RECOGIDO"]);
export type Etapa = z.infer<typeof etapaSchema>;

export const seguimientoSchema = z.object({
  etapa: etapaSchema.nullable(),
  enCompra: z.number(),
  pagado: z.number(),
  recibido: z.number(),
  recogido: z.number(),
  porComprar: z.number(),
  solicitudes: z.array(
    z.object({ id: z.string(), numero: z.number(), mes: z.number(), anio: z.number(), estado: z.string(), documentos: z.array(z.string()) })
  ),
  ultimaLlegada: z.string().nullable()
});
export type Seguimiento = z.infer<typeof seguimientoSchema>;

export const empresaPedidoSchema = z.enum(["MARTE", "EMUSA"]);
export type EmpresaPedido = z.infer<typeof empresaPedidoSchema>;

export const pedidoSchema = z.object({
  id: z.string(),
  numero: z.number(),
  // Como se ve el pedido: «SIS 1/11-12-2026» (sigla del área, número del área y fecha)
  codigo: z.string().default(""),
  clienteId: z.string(),
  empresa: empresaPedidoSchema.default("MARTE"),
  area: z.object({ id: z.number(), nombre: z.string() }),
  solicitante: personaSchema,
  creadoEn: z.string(),
  recibidoEn: z.string(),
  nota: z.string().nullable(),
  estado: estadoPedidoSchema,
  editable: z.boolean(),
  etapa: etapaSchema.nullable().default(null),
  etapaMaxima: etapaSchema.nullable().default(null),
  paraRecoger: z.number().default(0),
  lineas: z.array(
    z.object({
      id: z.string(),
      orden: z.number(),
      producto: productoCatalogoSchema.nullable(),
      descripcion: z.string(),
      unidad: z.string(),
      cantidad: z.number(),
      estado: estadoLineaSchema,
      cantidadAprobada: z.number().nullable(),
      motivo: z.string().nullable(),
      revisadoPor: personaSchema.nullable(),
      revisadoAt: z.string().nullable(),
      proveedor: z.object({ id: z.number(), nombre: z.string() }).nullable().default(null),
      esServicio: z.boolean().default(false),
      // Lo que quien pidió ya sabía: a quién comprarle y a cuánto la unidad (referencia)
      proveedorSugerido: z.string().nullable().default(null),
      precioSugerido: z.number().nullable().default(null),
      seguimiento: seguimientoSchema.nullable().default(null)
    })
  )
}).transform((p) => ({ ...p, codigo: p.codigo || `N° ${String(p.numero).padStart(4, "0")}` }));
export type Pedido = z.infer<typeof pedidoSchema>;
export type LineaPedido = Pedido["lineas"][number];

export interface LineaNueva {
  productoId: number | null;
  descripcion: string;
  unidad: string;
  cantidad: number;
  // Proveedor sugerido: solo lo toma el servidor si quien pide también aprueba
  proveedorId?: number | null;
  // Un servicio no llega a almacén: queda completo al pagarse
  esServicio?: boolean;
  // Lo que quien pide ya sabe: a quién comprarle y cuánto cuesta cada unidad (solo de referencia)
  proveedorSugerido?: string;
  precioSugerido?: number;
}

export interface CrearPedidoPayload {
  clienteId: string;
  empresa?: EmpresaPedido;
  areaId: number;
  creadoEn: string;
  nota: string | null;
  lineas: LineaNueva[];
}

export type Vista = "mios" | "todos" | "por_aprobar";

export interface FiltrosLista {
  vista: Vista;
  areaId?: number;
  empresa?: EmpresaPedido;
  q?: string;
  desde?: string;
  hasta?: string;
}

// Lo aprobado que todavía falta comprar (para armar solicitudes de pago)
export const lineaPorComprarSchema = z.object({
  id: z.string(),
  descripcion: z.string(),
  unidad: z.string(),
  producto: productoCatalogoSchema.nullable(),
  proveedor: z.object({ id: z.number(), nombre: z.string() }).nullable().default(null),
  cotizada: z.array(z.object({ numero: z.number(), anio: z.number(), proveedorId: z.number() })).default([]),
  aprobada: z.number(),
  comprado: z.number(),
  libre: z.number(),
  proveedorSugerido: z.string().nullable().default(null),
  precioSugerido: z.number().nullable().default(null),
  pedido: z.object({
    id: z.string(),
    numero: z.number(),
    codigo: z.string().default(""),
    creadoEn: z.string(),
    area: z.object({ id: z.number(), nombre: z.string() }),
    solicitante: personaSchema
  }).transform((p) => ({ ...p, codigo: p.codigo || `N° ${String(p.numero).padStart(4, "0")}` }))
});
export type LineaPorComprar = z.infer<typeof lineaPorComprarSchema>;

export const cotizacionSchema = z.object({
  id: z.string(),
  anio: z.number(),
  numero: z.number(),
  creadoEn: z.string(),
  nota: z.string().nullable(),
  empresa: empresaPedidoSchema.default("MARTE"),
  proveedor: z.object({ id: z.number(), nombre: z.string(), nit: z.string().nullable(), contacto: z.string().nullable(), lugar: z.string().nullable() }),
  creadoPor: personaSchema,
  aprobada: z.boolean().default(false),
  aprobadaEn: z.string().nullable().default(null),
  aprobadaPor: personaSchema.nullable().default(null),
  lineas: z.array(z.object({ id: z.string(), orden: z.number(), descripcion: z.string(), unidad: z.string(), cantidad: z.number(), precioUnit: z.number().nullable().default(null), pedidoLineaId: z.string().nullable() }))
});
export type Cotizacion = z.infer<typeof cotizacionSchema>;

const dato = <T extends z.ZodTypeAny>(schema: T) => z.object({ data: schema });

export const pedidosApi = {
  contexto: () => getRequest({ url: `${BASE}/contexto`, schema: dato(contextoSchema) }).then((r) => r.data),
  catalogo: () => getRequest({ url: `${BASE}/catalogo`, schema: dato(catalogoSchema), config: { timeout: 30_000 } }).then((r) => r.data),
  listar: (f: FiltrosLista) =>
    getRequest({
      url: BASE,
      schema: dato(z.array(pedidoSchema)),
      config: { params: Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined && v !== "")) }
    }).then((r) => r.data),
  obtener: (id: string) => getRequest({ url: `${BASE}/${id}`, schema: dato(pedidoSchema) }).then((r) => r.data),
  crear: (payload: CrearPedidoPayload) =>
    postRequest({ url: BASE, body: payload, schema: dato(z.object({ pedido: pedidoSchema, repetido: z.boolean() })) }).then((r) => r.data),
  editar: (id: string, payload: { areaId: number; nota: string | null; lineas: LineaNueva[] }) =>
    putRequest({ url: `${BASE}/${id}`, body: payload, schema: dato(pedidoSchema) }).then((r) => r.data),
  cancelar: (id: string) => postRequest({ url: `${BASE}/${id}/cancelar`, body: {}, schema: dato(pedidoSchema) }).then((r) => r.data),
  proveedores: (q: string) =>
    getRequest({
      url: `${BASE}/proveedores`,
      schema: dato(z.object({ proveedores: z.array(z.object({ id: z.number(), nombre: z.string(), nit: z.string().nullable() })) })),
      config: { params: q.trim() ? { q: q.trim() } : {} }
    }).then((r) => r.data.proveedores),
  crearProveedor: (nombre: string, nit: string | null) =>
    postRequest({
      url: `${BASE}/proveedores`,
      body: { nombre, nit },
      schema: dato(z.object({ id: z.number(), nombre: z.string(), nit: z.string().nullable(), yaExistia: z.boolean() }))
    }).then((r) => r.data),
  cotizaciones: (empresa?: EmpresaPedido) =>
    getRequest({
      url: `${BASE}/cotizaciones`,
      schema: dato(z.object({ cotizaciones: z.array(cotizacionSchema) })),
      config: { params: empresa ? { empresa } : {} }
    }).then((r) => r.data.cotizaciones),
  crearCotizacion: (payload: { proveedorId: number; lineaIds: string[]; nota?: string | null }) =>
    postRequest({ url: `${BASE}/cotizaciones`, body: payload, schema: dato(cotizacionSchema) }).then((r) => r.data),
  guardarPreciosCotizacion: (id: string, precios: { lineaId: string; precioUnit: number | null }[]) =>
    putRequest({ url: `${BASE}/cotizaciones/${id}/precios`, body: { precios }, schema: dato(cotizacionSchema) }).then((r) => r.data),
  aprobarCotizacion: (id: string) => postRequest({ url: `${BASE}/cotizaciones/${id}/aprobar`, body: {}, schema: dato(cotizacionSchema) }).then((r) => r.data),
  quitarAprobacionCotizacion: (id: string) => postRequest({ url: `${BASE}/cotizaciones/${id}/quitar-aprobacion`, body: {}, schema: dato(cotizacionSchema) }).then((r) => r.data),
  eliminarCotizacion: (id: string) => deleteRequest({ url: `${BASE}/cotizaciones/${id}`, schema: dato(z.object({ id: z.string() })) }).then((r) => r.data),
  revisar: (id: string, lineas: { id: string; accion: "APROBAR" | "RECHAZAR"; cantidad?: number; motivo?: string | null; proveedorId?: number | null }[]) =>
    postRequest({ url: `${BASE}/${id}/revision`, body: { lineas }, schema: dato(pedidoSchema) }).then((r) => r.data),
  // paraCotizar: sin lo que ya tiene una cotización aprobada
  porComprar: (excluirSolicitudId?: string, empresa: EmpresaPedido = "MARTE", paraCotizar = false) =>
    getRequest({
      url: `${BASE}/por-comprar`,
      schema: dato(z.array(lineaPorComprarSchema)),
      config: { params: { empresa, ...(excluirSolicitudId ? { excluirSolicitudId } : {}), ...(paraCotizar ? { paraCotizar: "1" } : {}) } }
    }).then((r) => r.data),
  cerrarPedido: (id: string, motivo: string, lineas?: { lineaId: string; cantidad: number }[]) =>
    postRequest({ url: `${BASE}/${id}/cerrar`, body: { motivo, ...(lineas ? { lineas } : {}) }, schema: dato(pedidoSchema) }).then((r) => r.data),
  cerrarLinea: (lineaId: string, motivo: string) =>
    postRequest({ url: `${BASE}/lineas/${lineaId}/cerrar`, body: { motivo }, schema: dato(pedidoSchema) }).then((r) => r.data)
};
