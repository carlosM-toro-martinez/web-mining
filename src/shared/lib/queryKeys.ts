export const queryKeys = {
  roles: {
    all: ["roles"] as const,
    misPermisos: (userId: number | null) => [...queryKeys.roles.all, "mis-permisos", userId] as const,
    opciones: () => [...queryKeys.roles.all, "opciones"] as const,
    list: () => [...queryKeys.roles.all, "list"] as const,
    catalogo: () => [...queryKeys.roles.all, "catalogo"] as const
  },
  systemStatus: {
    all: ["system-status"] as const,
    detail: () => [...queryKeys.systemStatus.all, "detail"] as const
  },
  kardexValorado: {
    all: ["kardex-valorado"] as const,
    detail: () => [...queryKeys.kardexValorado.all, "detail"] as const
  },
  categoriasInventario: {
    all: ["categorias-inventario"] as const,
    tree: () => [...queryKeys.categoriasInventario.all, "tree"] as const
  },
  productos: {
    all: ["productos"] as const,
    list: (params: {
      page: number;
      limit: number;
      search?: string;
      grupoId?: number;
      subgrupoId?: number;
      cuentaId?: number;
      sinCuenta?: boolean;
    }) => [...queryKeys.productos.all, "list", params] as const
  },
  auth: {
    all: ["auth"] as const,
    users: () => [...queryKeys.auth.all, "users"] as const
  },
  contabilidad: {
    all: ["contabilidad"] as const,
    centrosCosto: () => [...queryKeys.contabilidad.all, "centros-costo"] as const,
    funcionesGasto: () => [...queryKeys.contabilidad.all, "funciones-gasto"] as const,
    sectores: () => [...queryKeys.contabilidad.all, "sectores"] as const,
    cuentas: () => [...queryKeys.contabilidad.all, "cuentas"] as const
  },
  vales: {
    all: ["vales"] as const,
    list: (params?: {
      estado?: string;
      solicitanteId?: number;
      anio?: number;
      mes?: number;
      fechaInicio?: string;
      fechaFin?: string;
      sinPaginar?: boolean;
      page?: number;
      limit?: number;
    }) =>
      [...queryKeys.vales.all, "list", params ?? {}] as const,
    detail: (id: string) => [...queryKeys.vales.all, "detail", id] as const,
    historialSolicitante: (userId: number, page: number, limit: number, productoId?: number) =>
      [...queryKeys.vales.all, "historial-solicitante", userId, page, limit, ...(productoId ? [productoId] : [])] as const
  },
  compras: {
    all: ["compras"] as const,
    list: (params: {
      estado?: string;
      proveedorId?: number;
      anio?: number;
      mes?: number;
      fechaInicio?: string;
      fechaFin?: string;
      sinPaginar?: boolean;
      page: number;
      limit: number;
    }) =>
      [...queryKeys.compras.all, "list", params] as const,
    detail: (id: string) => [...queryKeys.compras.all, "detail", id] as const
  },
  facturasElectronicas: {
    all: ["facturas-electronicas"] as const,
    list: (params: unknown) => [...queryKeys.facturasElectronicas.all, "list", params] as const,
    emisores: (params: unknown) => [...queryKeys.facturasElectronicas.all, "emisores", params] as const,
    estado: () => [...queryKeys.facturasElectronicas.all, "estado"] as const,
    conciliacion: () => [...queryKeys.facturasElectronicas.all, "conciliacion"] as const
  },
  solicitudesPago: {
    all: ["solicitudes-pago"] as const,
    list: (params: unknown) => [...queryKeys.solicitudesPago.all, "list", params] as const,
    detail: (id: string) => [...queryKeys.solicitudesPago.all, "detail", id] as const,
    resumen: (params: unknown) => [...queryKeys.solicitudesPago.all, "resumen", params] as const,
    defaults: (anio: number, mes: number, empresa: string) => [...queryKeys.solicitudesPago.all, "defaults", empresa, anio, mes] as const,
    beneficiarios: (search: string) => [...queryKeys.solicitudesPago.all, "beneficiarios", search] as const
  },
  proveedores: {
    all: ["proveedores"] as const,
    list: (params: { page: number; limit: number; search?: string }) =>
      [...queryKeys.proveedores.all, "list", params] as const,
    detail: (id: number) => [...queryKeys.proveedores.all, "detail", id] as const
  },
  reportes: {
    all: ["reportes"] as const,
    binCard: (
      params: {
        page: number;
        limit: number;
        productoId?: number;
        fechaInicio?: string;
        fechaFin?: string;
        fecha?: string;
      },
      fetchAll: boolean
    ) => [...queryKeys.reportes.all, "bin-card", params, fetchAll] as const,
    binCardValorado: (
      params: {
        page: number;
        limit: number;
        productoId?: number;
        fechaInicio?: string;
        fechaFin?: string;
        fecha?: string;
      },
      fetchAll: boolean
    ) => [...queryKeys.reportes.all, "bin-card-valorado", params, fetchAll] as const,
    stock: (params: { page: number; limit: number; categoriaId?: number }, fetchAll: boolean) =>
      [...queryKeys.reportes.all, "stock", params, fetchAll] as const,
    vales: (
      params: {
        page: number;
        limit: number;
        estado?: string;
        solicitanteId?: number;
        fechaInicio?: string;
        fechaFin?: string;
      },
      fetchAll: boolean
    ) => [...queryKeys.reportes.all, "vales", params, fetchAll] as const,
    compras: (
      params: {
        page: number;
        limit: number;
        estado?: string;
        proveedorId?: number;
        fechaInicio?: string;
        fechaFin?: string;
      },
      fetchAll: boolean
    ) => [...queryKeys.reportes.all, "compras", params, fetchAll] as const,
    comprasDetalle: (
      params: {
        page: number;
        limit: number;
        estado?: string;
        proveedorId?: number;
        fechaInicio?: string;
        fechaFin?: string;
        sinPaginar?: boolean;
      }
    ) => [...queryKeys.reportes.all, "compras-detalle", params] as const,
    comprasProveedor: (
      params: {
        page: number;
        limit: number;
        estado?: string;
        proveedorId?: number;
        fechaInicio?: string;
        fechaFin?: string;
        sinPaginar?: boolean;
      }
    ) => [...queryKeys.reportes.all, "compras-proveedor", params] as const
  },
  pedidos: {
    all: ["pedidos"] as const,
    list: (params: { estado?: string; proveedorId?: number; page: number; limit: number }) =>
      [...queryKeys.pedidos.all, "list", params] as const,
    detail: (id: string) => [...queryKeys.pedidos.all, "detail", id] as const
  },
  movimientos: {
    all: ["movimientos"] as const
  },
  employees: {
    all: ["employees"] as const,
    list: () => [...queryKeys.employees.all, "list"] as const,
    syncQueue: () => [...queryKeys.employees.all, "sync-queue"] as const,
    cuentas: () => [...queryKeys.contabilidad.all, "cuentas"] as const
  },
  parametrosLogistica: {
    all: ["parametros-logistica"] as const,
    municipiosOrigen: () => [...queryKeys.parametrosLogistica.all, "municipios-origen"] as const,
    tiposMineral: () => [...queryKeys.parametrosLogistica.all, "tipos-mineral"] as const,
    ingenios: () => [...queryKeys.parametrosLogistica.all, "ingenios"] as const,
    conceptosLiquidacion: () => [...queryKeys.parametrosLogistica.all, "conceptos-liquidacion"] as const,
    alicuotasRegalia: () => [...queryKeys.parametrosLogistica.all, "alicuotas-regalia"] as const,
    tarifasLiquidacion: () => [...queryKeys.parametrosLogistica.all, "tarifas-liquidacion"] as const,
    preciosCombustible: () => [...queryKeys.parametrosLogistica.all, "precios-combustible"] as const
  },
  transportistas: {
    all: ["transportistas"] as const
  },
  flota: {
    all: ["flota"] as const,
    vehiculos: () => [...queryKeys.flota.all, "vehiculos"] as const,
    vehiculoHistorial: (id: number) => [...queryKeys.flota.all, "vehiculo-historial", id] as const,
    choferes: () => [...queryKeys.flota.all, "choferes"] as const
  },
  lotesDespacho: {
    all: ["lotes-despacho"] as const,
    list: (params: {
      estadoLote?: string;
      transportistaId?: number;
      vehiculoId?: number;
      fechaInicio?: string;
      fechaFin?: string;
      search?: string;
      conObservaciones?: boolean;
      page?: number;
      limit?: number;
    }) => [...queryKeys.lotesDespacho.all, "list", params] as const,
    detail: (id: string) => [...queryKeys.lotesDespacho.all, "detail", id] as const
  },
  formulario101: {
    all: ["formulario-101"] as const,
    list: (params: { estado?: string; loteId?: string }) => [...queryKeys.formulario101.all, "list", params] as const
  },
  liquidaciones: {
    all: ["liquidaciones"] as const,
    list: (params: { transportistaId?: number; estado?: string }) =>
      [...queryKeys.liquidaciones.all, "list", params] as const,
    detail: (id: string) => [...queryKeys.liquidaciones.all, "detail", id] as const,
    preview: (params?: { transportistaId: number; fechaInicio: string; fechaFin: string }) =>
      [...queryKeys.liquidaciones.all, "preview", params ?? {}] as const
  },
  logisticaReportes: {
    all: ["logistica-reportes"] as const,
    cuadroMensual: (params: { municipioId?: number; anio: number; mes: number; nivel?: string }) =>
      [...queryKeys.logisticaReportes.all, "cuadro-mensual", params] as const,
    cierres: (municipioId?: number) => [...queryKeys.logisticaReportes.all, "cierres", municipioId] as const,
    integridadCorrelativo: (params: { municipioId?: number; anio: number; mes: number; nivel?: string }) =>
      [...queryKeys.logisticaReportes.all, "integridad-correlativo", params] as const,
    combustible: (params: { fechaInicio: string; fechaFin: string; municipioId?: number }) =>
      [...queryKeys.logisticaReportes.all, "combustible", params] as const
  },
  parametrosCajaChica: {
    all: ["parametros-caja-chica"] as const,
    cajas: () => [...queryKeys.parametrosCajaChica.all, "cajas"] as const,
    centrosCosto: () => [...queryKeys.parametrosCajaChica.all, "centros-costo"] as const,
    funcionesGasto: () => [...queryKeys.parametrosCajaChica.all, "funciones-gasto"] as const,
    comprobantesGasto: () => [...queryKeys.parametrosCajaChica.all, "comprobantes-gasto"] as const,
    cuentasContables: () => [...queryKeys.parametrosCajaChica.all, "cuentas-contables"] as const,
    conceptosRetencion: () => [...queryKeys.parametrosCajaChica.all, "conceptos-retencion"] as const,
    cuentasBancarias: () => [...queryKeys.parametrosCajaChica.all, "cuentas-bancarias"] as const,
    partidasPresupuesto: (params: { presupuestoId?: number; cajaId?: number; anio?: number; mes?: number }) =>
      [...queryKeys.parametrosCajaChica.all, "partidas-presupuesto", params] as const
  },
  presupuestoCaja: {
    all: ["presupuesto-caja"] as const,
    list: (params: { cajaId?: number; anio?: number; mes?: number; soloActivas?: boolean }) =>
      [...queryKeys.presupuestoCaja.all, "list", params] as const,
    detail: (id: number) => [...queryKeys.presupuestoCaja.all, "detail", id] as const
  },
  movimientoBancoCaja: {
    all: ["movimiento-banco-caja"] as const,
    list: (params: { cajaId?: number; cuentaBancariaId?: number }) =>
      [...queryKeys.movimientoBancoCaja.all, "list", params] as const
  },
  gastoCaja: {
    all: ["gasto-caja"] as const,
    list: (params: { cajaId?: number; estado?: string; page?: number; limit?: number }) =>
      [...queryKeys.gastoCaja.all, "list", params] as const,
    movimientosFondo: (cajaId?: number) => [...queryKeys.gastoCaja.all, "movimientos-fondo", cajaId] as const
  },
  rendicionCaja: {
    all: ["rendicion-caja"] as const,
    list: (params: { cajaId?: number; estado?: string }) => [...queryKeys.rendicionCaja.all, "list", params] as const,
    detail: (id: string) => [...queryKeys.rendicionCaja.all, "detail", id] as const,
    preview: (params: { cajaId?: number; periodoDesde?: string; periodoHasta?: string }) =>
      [...queryKeys.rendicionCaja.all, "preview", params] as const
  },
  reportesCajaChica: {
    all: ["reportes-caja-chica"] as const,
    retenciones: (params: { cajaId?: number; fechaInicio?: string; fechaFin?: string }) =>
      [...queryKeys.reportesCajaChica.all, "retenciones", params] as const,
    impuestos: (params: { cajaId?: number; fechaInicio?: string; fechaFin?: string }) =>
      [...queryKeys.reportesCajaChica.all, "impuestos", params] as const,
    noDeducibles: (params: { cajaId?: number; fechaInicio?: string; fechaFin?: string }) =>
      [...queryKeys.reportesCajaChica.all, "no-deducibles", params] as const,
    desglose: (params: { cajaId?: number; fechaInicio?: string; fechaFin?: string }) =>
      [...queryKeys.reportesCajaChica.all, "desglose", params] as const,
    estadoCuenta: (cajaId?: number, fechaInicio?: string, fechaFin?: string) =>
      [...queryKeys.reportesCajaChica.all, "estado-cuenta", cajaId, fechaInicio, fechaFin] as const,
    estadoCuentaBancaria: (cuentaBancariaId?: number, fechaInicio?: string, fechaFin?: string) =>
      [...queryKeys.reportesCajaChica.all, "estado-cuenta-bancaria", cuentaBancariaId, fechaInicio, fechaFin] as const
  }
};
