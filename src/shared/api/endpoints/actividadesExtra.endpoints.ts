export const actividadesExtraEndpoints = {
  contexto: "/api/actividades-extra/contexto",
  personas: "/api/actividades-extra/personas",
  lista: "/api/actividades-extra",
  porId: (id: number | string) => `/api/actividades-extra/${id}`,
  confirmar: (id: number | string) => `/api/actividades-extra/${id}/confirmar`,
  cancelar: (id: number | string) => `/api/actividades-extra/${id}/cancelar`,
  seguimiento: (id: number | string) => `/api/actividades-extra/${id}/seguimiento`
} as const;
