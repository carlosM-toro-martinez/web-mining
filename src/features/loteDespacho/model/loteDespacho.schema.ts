import { z } from "zod";

export const estadoLoteDespachoSchema = z.enum([
  "REGISTRADO",
  "EN_TRANSITO",
  "EN_BALANZA",
  "PESADO",
  "ACOPIADO",
  "LIQUIDADO",
  "ANULADO"
]);

export const estadoFormulario101Schema = z.enum(["DISPONIBLE", "VINCULADO", "ANULADO"]);
export const tipoCombustibleViajeSchema = z.enum(["CON_COMBUSTIBLE", "SIN_COMBUSTIBLE"]);

export const NIVELES_LOTE = ["La Moza", "Nivel 0", "Nivel 40", "Nivel 80"] as const;
export const nivelLoteSchema = z.enum(NIVELES_LOTE);
export type NivelLote = z.infer<typeof nivelLoteSchema>;

// Lotes viejos pueden traer el nivel escrito a mano ("MOSA", "0"): se lleva
// al valor válido para que el selector lo muestre y "Editar" no lo rechace.
export function normalizarNivel(nivel: string | null | undefined): NivelLote | "" {
  const limpio = (nivel ?? "").trim().toUpperCase();
  if (!limpio) return "";
  if (["MOSA", "MOZA", "LA MOSA", "LA MOZA"].includes(limpio)) return "La Moza";
  const numero = limpio.replace(/^NIVEL\s*/, "");
  return (NIVELES_LOTE.find((n) => n === `Nivel ${numero}`) ?? "") as NivelLote | "";
}

const refConNombre = z.object({ id: z.number().int().positive(), nombre: z.string().min(1) });
const transportistaRef = z.object({ id: z.number().int().positive(), nombreORazonSocial: z.string().min(1) });
const vehiculoRef = z.object({ id: z.number().int().positive(), placa: z.string().min(1), tipo: z.string().min(1) });
const choferRef = z.object({ id: z.number().int().positive(), nombre: z.string().min(1) });

export const conocimientoCargaSchema = z.object({
  id: z.string().min(1),
  fecha: z.string(),
  detalleCarga: z.string().min(1),
  descripcion: z.string().nullable().optional(),
  observaciones: z.string().nullable().optional(),
  copiasEmitidas: z.record(z.string(), z.boolean()).or(z.unknown()),
  createdAt: z.string()
});

export const formulario101RefSchema = z.object({
  id: z.string().min(1),
  codigo: z.string().min(1),
  fecha: z.string(),
  estado: estadoFormulario101Schema,
  loteId: z.string().nullable().optional(),
  createdAt: z.string(),
  anulacion: z
    .object({ id: z.string().min(1), motivo: z.string().min(1), peticionEnviada: z.boolean(), createdAt: z.string() })
    .nullable()
    .optional()
});

export const pesajeIngenioSchema = z.object({
  id: z.string().min(1),
  tonelajeBruto: z.union([z.string(), z.number()]),
  tonelajeTara: z.union([z.string(), z.number()]),
  tonelajeNeto: z.union([z.string(), z.number()]),
  fechaPesaje: z.string(),
  observaciones: z.string().nullable().optional()
});

export const anulacionLoteSchema = z.object({
  id: z.string().min(1),
  motivo: z.string().min(1),
  createdAt: z.string()
});

export const transbordoLoteSchema = z.object({
  id: z.string().min(1),
  vehiculoOriginal: vehiculoRef.optional(),
  vehiculoNuevo: vehiculoRef.optional(),
  choferNuevo: choferRef.nullable().optional(),
  motivo: z.string().min(1),
  createdAt: z.string()
});

export const loteDespachoSchema = z.object({
  id: z.string().min(1),
  correlativo: z.string().min(1),
  municipioOrigenId: z.number().int().positive(),
  transportistaId: z.number().int().positive(),
  vehiculoId: z.number().int().positive(),
  choferId: z.number().int().positive(),
  tipoMineralId: z.number().int().positive(),
  destinoIngenioId: z.number().int().positive(),
  nivel: z.string().nullable().optional(),
  // Código que el ingenio le asigna al viaje en su balanza.
  codigoIngenio: z.string().nullable().optional(),
  incluyeCombustible: tipoCombustibleViajeSchema,
  combustibleAsignadoLitros: z.union([z.string(), z.number()]).nullable().optional(),
  combustibleEntregadoLitros: z.union([z.string(), z.number()]).nullable().optional(),
  fechaDespachoReal: z.string(),
  fechaDocumentalFiscal: z.string(),
  estadoLote: estadoLoteDespachoSchema,
  createdAt: z.string(),
  municipioOrigen: refConNombre.optional(),
  transportista: transportistaRef.optional(),
  vehiculo: vehiculoRef.optional(),
  chofer: choferRef.optional(),
  tipoMineral: refConNombre.optional(),
  destinoIngenio: refConNombre.optional(),
  conocimientoCarga: conocimientoCargaSchema.nullable().optional(),
  formulario101: formulario101RefSchema.nullable().optional(),
  pesaje: pesajeIngenioSchema.nullable().optional(),
  anulacion: anulacionLoteSchema.nullable().optional(),
  transbordos: z.array(transbordoLoteSchema).optional()
});

export const createLoteDespachoPayloadSchema = z.object({
  municipioOrigenId: z.number().int().positive("Debes elegir un municipio de origen."),
  transportistaId: z.number().int().positive("Debes elegir un transportista."),
  vehiculoId: z.number().int().positive("Debes elegir un vehículo disponible."),
  choferId: z.number().int().positive("Debes elegir un chofer."),
  tipoMineralId: z.number().int().positive("Debes elegir un tipo de mineral."),
  destinoIngenioId: z.number().int().positive("Debes elegir un ingenio destino."),
  nivel: nivelLoteSchema,
  incluyeCombustible: tipoCombustibleViajeSchema.optional(),
  combustibleAsignadoLitros: z.number().nonnegative("Los litros no pueden ser negativos.").optional(),
  fechaDespachoReal: z.string().min(1, "La fecha de despacho real es obligatoria."),
  fechaDocumentalFiscal: z.string().trim().optional(),
  conocimientoFecha: z.string().trim().optional(),
  detalleCarga: z.string().trim().optional(),
  descripcion: z.string().trim().optional(),
  observaciones: z.string().trim().optional()
});

export const updateLoteDespachoPayloadSchema = z.object({
  municipioOrigenId: z.number().int().positive().optional(),
  transportistaId: z.number().int().positive().optional(),
  vehiculoId: z.number().int().positive().optional(),
  choferId: z.number().int().positive().optional(),
  tipoMineralId: z.number().int().positive().optional(),
  destinoIngenioId: z.number().int().positive().optional(),
  nivel: nivelLoteSchema.nullable().optional(),
  codigoIngenio: z.string().trim().max(60, "El código de ingenio es muy largo (máximo 60 caracteres).").nullable().optional(),
  incluyeCombustible: tipoCombustibleViajeSchema.optional(),
  combustibleAsignadoLitros: z.number().nonnegative("Los litros no pueden ser negativos.").nullable().optional(),
  fechaDespachoReal: z.string().trim().optional(),
  fechaDocumentalFiscal: z.string().trim().optional(),
  numeroCorrelativo: z.number().int().positive("El N° debe ser mayor a cero.").optional(),
  detalleCarga: z.string().trim().min(1).optional(),
  descripcion: z.string().trim().nullable().optional(),
  observaciones: z.string().trim().nullable().optional(),
  tonelajeBruto: z.number().positive("El tonelaje bruto debe ser mayor a cero.").optional(),
  tonelajeTara: z.number().nonnegative("El tara no puede ser negativo.").optional(),
  tonelajeNeto: z.number().positive("El neto debe ser mayor a cero.").optional()
});

export const avanzarEstadoLotePayloadSchema = z.object({
  estado: z.enum(["EN_TRANSITO", "EN_BALANZA"]),
  codigoIngenio: z.string().trim().max(60, "El código de ingenio es muy largo (máximo 60 caracteres).").optional()
});

export const corregirEstadoLotePayloadSchema = z.object({
  estado: z.enum(["EN_TRANSITO", "EN_BALANZA"]),
  motivo: z.string().trim().min(5, "Explica el motivo de la corrección (mínimo 5 letras).")
});

export const registrarPesajePayloadSchema = z.object({
  tonelajeBruto: z.number().positive("El tonelaje bruto debe ser mayor a cero."),
  tonelajeTara: z.number().nonnegative("El tara no puede ser negativo."),
  tonelajeNeto: z.number().positive("El neto debe ser mayor a cero.").optional(),
  observaciones: z.string().trim().optional(),
  codigoIngenio: z.string().trim().max(60, "El código de ingenio es muy largo (máximo 60 caracteres).").optional()
});

export const registrarCombustibleEntregadoPayloadSchema = z.object({
  combustibleEntregadoLitros: z.number().nonnegative("Los litros no pueden ser negativos.")
});

export const anularLotePayloadSchema = z.object({
  motivo: z.string().trim().min(1, "Debes indicar el motivo de la anulación."),
  // true = el número del lote queda libre y lo toma el próximo lote.
  liberarCorrelativo: z.boolean().optional()
});

export const transbordarLotePayloadSchema = z.object({
  vehiculoNuevoId: z.number().int().positive("Debes elegir el vehículo que completa el traslado."),
  choferNuevoId: z.number().int().positive().optional(),
  motivo: z.string().trim().min(1, "Debes indicar el motivo del transbordo.")
});

export const filaImportLoteResultadoSchema = z.object({
  fila: z.number(),
  correlativo: z.string().nullable(),
  accion: z.enum(["creado", "actualizado", "omitido", "error"]),
  mensaje: z.string()
});

export const resultadoImportacionLotesSchema = z.object({
  procesadas: z.number(),
  creadas: z.number(),
  actualizadas: z.number().default(0),
  omitidas: z.number(),
  errores: z.number(),
  resultados: z.array(filaImportLoteResultadoSchema)
});

export const importarLotesHistoricoResponseSchema = z.object({
  success: z.boolean(),
  data: resultadoImportacionLotesSchema
});

const loteNivelRef = { id: z.string(), correlativo: z.string(), anio: z.number() };

export const revisionNivelesResponseSchema = z.object({
  success: z.boolean(),
  data: z.object({
    totalLotes: z.number(),
    porCorregir: z.array(z.object({ ...loteNivelRef, nivelActual: z.string(), nivelNuevo: z.string() })),
    noReconocidos: z.array(z.object({ ...loteNivelRef, nivelActual: z.string() })),
    sinNivel: z.array(z.object(loteNivelRef)),
    revisarMunicipio: z.array(z.object({ ...loteNivelRef, municipio: z.string(), nivel: z.string() }))
  })
});

export const normalizarNivelesResponseSchema = z.object({
  success: z.boolean(),
  data: z.object({ corregidos: z.number() })
});

export const loteDespachoListResponseSchema = z.object({
  success: z.boolean(),
  data: z.array(loteDespachoSchema),
  meta: z
    .object({ page: z.number(), limit: z.number(), total: z.number(), totalPages: z.number() })
    .optional()
});
export const loteDespachoResponseSchema = z.object({ success: z.boolean(), data: loteDespachoSchema });

export type EstadoLoteDespacho = z.infer<typeof estadoLoteDespachoSchema>;
export type EstadoFormulario101 = z.infer<typeof estadoFormulario101Schema>;
export type TipoCombustibleViaje = z.infer<typeof tipoCombustibleViajeSchema>;
export type LoteDespacho = z.infer<typeof loteDespachoSchema>;
export type CreateLoteDespachoPayload = z.infer<typeof createLoteDespachoPayloadSchema>;
export type UpdateLoteDespachoPayload = z.infer<typeof updateLoteDespachoPayloadSchema>;
export type AvanzarEstadoLotePayload = z.infer<typeof avanzarEstadoLotePayloadSchema>;
export type CorregirEstadoLotePayload = z.infer<typeof corregirEstadoLotePayloadSchema>;
export type RegistrarPesajePayload = z.infer<typeof registrarPesajePayloadSchema>;
export type RegistrarCombustibleEntregadoPayload = z.infer<typeof registrarCombustibleEntregadoPayloadSchema>;
export type FilaImportLoteResultado = z.infer<typeof filaImportLoteResultadoSchema>;
export type ResultadoImportacionLotes = z.infer<typeof resultadoImportacionLotesSchema>;
export type RevisionNiveles = z.infer<typeof revisionNivelesResponseSchema>["data"];
export type AnularLotePayload = z.infer<typeof anularLotePayloadSchema>;
export type TransbordarLotePayload = z.infer<typeof transbordarLotePayloadSchema>;
