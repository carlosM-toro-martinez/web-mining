import { z } from "zod";

const numero = z.coerce.number();

export const lineaFacturaSchema = z.object({
  descripcion: z.string(),
  cantidad: numero,
  unidadMedida: z.string().optional().default(""),
  precioUnitario: numero,
  montoDescuento: numero.optional().default(0),
  subTotal: numero,
  codigoProducto: z.string().optional().default("")
});

export const facturaElectronicaSchema = z.object({
  id: z.string(),
  cuf: z.string(),
  nitEmisor: z.string(),
  razonSocialEmisor: z.string(),
  numeroFactura: numero,
  fechaEmision: z.string(),
  nitComprador: z.string(),
  razonSocialComprador: z.string(),
  montoTotal: numero,
  estado: z.enum(["VIGENTE", "ANULADA"]),
  anuladaAt: z.string().nullable().optional(),
  detalle: z.array(lineaFacturaSchema).catch([]),
  proveedorId: numero.nullable().optional(),
  proveedor: z.object({ id: numero, nombre: z.string() }).nullable().optional()
});

export const facturasListResponseSchema = z.object({
  success: z.boolean().optional().default(true),
  data: z.array(facturaElectronicaSchema),
  meta: z.object({ total: numero, vigentes: numero, anuladas: numero, montoVigente: numero })
});

export const emisorResumenSchema = z.object({
  nitEmisor: z.string(),
  razonSocialEmisor: z.string(),
  proveedor: z.object({ id: numero, nombre: z.string() }).nullable().optional(),
  vigentes: numero,
  anuladas: numero,
  montoVigente: numero,
  ultima: z.string().nullable().optional()
});

export const emisoresResponseSchema = z.object({
  success: z.boolean().optional().default(true),
  data: z.array(emisorResumenSchema)
});

export const progresoSyncSchema = z.object({
  enCurso: z.boolean(),
  total: numero,
  revisados: numero,
  facturasNuevas: numero,
  anulaciones: numero,
  fallidos: numero,
  iniciadoAt: z.string(),
  terminadoAt: z.string().nullable(),
  error: z.string().nullable()
});

export type ProgresoSync = z.infer<typeof progresoSyncSchema>;

export const estadoSyncSchema = z.object({
  success: z.boolean().optional().default(true),
  data: z.object({
    configurado: z.boolean(),
    ultimaSyncAt: z.string().nullable(),
    ultimoError: z.string().nullable(),
    total: numero,
    progreso: progresoSyncSchema.nullable().optional().default(null)
  })
});

// Leer el correo corre en segundo plano: la respuesta es el avance, no el resultado final
export const resultadoSyncSchema = z.object({
  success: z.boolean().optional().default(true),
  data: progresoSyncSchema
});

const proveedorLiteSchema = z.object({
  id: numero,
  nombre: z.string(),
  nit: z.string().nullable().optional(),
  razonSocial: z.string().nullable().optional(),
  lugar: z.string().nullable().optional(),
  contacto: z.string().nullable().optional()
});

export const filaConciliacionSchema = z.object({
  nit: z.string(),
  razonSocial: z.string(),
  nombresSiat: z.array(z.string()),
  facturas: numero,
  vigentes: numero,
  montoVigente: numero,
  proveedor: proveedorLiteSchema.nullable(),
  estado: z.enum(["LIGADO", "POR_CONFIRMAR", "SIN_PROVEEDOR", "CONFLICTO"]),
  candidatos: z.array(proveedorLiteSchema.extend({ motivo: z.enum(["MISMO_NOMBRE", "PARECIDO"]) })),
  obvio: proveedorLiteSchema.nullable()
});

export const conciliacionResponseSchema = z.object({
  success: z.boolean().optional().default(true),
  data: z.object({
    filas: z.array(filaConciliacionSchema),
    soloSistema: z.array(proveedorLiteSchema),
    repetidos: z.array(z.object({ motivos: z.array(z.enum(["MISMO_NIT", "MISMO_NOMBRE", "PARECIDO"])), proveedores: z.array(proveedorLiteSchema) })),
    resumen: z.object({
      emisores: numero,
      ligados: numero,
      porConfirmar: numero,
      sinProveedor: numero,
      obvios: numero,
      soloSistema: numero,
      proveedoresSinNit: numero,
      proveedores: numero
    })
  })
});

export const accionConciliacionResponseSchema = z.object({ success: z.boolean().optional().default(true), data: z.unknown() });

export const facturasQuerySchema = z.object({
  nit: z.string().optional(),
  estado: z.enum(["VIGENTE", "ANULADA"]).optional(),
  desde: z.string().optional(),
  hasta: z.string().optional(),
  busqueda: z.string().optional(),
  sinPaginar: z.boolean().optional()
});

export type FilaConciliacion = z.infer<typeof filaConciliacionSchema>;
export type ProveedorLite = z.infer<typeof proveedorLiteSchema>;
export type FacturaElectronica = z.infer<typeof facturaElectronicaSchema>;
export type EmisorResumen = z.infer<typeof emisorResumenSchema>;
export type FacturasQuery = z.infer<typeof facturasQuerySchema>;
