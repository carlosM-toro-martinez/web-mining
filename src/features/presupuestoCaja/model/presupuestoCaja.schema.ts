import { z } from "zod";

const cajaRef = z.object({ id: z.number().int().positive(), nombre: z.string().min(1) });
const cuentaBancariaRef = z.object({ id: z.number().int().positive(), banco: z.string().min(1), nombreCuenta: z.string().min(1) });
const ingresoDeRemesaRef = z.object({
  id: z.string().min(1),
  monto: z.union([z.string(), z.number()]),
  moneda: z.enum(["BOB", "USD"]),
  fecha: z.string(),
  cuentaBancaria: cuentaBancariaRef.optional()
});

const partidaDeRemesaSchema = z.object({
  id: z.number().int().positive(),
  presupuestoId: z.number().int().positive(),
  descripcion: z.string().min(1),
  montoPresupuestado: z.union([z.string(), z.number()]),
  cantidad: z.string().nullable().optional(),
  activo: z.boolean()
});

export const presupuestoCajaSchema = z.object({
  id: z.number().int().positive(),
  cajaId: z.number().int().positive(),
  anio: z.number().int(),
  mes: z.number().int(),
  nombre: z.string().min(1),
  activo: z.boolean(),
  // "Otros gastos": existe sola cada mes y no recibe dinero del banco.
  esPorDefecto: z.boolean().optional(),
  // Saldo del presupuesto del mes anterior (sale en la solicitud en Excel).
  saldoAnterior: z.union([z.string(), z.number()]).optional(),
  createdAt: z.string(),
  caja: cajaRef.optional(),
  partidas: z.array(partidaDeRemesaSchema).optional(),
  // Ingresos del banco que trajeron la remesa (puede llegar en partes).
  ingresos: z.array(ingresoDeRemesaRef).optional(),
  totalRecibido: z.number().optional(),
  totalPresupuestado: z.number().optional(),
  totalGastado: z.number().optional(),
  saldoAFavor: z.number().optional(),
  porcentajeEjecucion: z.number().optional()
});

export const createPresupuestoCajaPayloadSchema = z.object({
  cajaId: z.number().int().positive("Debes elegir una caja."),
  anio: z.number().int().min(2000).max(2100),
  mes: z.number().int().min(1).max(12),
  nombre: z.string().trim().min(1, "El nombre es obligatorio.")
});

export const updatePresupuestoCajaPayloadSchema = z.object({
  nombre: z.string().trim().min(1).optional(),
  activo: z.boolean().optional()
});

export const duplicarPresupuestoCajaPayloadSchema = z.object({
  anio: z.number().int().min(2000).max(2100),
  mes: z.number().int().min(1).max(12),
  nombre: z.string().trim().min(1).optional(),
  cajaId: z.number().int().positive().optional()
});

export const importarPresupuestoCajaPayloadSchema = z.object({
  cajaId: z.number().int().positive(),
  anio: z.number().int().min(2000).max(2100),
  mes: z.number().int().min(1).max(12),
  nombre: z.string().trim().min(1, "El nombre es obligatorio."),
  saldoAnterior: z.number().min(0).optional(),
  partidas: z
    .array(z.object({ descripcion: z.string().trim().min(1), cantidad: z.string().optional(), monto: z.number().positive() }))
    .min(1, "El Excel no trae ninguna fila con precio.")
});

export const presupuestoCajaListResponseSchema = z.object({ success: z.boolean(), data: z.array(presupuestoCajaSchema) });
export const presupuestoCajaResponseSchema = z.object({ success: z.boolean(), data: presupuestoCajaSchema });
export const presupuestoCajaDeleteResponseSchema = z.object({ success: z.boolean() });

export type PresupuestoCaja = z.infer<typeof presupuestoCajaSchema>;
export type CreatePresupuestoCajaPayload = z.infer<typeof createPresupuestoCajaPayloadSchema>;
export type UpdatePresupuestoCajaPayload = z.infer<typeof updatePresupuestoCajaPayloadSchema>;
export type ImportarPresupuestoCajaPayload = z.infer<typeof importarPresupuestoCajaPayloadSchema>;
export type DuplicarPresupuestoCajaPayload = z.infer<typeof duplicarPresupuestoCajaPayloadSchema>;
