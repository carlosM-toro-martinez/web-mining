import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/shared/layout/AppShell";
import { HomePage } from "@/pages/home/HomePage";
import { NotFoundPage } from "@/pages/not-found/NotFoundPage";
import { KardexValoradoPage } from "@/pages/kardex-valorado/KardexValoradoPage";
import { InventoryPage } from "@/pages/inventory/InventoryPage";
import { CategoriesPage } from "@/pages/inventory/CategoriesPage";
import { ProductsPage } from "@/pages/inventory/ProductsPage";
import { AccountingPage } from "@/pages/inventory/AccountingPage";
import { ValesPage } from "@/pages/inventory/ValesPage";
import { ValesHistoricosPage } from "@/pages/inventory/ValesHistoricosPage";
import { EntregasPage } from "@/pages/inventory/EntregasPage";
import { PedidosCompraPage } from "@/pages/inventory/PedidosCompraPage";
import { EnviosPage } from "@/pages/envios/EnviosPage";
import { RecepcionComprasPage } from "@/pages/inventory/RecepcionComprasPage";
import { ProveedoresPage } from "@/pages/inventory/ProveedoresPage";
import { StockActualPage } from "@/pages/inventory/StockActualPage";
import { ReportesPage } from "@/pages/inventory/ReportesPage";
import { HerramientasTrabajadorPage } from "@/pages/inventory/HerramientasTrabajadorPage";
import { PedidosPage } from "@/pages/inventory/PedidosPage";
import { InventarioImportPage } from "@/pages/inventory/InventarioImportPage";
import { StockInicialEditorPage } from "@/pages/inventory/StockInicialEditorPage";
import { InventoryOfflineMonitorPage } from "@/pages/inventory/InventoryOfflineMonitorPage";
import { AjustesPage } from "@/pages/inventory/AjustesPage";
import { BitacoraAjustesPage } from "@/pages/inventory/BitacoraAjustesPage";
import { EppPage } from "@/pages/epp/EppPage";
import { LoginPage } from "@/pages/auth/LoginPage";
import { RegisterUserPage } from "@/pages/auth/RegisterUserPage";
import { ForgotPasswordPage } from "@/pages/auth/ForgotPasswordPage";
import { ResetPasswordPage } from "@/pages/auth/ResetPasswordPage";
import { ProfilePage } from "@/pages/profile/ProfilePage";
import { MapPage } from "@/pages/map/MapPage";
import { AmbientalPage } from "@/pages/ambiental/AmbientalPage";
import { SolicitudesPagoPage } from "@/pages/pagos/SolicitudesPagoPage";
import { FacturasElectronicasPage } from "@/pages/pagos/FacturasElectronicasPage";
import { LogisticaPage } from "@/pages/logistica/LogisticaPage";
import { ParametrosLogisticaPage } from "@/pages/logistica/ParametrosLogisticaPage";
import { FlotaPage } from "@/pages/logistica/FlotaPage";
import { LotesDespachoPage } from "@/pages/logistica/LotesDespachoPage";
import { LiquidacionesPage } from "@/pages/logistica/LiquidacionesPage";
import { LogisticaReportesPage } from "@/pages/logistica/LogisticaReportesPage";
import { CajaChicaPage } from "@/pages/cajaChica/CajaChicaPage";
import { ParametrosCajaChicaPage } from "@/pages/cajaChica/ParametrosCajaChicaPage";
import { GastosCajaPage } from "@/pages/cajaChica/GastosCajaPage";
import { SaldosCajaPage } from "@/pages/cajaChica/SaldosCajaPage";
import { PresupuestoCajaPage } from "@/pages/cajaChica/PresupuestoCajaPage";
import { RendicionesCajaPage } from "@/pages/cajaChica/RendicionesCajaPage";
import { ReportesCajaChicaPage } from "@/pages/cajaChica/ReportesCajaChicaPage";
import { EmployeePage } from "@/modules/employee/pages/EmployeePage";
import { PersonalHomePage } from "@/modules/employee/pages/PersonalHomePage";
import { PersonalBiometricoPage } from "@/modules/employee/pages/PersonalBiometricoPage";
import { PersonalSchedulesPage } from "@/modules/employee/pages/PersonalSchedulesPage";
import { PersonalAssignmentsPage } from "@/modules/employee/pages/PersonalAssignmentsPage";
import { PersonalAbsencesPage } from "@/modules/employee/pages/PersonalAbsencesPage";
import { PersonalSobretiemposPage } from "@/modules/employee/pages/PersonalSobretiemposPage";
import { PersonalAsistenciaReportesPage } from "@/modules/employee/pages/PersonalAsistenciaReportesPage";
import { ProtectedRoute } from "@/app/router/guards/ProtectedRoute";
import { PublicOnlyRoute } from "@/app/router/guards/PublicOnlyRoute";
import { AdminRoute } from "@/app/router/guards/AdminRoute";
import { InventarioRoute } from "@/app/router/guards/InventarioRoute";
import { LogisticaRoute } from "@/app/router/guards/LogisticaRoute";
import { CajaChicaRoute } from "@/app/router/guards/CajaChicaRoute";
import { PersonalRoute } from "@/app/router/guards/PersonalRoute";
import { PermisoRoute } from "@/app/router/guards/PermisoRoute";
import { RolesPage } from "@/pages/sistema/RolesPage";
import { ParteDiarioPage } from "@/pages/tareas/ParteDiarioPage";
import { PartesPage } from "@/pages/tareas/PartesPage";
import { TareasAvancePage } from "@/pages/tareas/TareasAvancePage";
import { OrganigramaPage } from "@/pages/tareas/OrganigramaPage";
import { TareasAreasPage } from "@/pages/tareas/TareasAreasPage";
import { ActividadesExtraPage } from "@/pages/tareas/ActividadesExtraPage";
import { EppRoute } from "@/app/router/guards/EppRoute";
import { PedidosLocalesRoute } from "@/app/router/guards/PedidosLocalesRoute";
import { CotizacionesPage } from "@/pages/pedidosLocales/CotizacionesPage";
import { PedidosLocalesPage } from "@/pages/pedidosLocales/PedidosLocalesPage";
import { PedidoFormPage } from "@/pages/pedidosLocales/PedidoFormPage";
import { PedidoDetallePage } from "@/pages/pedidosLocales/PedidoDetallePage";
import { AmbientalRoute } from "@/app/router/guards/AmbientalRoute";

export function AppRouter() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/mapa" element={<MapPage />} />
          <Route element={<PersonalRoute />}>
            <Route path="/personal" element={<PersonalHomePage />} />
            <Route element={<PermisoRoute recurso="personal.empleados" />}>
              <Route path="/personal/empleados" element={<EmployeePage />} />
            </Route>
            <Route element={<PermisoRoute recurso="personal.asistencia" />}>
              <Route path="/personal/biometrico" element={<PersonalBiometricoPage />} />
              <Route path="/personal/reporte" element={<Navigate to="/personal/reporte/detalle-diario" replace />} />
              <Route path="/personal/reporte/:tipo" element={<PersonalAsistenciaReportesPage />} />
            </Route>
            {/* URL anterior de las marcaciones del biométrico */}
            <Route path="/personal/reportes" element={<Navigate to="/personal/biometrico" replace />} />
            <Route element={<PermisoRoute recurso="personal.horarios" />}>
              <Route path="/personal/horarios" element={<PersonalSchedulesPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="personal.asignaciones" />}>
              <Route path="/personal/asignaciones" element={<PersonalAssignmentsPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="personal.ausencias" />}>
              <Route path="/personal/ausencias" element={<PersonalAbsencesPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="personal.sobretiempos" />}>
              <Route path="/personal/sobretiempos" element={<PersonalSobretiemposPage />} />
            </Route>
          </Route>
          <Route element={<PermisoRoute recurso="sistema.roles" />}>
            <Route path="/sistema/roles" element={<RolesPage />} />
          </Route>
          {/* Parte diario y tareas: todo trabajador ve lo suyo; jefes y la cabeza ven más (lo decide el servidor) */}
          <Route path="/tareas" element={<ParteDiarioPage />} />
          <Route path="/tareas/partes" element={<PartesPage />} />
          <Route path="/tareas/avance" element={<TareasAvancePage />} />
          {/* Actividades extra: todos pueden abrirla; lo que ven y hacen lo decide el servidor */}
          <Route path="/tareas/actividades-extra" element={<ActividadesExtraPage />} />
          <Route element={<PermisoRoute recurso="tareas.organigrama" />}>
            <Route path="/tareas/organigrama" element={<OrganigramaPage />} />
          </Route>
          <Route element={<PermisoRoute recurso="tareas.areas" accion="gestionar" />}>
            <Route path="/tareas/areas" element={<TareasAreasPage />} />
          </Route>
          <Route element={<PermisoRoute recurso="pedidosLocales.envios" />}>
            <Route path="/envios" element={<EnviosPage />} />
          </Route>
          {/* Pedidos locales: jefes de área (por ser jefes) y permisos del módulo; funciona sin internet */}
          <Route element={<PedidosLocalesRoute />}>
            <Route path="/pedidos-locales" element={<PedidosLocalesPage />} />
            <Route path="/pedidos-locales/cotizaciones" element={<CotizacionesPage />} />
            <Route path="/pedidos-locales/nuevo" element={<PedidoFormPage />} />
            <Route path="/pedidos-locales/:id" element={<PedidoDetallePage />} />
            <Route path="/pedidos-locales/:id/editar" element={<PedidoFormPage />} />
          </Route>
          <Route path="/kardex-valorado" element={<KardexValoradoPage />} />
          <Route path="/perfil" element={<ProfilePage />} />
          <Route path="/vales" element={<Navigate to="/inventario/vales" replace />} />
          <Route path="/compras" element={<Navigate to="/inventario/compras" replace />} />

          <Route element={<InventarioRoute />}>
            <Route path="/inventario" element={<InventoryPage />} />
            <Route element={<PermisoRoute recurso="inventario.vales" />}>
              <Route path="/inventario/vales" element={<ValesPage />} />
              <Route path="/inventario/entregas" element={<EntregasPage />} />
              <Route
                path="/almacen/salidas"
                element={<Navigate to="/inventario/entregas" replace />}
              />
            </Route>
            <Route element={<PermisoRoute recurso="inventario.bitacora_ajustes" />}>
              <Route path="/inventario/bitacora-ajustes" element={<BitacoraAjustesPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="inventario.vales_historicos" />}>
              <Route path="/inventario/vales-historicos" element={<ValesHistoricosPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="inventario.compras" />}>
              <Route path="/inventario/compras" element={<PedidosCompraPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="inventario.recepcion" />}>
              <Route path="/inventario/recepcion" element={<RecepcionComprasPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="inventario.pedidos" />}>
              <Route path="/inventario/pedidos" element={<PedidosPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="inventario.stock" accion="importar" />}>
              <Route path="/inventario/importacion" element={<InventarioImportPage />} />
              <Route path="/inventario/stock-inicial-editar" element={<StockInicialEditorPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="inventario.productos" />}>
              <Route path="/inventario/categorias" element={<CategoriesPage />} />
              <Route path="/inventario/productos" element={<ProductsPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="inventario.stock" />}>
              <Route path="/inventario/stock" element={<StockActualPage />} />
              <Route path="/inventario/ajustes" element={<AjustesPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="inventario.proveedores" />}>
              <Route path="/inventario/proveedores" element={<ProveedoresPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="inventario.reportes" />}>
              <Route
                path="/inventario/reportes"
                element={<Navigate to="/inventario/reportes/bin-card" replace />}
              />
              <Route path="/inventario/reportes/herramientas-trabajador" element={<HerramientasTrabajadorPage />} />
              <Route path="/inventario/reportes/:tipo" element={<ReportesPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="inventario.contabilidad" />}>
              <Route path="/inventario/contabilidad" element={<AccountingPage />} />
            </Route>
            <Route element={<AdminRoute />}>
              <Route path="/inventario/offline-monitor" element={<InventoryOfflineMonitorPage />} />
            </Route>
          </Route>

          <Route element={<PermisoRoute recurso="pagos.solicitudes" />}>
            <Route path="/pagos/solicitudes" element={<SolicitudesPagoPage />} />
          </Route>
          <Route element={<PermisoRoute recurso="pagos.facturas" />}>
            <Route path="/pagos/facturas" element={<FacturasElectronicasPage />} />
          </Route>
          <Route element={<LogisticaRoute />}>
            <Route path="/logistica" element={<LogisticaPage />} />
            <Route element={<PermisoRoute recurso="logistica.parametros" />}>
              <Route path="/logistica/parametros" element={<ParametrosLogisticaPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="logistica.flota" />}>
              <Route path="/logistica/flota" element={<FlotaPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="logistica.lotes" />}>
              <Route path="/logistica/lotes" element={<LotesDespachoPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="logistica.liquidaciones" />}>
              <Route path="/logistica/liquidaciones" element={<LiquidacionesPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="logistica.reportes" />}>
              <Route
                path="/logistica/reportes"
                element={<Navigate to="/logistica/reportes/cuadro-mensual" replace />}
              />
              <Route path="/logistica/reportes/:tipo" element={<LogisticaReportesPage />} />
            </Route>
          </Route>

          <Route element={<CajaChicaRoute />}>
            <Route path="/caja-chica" element={<CajaChicaPage />} />
            <Route element={<PermisoRoute recurso="caja.parametros" />}>
              <Route path="/caja-chica/parametros" element={<ParametrosCajaChicaPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="caja.gastos" />}>
              <Route path="/caja-chica/gastos" element={<GastosCajaPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="caja.saldos" />}>
              <Route path="/caja-chica/saldos" element={<SaldosCajaPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="caja.presupuestos" />}>
              <Route path="/caja-chica/presupuesto" element={<PresupuestoCajaPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="caja.rendiciones" />}>
              <Route path="/caja-chica/rendiciones" element={<RendicionesCajaPage />} />
            </Route>
            <Route element={<PermisoRoute recurso="caja.reportes" />}>
              <Route
                path="/caja-chica/reportes"
                element={<Navigate to="/caja-chica/reportes/resumen-caja-banco" replace />}
              />
              <Route path="/caja-chica/reportes/:tipo" element={<ReportesCajaChicaPage />} />
            </Route>
          </Route>

          <Route path="/entregas" element={<Navigate to="/inventario/entregas" replace />} />
          <Route element={<EppRoute />}>
            <Route path="/epp" element={<EppPage />} />
          </Route>
          <Route element={<AmbientalRoute />}>
            <Route path="/ambiental" element={<AmbientalPage />} />
          </Route>
          <Route path="/ajustes" element={<NotFoundPage />} />

          <Route element={<AdminRoute />}>
            <Route path="/trabajadores" element={<RegisterUserPage />} />
            <Route path="/usuarios/nuevo" element={<Navigate to="/trabajadores" replace />} />
          </Route>

          <Route path="/404" element={<NotFoundPage />} />
          <Route path="*" element={<Navigate to="/404" replace />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
