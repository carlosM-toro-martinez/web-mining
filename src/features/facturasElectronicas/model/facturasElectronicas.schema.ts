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

export const estadoSyncSchema = z.object({
  success: z.boolean().optional().default(true),
  data: z.object({
    configurado: z.boolean(),
    ultimaSyncAt: z.string().nullable(),
    ultimoError: z.string().nullable(),
    total: numero
  })
});

export const resultadoSyncSchema = z.object({
  success: z.boolean().optional().default(true),
  data: z.object({
    revisados: numero,
    facturasNuevas: numero,
    repetidas: numero,
    anulaciones: numero,
    ignorados: numero,
    fallidos: z.array(z.object({ uid: numero, motivo: z.string() }))
  })
});

export const facturasQuerySchema = z.object({
  nit: z.string().optional(),
  estado: z.enum(["VIGENTE", "ANULADA"]).optional(),
  desde: z.string().optional(),
  hasta: z.string().optional(),
  busqueda: z.string().optional(),
  sinPaginar: z.boolean().optional()
});

export type FacturaElectronica = z.infer<typeof facturaElectronicaSchema>;
export type EmisorResumen = z.infer<typeof emisorResumenSchema>;
export type FacturasQuery = z.infer<typeof facturasQuerySchema>;
