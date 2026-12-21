import { systemStatusEndpoints } from "@/shared/api/endpoints/systemStatus.endpoints";
import { kardexValoradoEndpoints } from "@/shared/api/endpoints/kardexValorado.endpoints";
import { authEndpoints } from "@/shared/api/endpoints/auth.endpoints";
import { categoriasInventarioEndpoints } from "@/shared/api/endpoints/categoriasInventario.endpoints";
import { productosEndpoints } from "@/shared/api/endpoints/productos.endpoints";
import { contabilidadEndpoints } from "@/shared/api/endpoints/contabilidad.endpoints";
import { valesEndpoints } from "@/shared/api/endpoints/vales.endpoints";
import { movimientosEndpoints } from "@/shared/api/endpoints/movimientos.endpoints";
import { comprasEndpoints } from "@/shared/api/endpoints/compras.endpoints";
import { proveedoresEndpoints } from "@/shared/api/endpoints/proveedores.endpoints";
import { facturasElectronicasEndpoints } from "@/shared/api/endpoints/facturasElectronicas.endpoints";
import { solicitudesPagoEndpoints } from "@/shared/api/endpoints/solicitudesPago.endpoints";
import { reportesEndpoints } from "@/shared/api/endpoints/reportes.endpoints";
import { pedidosEndpoints } from "@/shared/api/endpoints/pedidos.endpoints";
import { inventarioImportEndpoints } from "@/shared/api/endpoints/inventarioImport.endpoints";
import { notificacionesEndpoints, tareasEndpoints } from "@/shared/api/endpoints/tareas.endpoints";
import { actividadesExtraEndpoints } from "@/shared/api/endpoints/actividadesExtra.endpoints";
import { eppEndpoints } from "@/shared/api/endpoints/epp.endpoints";
import { ambientalEndpoints } from "@/shared/api/endpoints/ambiental.endpoints";
import { parametrosLogisticaEndpoints } from "@/shared/api/endpoints/parametrosLogistica.endpoints";
import { transportistasEndpoints } from "@/shared/api/endpoints/transportistas.endpoints";
import { flotaEndpoints } from "@/shared/api/endpoints/flota.endpoints";
import { lotesDespachoEndpoints } from "@/shared/api/endpoints/lotesDespacho.endpoints";
import { formulario101Endpoints } from "@/shared/api/endpoints/formulario101.endpoints";
import { liquidacionesEndpoints } from "@/shared/api/endpoints/liquidaciones.endpoints";
import { logisticaReportesEndpoints } from "@/shared/api/endpoints/logisticaReportes.endpoints";
import { logisticaResetEndpoints } from "@/shared/api/endpoints/logisticaReset.endpoints";
import { cajaChicaEndpoints } from "@/shared/api/endpoints/cajaChica.endpoints";
import { gastoCajaEndpoints } from "@/shared/api/endpoints/gastoCaja.endpoints";
import { rendicionCajaEndpoints } from "@/shared/api/endpoints/rendicionCaja.endpoints";
import { reportesCajaChicaEndpoints } from "@/shared/api/endpoints/reportesCajaChica.endpoints";

export const apiEndpoints = {
  auth: authEndpoints,
  systemStatus: systemStatusEndpoints,
  kardexValorado: kardexValoradoEndpoints,
  categoriasInventario: categoriasInventarioEndpoints,
  productos: productosEndpoints,
  contabilidad: contabilidadEndpoints,
  vales: valesEndpoints,
  movimientos: movimientosEndpoints,
  compras: comprasEndpoints,
  proveedores: proveedoresEndpoints,
  solicitudesPago: solicitudesPagoEndpoints,
  facturasElectronicas: facturasElectronicasEndpoints,
  reportes: reportesEndpoints,
  pedidos: pedidosEndpoints,
  inventarioImport: inventarioImportEndpoints,
  epp: eppEndpoints,
  tareas: tareasEndpoints,
  notificaciones: notificacionesEndpoints,
  actividadesExtra: actividadesExtraEndpoints,
  ambiental: ambientalEndpoints,
  parametrosLogistica: parametrosLogisticaEndpoints,
  transportistas: transportistasEndpoints,
  flota: flotaEndpoints,
  lotesDespacho: lotesDespachoEndpoints,
  formulario101: formulario101Endpoints,
  liquidaciones: liquidacionesEndpoints,
  logisticaReportes: logisticaReportesEndpoints,
  logisticaReset: logisticaResetEndpoints,
  cajaChica: cajaChicaEndpoints,
  gastoCaja: gastoCajaEndpoints,
  rendicionCaja: rendicionCajaEndpoints,
  reportesCajaChica: reportesCajaChicaEndpoints
} as const;
