export const facturasElectronicasEndpoints = {
  base: "/api/facturas-electronicas",
  emisores: "/api/facturas-electronicas/emisores",
  estado: "/api/facturas-electronicas/estado",
  sincronizar: "/api/facturas-electronicas/sincronizar",
  conciliacion: "/api/facturas-electronicas/conciliacion",
  aplicarObvios: "/api/facturas-electronicas/conciliacion/obvios",
  vincular: "/api/facturas-electronicas/conciliacion/vincular",
  crearProveedor: "/api/facturas-electronicas/conciliacion/crear",
  crearSinParecido: "/api/facturas-electronicas/conciliacion/crear-sin-parecido",
  pdf: (id: string) => `/api/facturas-electronicas/${id}/pdf`
} as const;
