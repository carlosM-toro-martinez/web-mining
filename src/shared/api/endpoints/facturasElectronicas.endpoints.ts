export const facturasElectronicasEndpoints = {
  base: "/api/facturas-electronicas",
  emisores: "/api/facturas-electronicas/emisores",
  estado: "/api/facturas-electronicas/estado",
  sincronizar: "/api/facturas-electronicas/sincronizar",
  pdf: (id: string) => `/api/facturas-electronicas/${id}/pdf`
} as const;
