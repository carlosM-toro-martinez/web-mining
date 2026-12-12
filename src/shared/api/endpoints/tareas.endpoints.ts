export const tareasEndpoints = {
  contexto: "/api/tareas/contexto",
  equipo: "/api/tareas/equipo",
  parte: "/api/tareas/parte",
  entregarParte: "/api/tareas/parte/entregar",
  revisarParte: "/api/tareas/parte/revisar",
  comentariosParte: "/api/tareas/parte/comentarios",
  partes: "/api/tareas/partes",
  resumen: "/api/tareas/resumen",
  tareas: "/api/tareas/tareas",
  tareaById: (id: number | string) => `/api/tareas/tareas/${id}`,
  reporteTarea: (id: number | string) => `/api/tareas/tareas/${id}/reporte`,
  arrastrar: "/api/tareas/tareas/arrastrar",
  organigrama: "/api/tareas/organigrama",
  organigramaSuperiores: "/api/tareas/organigrama/superiores",
  areas: "/api/tareas/areas",
  areasUsuarios: "/api/tareas/areas/usuarios",
  areaById: (id: number | string) => `/api/tareas/areas/${id}`,
  areaMiembros: (id: number | string) => `/api/tareas/areas/${id}/miembros`,
  areaPedidores: (id: number | string) => `/api/tareas/areas/${id}/pedidores`
} as const;

export const notificacionesEndpoints = {
  lista: "/api/notificaciones",
  leerTodas: "/api/notificaciones/leer-todas",
  leer: (id: number | string) => `/api/notificaciones/${id}/leer`
} as const;
