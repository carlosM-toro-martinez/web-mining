import { z } from "zod";

const numero = z.coerce.number();

export const estadoSolicitudSchema = z.enum(["BORRADOR", "SOLICITADA", "PAGADA", "ANULADA"]);
export const estadoEntregaSchema = z.enum(["PENDIENTE", "EN_EJECUCION", "COMPLETADO"]);
export const tipoFirmaSchema = z.enum(["ELABORADO", "REVISADO", "VISTO_BUENO", "ADMINISTRADOR"]);
export const tipoDocumentoSolicitudSchema = z.enum(["FACTURA", "RECIBO", "SIN_DOCUMENTO"]);

export const itemSolicitudSchema = z.object({
  id: z.string(),
  orden: numero,
  referencia: z.string().nullable().optional(),
  descripcion: z.string(),
  cantidad: numero,
  precioUnit: numero,
  descuento: numero,
  total: numero,
  // Nº de factura o cotización (solicitudes armadas con pedidos locales)
  documento: z.string().nullable().optional(),
  // Qué líneas de pedidos locales paga este documento
  asignaciones: z
    .array(
      z.object({
        id: z.string(),
        pedidoLineaId: z.string(),
        cantidad: numero,
        montoBs: numero,
        pedidoLinea: z.object({
          id: z.string(),
          descripcion: z.string(),
          unidad: z.string(),
          cantidadAprobada: numero.nullable(),
          pedido: z.object({
            id: z.string(),
            numero: z.number(),
            codigo: z.string().default(""),
            area: z.object({ nombre: z.string() }),
            solicitante: z.object({ nombre: z.string() })
          }).transform((p) => ({ ...p, codigo: p.codigo || `N° ${String(p.numero).padStart(4, "0")}` }))
        })
      })
    )
    .optional()
    .default([])
});

export const firmaSolicitudSchema = z.object({
  id: z.string(),
  tipo: tipoFirmaSchema,
  nombre: z.string(),
  cargo: z.string().nullable().optional(),
  usuarioId: z.number().nullable().optional(),
  usuarioNombre: z.string().nullable().optional(),
  firmadoAt: z.string().nullable().optional()
});

export const solicitudPagoSchema = z.object({
  id: z.string(),
  empresa: z.string(),
  anio: numero,
  mes: numero,
  numero,
  fecha: z.string(),
  solicitadoPor: z.string().default(""),
  cotizacion: z.string().nullable().optional(),
  destino: z.string().nullable().optional(),
  informeUso: z.string().nullable().optional(),
  observaciones: z.string().nullable().optional(),
  total: numero,
  proveedorId: z.number().nullable().optional(),
  compraId: z.string().nullable().optional(),
  beneficiarioNombre: z.string(),
  beneficiarioNit: z.string().nullable().optional(),
  banco: z.string().nullable().optional(),
  cuenta: z.string().nullable().optional(),
  estado: estadoSolicitudSchema,
  fechaPago: z.string().nullable().optional(),
  referenciaPago: z.string().nullable().optional(),
  pagadoAt: z.string().nullable().optional(),
  tipoDocumento: tipoDocumentoSolicitudSchema.nullable().optional(),
  numeroFactura: z.string().nullable().optional(),
  estadoEntrega: estadoEntregaSchema,
  notaEntrega: z.string().nullable().optional(),
  motivoAnulacion: z.string().nullable().optional(),
  paraAlmacen: z.boolean().optional(),
  anuladoAt: z.string().nullable().optional(),
  createdAt: z.string(),
  proveedor: z.object({ id: z.number(), nombre: z.string() }).nullable().optional(),
  compra: z
    .object({
      id: z.string(),
      estado: z.string(),
      tipoDocumento: z.string().nullable().optional(),
      numeroFactura: z.string().nullable().optional(),
      proveedor: z.object({ nombre: z.string() }).nullable().optional()
    })
    .nullable()
    .optional(),
  items: z.array(itemSolicitudSchema),
  firmas: z.array(firmaSolicitudSchema)
});

// Solo interesa que haya salido bien (la solicitud ya no existe)
export const eliminarResponseSchema = z.object({
  success: z.boolean().optional().default(true),
  data: z.unknown()
});

export const solicitudResponseSchema = z.object({
  success: z.boolean().optional().default(true),
  data: solicitudPagoSchema
});

export const solicitudesListResponseSchema = z.object({
  success: z.boolean().optional().default(true),
  data: z.array(solicitudPagoSchema),
  meta: z
    .object({
      page: numero.optional(),
      limit: numero.optional(),
      total: numero,
      totalPages: numero.optional()
    })
    .optional()
});

const conteoEstados = z.object({
  BORRADOR: numero,
  SOLICITADA: numero,
  PAGADA: numero,
  ANULADA: numero
});

export const resumenResponseSchema = z.object({
  success: z.boolean().optional().default(true),
  data: z.object({
    total: numero,
    estados: conteoEstados,
    montos: conteoEstados,
    pagadasSinDocumento: numero,
    pagadasPorEntregar: numero
  })
});

export const defaultsResponseSchema = z.object({
  success: z.boolean().optional().default(true),
  data: z.object({
    siguienteNumero: numero,
    solicitadoPor: z.string(),
    firmas: z.record(z.string(), z.object({ nombre: z.string(), cargo: z.string().nullable() })),
    predeterminadosGuardados: z.boolean().optional().default(false)
  })
});

export const beneficiarioSchema = z.object({
  nombre: z.string(),
  nit: z.string().nullable(),
  banco: z.string().nullable(),
  cuenta: z.string().nullable(),
  proveedorId: z.number().nullable(),
  cuentas: z.array(z.object({ id: z.number(), banco: z.string(), cuenta: z.string() })).optional().default([]),
  origen: z.enum(["solicitud", "proveedor"])
});

export const beneficiariosResponseSchema = z.object({
  success: z.boolean().optional().default(true),
  data: z.array(beneficiarioSchema)
});

// ── Lo que se envía ──────────────────────────────────────────────────────────

export const asignacionPayloadSchema = z.object({
  pedidoLineaId: z.string().min(1),
  cantidad: z.number().positive("La cantidad debe ser mayor a cero"),
  montoBs: z.number().min(0, "El monto no puede ser negativo"),
  // «Es todo lo que había»: lo que falta de esta línea ya no se comprará
  cerrarFaltante: z.boolean().optional()
});

export const itemPayloadSchema = z
  .object({
    referencia: z.string().optional().nullable(),
    // Con pedidos se puede dejar vacía: se arma con los nombres de lo pedido
    descripcion: z.string().trim(),
    documento: z.string().trim().nullable().optional(),
    pedidos: z.array(asignacionPayloadSchema).optional(),
    cantidad: z.number().positive("La cantidad debe ser mayor a cero"),
    precioUnit: z.number().min(0, "El precio no puede ser negativo"),
    descuento: z.number().min(0)
  })
  .refine((item) => item.descripcion.length > 0 || (item.pedidos?.length ?? 0) > 0, "Cada ítem necesita su descripción");

const firmaTextoPayload = z.object({ nombre: z.string(), cargo: z.string().nullable().optional() });

export const solicitudPayloadSchema = z.object({
  empresa: z.enum(["MARTE", "EMUSA"]).optional(),
  fecha: z.string().min(8, "Elige la fecha"),
  numero: z.number().int().positive().optional(),
  solicitadoPor: z.string(),
  cotizacion: z.string().nullable().optional(),
  destino: z.string().nullable().optional(),
  informeUso: z.string().nullable().optional(),
  observaciones: z.string().nullable().optional(),
  proveedorId: z.number().int().positive().nullable().optional(),
  compraId: z.string().nullable().optional(),
  beneficiarioNombre: z.string().trim().min(1, "El beneficiario es obligatorio"),
  beneficiarioNit: z.string().nullable().optional(),
  banco: z.string().nullable().optional(),
  cuenta: z.string().nullable().optional(),
  items: z.array(itemPayloadSchema).min(1, "Agrega al menos un ítem"),
  paraAlmacen: z.boolean().optional(),
  // Si se creó leyendo una factura, queda registrada con su número
  tipoDocumento: tipoDocumentoSolicitudSchema.nullable().optional(),
  numeroFactura: z.string().nullable().optional(),
  guardarFirmantes: z.boolean().optional(),
  firmas: z
    .object({
      ELABORADO: firmaTextoPayload.optional(),
      REVISADO: firmaTextoPayload.optional(),
      VISTO_BUENO: firmaTextoPayload.optional(),
      ADMINISTRADOR: firmaTextoPayload.optional()
    })
    .optional()
});

export const facturaPayloadSchema = z.object({
  tipoDocumento: tipoDocumentoSolicitudSchema.nullable(),
  numeroFactura: z.string().nullable().optional()
});

export const entregaPayloadSchema = z.object({
  estadoEntrega: estadoEntregaSchema,
  notaEntrega: z.string().nullable().optional()
});

export const pagarPayloadSchema = z.object({
  fechaPago: z.string().min(8, "Elige la fecha del pago"),
  referenciaPago: z.string().nullable().optional()
});

export const anularPayloadSchema = z.object({
  motivo: z.string().trim().min(3, "Escribe el motivo de la anulación")
});

export const solicitudesQuerySchema = z.object({
  empresa: z.enum(["MARTE", "EMUSA"]).optional(),
  anio: z.number().int().optional(),
  mes: z.number().int().optional(),
  desde: z.string().optional(),
  hasta: z.string().optional(),
  estado: estadoSolicitudSchema.optional(),
  factura: z.enum(["PENDIENTE", "FACTURA", "RECIBO", "SIN_DOCUMENTO"]).optional(),
  entrega: estadoEntregaSchema.optional(),
  busqueda: z.string().optional(),
  sinPaginar: z.boolean().optional()
});

export type SolicitudPago = z.infer<typeof solicitudPagoSchema>;
export type ItemSolicitud = z.infer<typeof itemSolicitudSchema>;
export type AsignacionSolicitud = ItemSolicitud["asignaciones"][number];
export type FirmaSolicitud = z.infer<typeof firmaSolicitudSchema>;
export type TipoFirma = z.infer<typeof tipoFirmaSchema>;
export type EstadoSolicitud = z.infer<typeof estadoSolicitudSchema>;
export type EstadoEntrega = z.infer<typeof estadoEntregaSchema>;
export type TipoDocumentoSolicitud = z.infer<typeof tipoDocumentoSolicitudSchema>;
export type SolicitudPayload = z.infer<typeof solicitudPayloadSchema>;
export type FacturaPayload = z.infer<typeof facturaPayloadSchema>;
export type EntregaPayload = z.infer<typeof entregaPayloadSchema>;
export type PagarPayload = z.infer<typeof pagarPayloadSchema>;
export type ResumenSolicitudes = z.infer<typeof resumenResponseSchema>["data"];
export type DefaultsSolicitud = z.infer<typeof defaultsResponseSchema>["data"];
export type Beneficiario = z.infer<typeof beneficiarioSchema>;
export type SolicitudesQuery = z.infer<typeof solicitudesQuerySchema>;
