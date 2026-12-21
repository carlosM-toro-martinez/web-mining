import { z } from "zod";

export const tipoActividadSchema = z.enum(["FUERA_DE_HORARIO", "FIN_DE_SEMANA_O_FERIADO", "GUARDIA", "EMERGENCIA", "OTRO"]);
export const estadoActividadSchema = z.enum(["PROGRAMADA", "REALIZADA", "CANCELADA"]);

export type TipoActividad = z.infer<typeof tipoActividadSchema>;
export type EstadoActividad = z.infer<typeof estadoActividadSchema>;

const envelope = <T extends z.ZodType>(data: T) => z.object({ success: z.boolean().optional(), data });

export const actividadSchema = z.object({
  id: z.number(),
  tipo: tipoActividadSchema,
  titulo: z.string(),
  descripcion: z.string().nullable(),
  lugar: z.string().nullable(),
  motivo: z.string().nullable(),
  autorizadoPor: z.string().nullable(),
  fecha: z.string(),
  horaInicio: z.string(),
  horaFin: z.string(),
  estado: estadoActividadSchema,
  areaId: z.number().nullable(),
  areaNombre: z.string().nullable(),
  tareaId: z.number().nullable(),
  tareaTitulo: z.string().nullable(),
  horaInicioReal: z.string().nullable(),
  horaFinReal: z.string().nullable(),
  cierre: z.string().nullable(),
  cerradaAt: z.string().nullable(),
  creadoPorId: z.number(),
  creadoPorNombre: z.string(),
  createdAt: z.string(),
  participantes: z.array(
    z.object({
      id: z.number(),
      nombre: z.string(),
      areaNombre: z.string().nullable(),
      // null = todavía no se confirmó si asistió
      asistio: z.boolean().nullable()
    })
  ),
  seguimiento: z.array(
    z.object({
      id: z.number(),
      tipo: z.enum(["VISTO", "MENSAJE"]),
      texto: z.string().nullable(),
      userId: z.number(),
      autorNombre: z.string(),
      createdAt: z.string()
    })
  ),
  puedeEditar: z.boolean(),
  puedeConfirmar: z.boolean(),
  puedeCancelar: z.boolean(),
  puedeVisto: z.boolean(),
  puedeMensaje: z.boolean()
});

export const contextoActividadesSchema = z.object({
  hoy: z.string(),
  usuario: z.object({ id: z.number(), nombre: z.string(), areaId: z.number().nullable(), areaNombre: z.string().nullable() }),
  puedeVerTodas: z.boolean(),
  puedeRegistrar: z.boolean(),
  puedeSeguimiento: z.boolean(),
  puedeGestionar: z.boolean(),
  recibeAvisos: z.boolean(),
  esJefe: z.boolean(),
  mostrarMenu: z.boolean()
});

export const personasSchema = z.object({
  personas: z.array(z.object({ id: z.number(), nombre: z.string(), areaId: z.number().nullable(), areaNombre: z.string().nullable() }))
});

export const actividadResponseSchema = envelope(actividadSchema);
export const actividadesResponseSchema = envelope(z.object({ items: z.array(actividadSchema) }));
export const contextoActividadesResponseSchema = envelope(contextoActividadesSchema);
export const personasResponseSchema = envelope(personasSchema);

export type Actividad = z.infer<typeof actividadSchema>;
export type ContextoActividades = z.infer<typeof contextoActividadesSchema>;
export type Personas = z.infer<typeof personasSchema>;

export interface ActividadesQuery {
  desde: string;
  hasta: string;
  estado?: EstadoActividad | undefined;
  areaId?: number | undefined;
  userId?: number | undefined;
}

export interface ActividadPayload {
  tipo: TipoActividad;
  titulo: string;
  descripcion?: string | null;
  lugar?: string | null;
  motivo?: string | null;
  autorizadoPor?: string | null;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  areaId?: number | null;
  tareaId?: number | null;
  participantes: number[];
  yaRealizada?: boolean;
  // Lo pone el teléfono al registrar sin internet, para que un reenvío no la duplique
  clienteId?: string;
}

export type ActividadUpdatePayload = Partial<Omit<ActividadPayload, "yaRealizada" | "clienteId">>;

export interface ConfirmarPayload {
  horaInicioReal?: string;
  horaFinReal?: string;
  asistentes: number[];
  cierre?: string | null;
}

export interface SeguimientoPayload {
  tipo: "VISTO" | "MENSAJE";
  texto?: string;
}
