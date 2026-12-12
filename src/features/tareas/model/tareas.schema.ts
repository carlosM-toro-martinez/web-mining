import { z } from "zod";

export const estadoTareaSchema = z.enum(["PENDIENTE", "EN_PROCESO", "COMPLETADA", "CANCELADA"]);
export const prioridadTareaSchema = z.enum(["BAJA", "MEDIA", "ALTA"]);
export const estadoParteSchema = z.enum(["BORRADOR", "ENTREGADO", "REVISADO"]);

export type EstadoTarea = z.infer<typeof estadoTareaSchema>;
export type PrioridadTarea = z.infer<typeof prioridadTareaSchema>;
export type EstadoParte = z.infer<typeof estadoParteSchema>;

const envelope = <T extends z.ZodType>(data: T) => z.object({ success: z.boolean().optional(), data });

export const tareaSchema = z.object({
  id: z.number(),
  titulo: z.string(),
  descripcion: z.string().nullable(),
  fecha: z.string(),
  fechaLimite: z.string().nullable(),
  // Horas, nota y avance del día que se está mostrando (si hubo reporte ese día)
  horaInicio: z.string().nullable(),
  horaFin: z.string().nullable(),
  nota: z.string().nullable(),
  avance: z.number(),
  avanceActual: z.number(),
  reportes: z.array(
    z.object({
      fecha: z.string(),
      horaInicio: z.string().nullable(),
      horaFin: z.string().nullable(),
      avance: z.number(),
      nota: z.string().nullable()
    })
  ),
  estado: estadoTareaSchema,
  prioridad: prioridadTareaSchema,
  asignadoAId: z.number(),
  asignadoANombre: z.string(),
  creadoPorId: z.number(),
  creadoPorNombre: z.string(),
  areaId: z.number().nullable(),
  areaNombre: z.string().nullable(),
  atrasada: z.boolean(),
  puedeActualizar: z.boolean(),
  puedeEditarTodo: z.boolean(),
  puedeEliminar: z.boolean()
});
export type Tarea = z.infer<typeof tareaSchema>;

export const contextoSchema = z.object({
  usuario: z.object({
    id: z.number(),
    nombre: z.string(),
    role: z.string(),
    areaId: z.number().nullable(),
    areaNombre: z.string().nullable()
  }),
  global: z.boolean(),
  asignarGlobal: z.boolean(),
  gestionaAreas: z.boolean(),
  esJefe: z.boolean(),
  areasJefe: z.array(z.object({ id: z.number(), nombre: z.string() })),
  hoy: z.string()
});
export type TareasContexto = z.infer<typeof contextoSchema>;

export const equipoSchema = z.object({
  usuarios: z.array(
    z.object({
      id: z.number(),
      nombre: z.string(),
      role: z.string(),
      areaId: z.number().nullable(),
      areaNombre: z.string().nullable(),
      puedeAsignar: z.boolean()
    })
  ),
  areas: z.array(z.object({ id: z.number(), nombre: z.string() }))
});
export type Equipo = z.infer<typeof equipoSchema>;

export const parteSchema = z.object({
  fecha: z.string(),
  usuario: z.object({
    id: z.number(),
    nombre: z.string(),
    role: z.string(),
    areaId: z.number().nullable(),
    areaNombre: z.string().nullable(),
    jefeNombre: z.string().nullable()
  }),
  parte: z.object({
    estado: estadoParteSchema,
    sugerencias: z.string(),
    observaciones: z.string(),
    nota: z.string(),
    entregadoAt: z.string().nullable(),
    revisadoAt: z.string().nullable(),
    revisadoPorNombre: z.string().nullable()
  }),
  superiores: z.array(z.object({ id: z.number(), nombre: z.string() })),
  comentarios: z.array(
    z.object({
      id: z.number(),
      tipo: z.enum(["COMENTARIO", "DEVOLUCION", "REVISION", "ENTREGA"]),
      texto: z.string(),
      createdAt: z.string(),
      autorId: z.number(),
      autorNombre: z.string(),
      esMio: z.boolean()
    })
  ),
  tareas: z.array(tareaSchema),
  resumen: z.object({ total: z.number(), completadas: z.number(), avance: z.number() }),
  atrasadas: z.number(),
  permisos: z.object({
    puedeComentar: z.boolean(),
    puedeAsignar: z.boolean(),
    puedeEditarParte: z.boolean(),
    puedeEntregar: z.boolean(),
    puedeRevisar: z.boolean(),
    puedeDevolver: z.boolean()
  })
});
export type ParteDiario = z.infer<typeof parteSchema>;

const grupoSchema = z.object({
  total: z.number(),
  completadas: z.number(),
  enProceso: z.number(),
  pendientes: z.number(),
  avance: z.number()
});

export const resumenSchema = z.object({
  desde: z.string(),
  hasta: z.string(),
  hoy: z.string(),
  kpis: z.object({
    total: z.number(),
    completadas: z.number(),
    enProceso: z.number(),
    pendientes: z.number(),
    canceladas: z.number(),
    atrasadas: z.number(),
    avancePromedio: z.number(),
    cumplimiento: z.number(),
    partesEntregados: z.number(),
    partesRevisados: z.number(),
    partesPorRevisar: z.number()
  }),
  porEstado: z.array(z.object({ estado: estadoTareaSchema, cantidad: z.number() })),
  porPrioridad: z.array(z.object({ prioridad: prioridadTareaSchema, cantidad: z.number() })),
  porDia: z.array(z.object({ fecha: z.string(), total: z.number(), completadas: z.number(), avance: z.number() })),
  porArea: z.array(
    grupoSchema.extend({ areaId: z.number(), nombre: z.string(), cumplimiento: z.number() })
  ),
  porPersona: z.array(
    grupoSchema.extend({
      userId: z.number(),
      nombre: z.string(),
      areaNombre: z.string().nullable(),
      atrasadas: z.number(),
      cumplimiento: z.number(),
      partesEntregados: z.number(),
      partesRevisados: z.number()
    })
  ),
  areas: z.array(z.object({ id: z.number(), nombre: z.string() }))
});
export type ResumenTareas = z.infer<typeof resumenSchema>;

export const areaSchema = z.object({
  id: z.number(),
  nombre: z.string(),
  // Sigla con que se codifican sus pedidos (SIS 1/11-12-2026)
  codigo: z.string().nullable().default(null),
  activo: z.boolean(),
  jefe: z.object({ id: z.number(), nombre: z.string(), email: z.string().optional() }).nullable(),
  miembros: z.array(z.object({ id: z.number(), nombre: z.string(), role: z.string() })),
  // Además del jefe, quienes pueden hacer pedidos de esta área
  pedidores: z.array(z.object({ id: z.number(), nombre: z.string(), role: z.string() })).default([])
});
export type Area = z.infer<typeof areaSchema>;

export const usuarioAreaSchema = z.object({
  id: z.number(),
  nombre: z.string(),
  role: z.string(),
  areaId: z.number().nullable()
});

export const organigramaSchema = z.object({
  areas: z.array(z.object({ id: z.number(), nombre: z.string(), jefeId: z.number().nullable() })),
  usuarios: z.array(
    z.object({
      id: z.number(),
      nombre: z.string(),
      role: z.string(),
      areaId: z.number().nullable(),
      superiorIds: z.array(z.number()),
      superiorIdsElegidos: z.array(z.number())
    })
  )
});
export type Organigrama = z.infer<typeof organigramaSchema>;
export const organigramaResponseSchema = envelope(organigramaSchema);

export const contextoResponseSchema = envelope(contextoSchema);
export const equipoResponseSchema = envelope(equipoSchema);
export const parteResponseSchema = envelope(parteSchema);
export const tareasResponseSchema = envelope(z.array(tareaSchema));
export const tareaResponseSchema = envelope(tareaSchema);
export const resumenResponseSchema = envelope(resumenSchema);
export const areasResponseSchema = envelope(z.array(areaSchema));
export const usuariosAreasResponseSchema = envelope(z.array(usuarioAreaSchema));
export const okResponseSchema = z.object({ success: z.boolean().optional() }).passthrough();
export const arrastrarResponseSchema = envelope(z.object({ movidas: z.number() }));

export interface TareaPayload {
  titulo: string;
  descripcion?: string | null;
  fecha: string;
  fechaLimite?: string | null;
  avance?: number;
  estado?: EstadoTarea;
  prioridad?: PrioridadTarea;
  asignadoAId?: number;
  // Lo pone el teléfono al crear sin internet, para que un reenvío no duplique la tarea
  clienteId?: string;
}

export interface ReporteDiaPayload {
  fecha: string;
  horaInicio?: string | null;
  horaFin?: string | null;
  avance?: number;
  estado?: EstadoTarea;
  nota?: string | null;
}
export type TareaUpdatePayload = Partial<TareaPayload>;

export interface TareasQuery {
  desde?: string;
  hasta?: string;
  userId?: number;
  areaId?: number;
  estado?: EstadoTarea;
  abiertas?: boolean;
}

export interface ResumenQuery {
  desde: string;
  hasta: string;
  userId?: number;
  areaId?: number;
}

// ── Tabla de partes ──────────────────────────────────────────────────────────
export const filaParteSchema = z.object({
  userId: z.number(),
  fecha: z.string(),
  nombre: z.string(),
  area: z.string().nullable(),
  estado: estadoParteSchema,
  devuelto: z.boolean(),
  tareas: z.number(),
  completadas: z.number(),
  avance: z.number(),
  entregadoAt: z.string().nullable(),
  revisadoPorNombre: z.string().nullable(),
  comentarios: z.number(),
  ultimoComentario: z.object({ autor: z.string(), texto: z.string(), tipo: z.string() }).nullable()
});
export type FilaParte = z.infer<typeof filaParteSchema>;

export const partesResponseSchema = z.object({
  success: z.boolean().optional(),
  data: z.object({
    filas: z.array(filaParteSchema),
    resumen: z.object({ porRevisar: z.number(), devueltos: z.number(), revisados: z.number(), sinEntregar: z.number() })
  })
});

export interface PartesQuery {
  ambito: "mios" | "equipo";
  desde: string;
  hasta: string;
  estado?: "BORRADOR" | "ENTREGADO" | "REVISADO" | "DEVUELTO" | "SIN_ENTREGAR" | undefined;
  userId?: number | undefined;
}

// ── Notificaciones ───────────────────────────────────────────────────────────
export const notificacionesResponseSchema = z.object({
  success: z.boolean().optional(),
  data: z.object({
    noLeidas: z.number(),
    items: z.array(
      z.object({
        id: z.number(),
        tipo: z.string(),
        titulo: z.string(),
        mensaje: z.string().nullable(),
        enlace: z.string().nullable(),
        leida: z.boolean(),
        createdAt: z.string()
      })
    )
  })
});
export type Notificacion = z.infer<typeof notificacionesResponseSchema>["data"]["items"][number];
