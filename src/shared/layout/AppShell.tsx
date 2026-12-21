import { useEffect, useMemo, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { NotificacionesBell } from "@/shared/layout/NotificacionesBell";
import { RecordatorioAprobar } from "@/shared/layout/RecordatorioAprobar";
import { ConexionBarra, EstadoConexion, useBarraConexionVisible } from "@/shared/layout/ConexionBarra";
import { useTiempoReal } from "@/shared/lib/tiempoReal";
import type { LucideIcon } from "lucide-react";
import {
  ChartColumn,
  Network,
  ClipboardPen,
  UsersRound,
  Boxes,
  CircleUserRound,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  FileBarChart2,
  Fingerprint,
  UploadCloud,
  LayoutDashboard,
  Layers3,
  Menu,
  PackageCheck,
  PackageSearch,
  Building2,
  ShoppingCart,
  ClipboardCheck,
  ClipboardList,
  ReceiptText,
  Landmark,
  PiggyBank,
  Wallet,
  Truck,
  UserPlus,
  RefreshCw,
  IdCard,
  PencilLine,
  CalendarClock,
  HardHat,
  Leaf,
  Moon,
  Scale,
  ShieldCheck,
  Sun,
  Timer,
  ShoppingBasket
} from "lucide-react";
import { useAuth } from "@/features/auth/context/AuthContext";
import { usePermisos } from "@/features/auth/hooks/usePermisos";
import { useActividadesContextoQuery } from "@/features/actividadesExtra/hooks/useActividadesExtra";
import { useContextoPedidos } from "@/features/pedidosLocales/hooks";
import { useColaPedidos } from "@/features/pedidosLocales/offline";
import { useTheme } from "@/shared/theme/ThemeProvider";
import minerImage from "@/assets/miner.png";

interface NavItem {
  label: string;
  icon: LucideIcon;
  to: string;
}

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAdmin, canManageUsers, logout } = useAuth();
  const { can, canAny } = usePermisos();
  const mostrarActividadesExtra = useActividadesContextoQuery().data?.mostrarMenu ?? false;
  const { mode, toggleMode } = useTheme();
  // Pedidos locales: lo ven los jefes de área y quien tenga permisos del módulo
  const pedidosContexto = useContextoPedidos();
  const pedidosSinEnviar = useColaPedidos(user?.id ?? null).length;
  // El aviso de internet solo importa donde se piden cosas sin conexión: pedidos locales
  // y el parte diario (Tareas), que también se llena sin conexión
  const enParteDiario = location.pathname === "/tareas";
  const enPedidosLocales = location.pathname.startsWith("/pedidos-locales") || enParteDiario;
  const barraConexion = useBarraConexionVisible() && (location.pathname === "/pedidos-locales/nuevo" || enParteDiario);
  useTiempoReal(Boolean(user));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isInventoryExpanded, setIsInventoryExpanded] = useState(false);
  const [isPersonalExpanded, setIsPersonalExpanded] = useState(false);
  const [isLogisticaExpanded, setIsLogisticaExpanded] = useState(false);
  const [isCajaChicaExpanded, setIsCajaChicaExpanded] = useState(false);
  const [isTareasExpanded, setIsTareasExpanded] = useState(true);
  const yearLabel = useMemo(() => new Date().getFullYear(), []);
  const isContador = user?.role === "CONTADOR";
  // Inventario usa permisos dinámicos (Sistema → Roles y permisos)
  const canSeeInventorySection = canAny("inventario");
  // EPP y Ambiental restringidos solo a ADMIN por ahora, a pedido explícito,
  // hasta que se creen roles específicos (ej. Seguridad, Medioambiente) que
  // deban verlos también.
  const canSeeEppRoute = isAdmin;
  const canSeeAmbientalRoute = isAdmin;

  const topNavItems = useMemo(() => {
    const items: NavItem[] = [
      { label: "Dashboard", icon: LayoutDashboard, to: "/" }
    ];
    return items;
  }, []);

  // Módulo Tareas: todo trabajador accede a lo suyo; Organigrama y Áreas por permiso
  const tareasNavItems = useMemo(() => {
    const items: NavItem[] = [
      { label: "Mi parte del día", icon: ClipboardPen, to: "/tareas" },
      { label: "Historial y revisión", icon: ClipboardList, to: "/tareas/partes" },
      { label: "Avance de tareas", icon: ChartColumn, to: "/tareas/avance" }
    ];
    // Actividades extra: jefes, quien tenga permisos y quien participa en alguna
    if (mostrarActividadesExtra) {
      items.push({ label: "Actividades extra", icon: CalendarClock, to: "/tareas/actividades-extra" });
    }
    if (can("tareas.organigrama", "ver")) {
      items.push({ label: "Organigrama", icon: Network, to: "/tareas/organigrama" });
    }
    if (can("tareas.areas", "gestionar")) {
      items.push({ label: "Áreas de trabajo", icon: UsersRound, to: "/tareas/areas" });
    }
    return items;
  }, [can, mostrarActividadesExtra]);

  const otherNavItems = useMemo(() => {
    const items: NavItem[] = [];
    if (canSeeEppRoute) {
      items.push({ label: "EPP", icon: HardHat, to: "/epp" });
    }
    if (canSeeAmbientalRoute) {
      items.push({ label: "Ambiental", icon: Leaf, to: "/ambiental" });
    }
    if (canManageUsers) {
      items.push({ label: "Trabajadores", icon: UserPlus, to: "/trabajadores" });
    }
    if (can("sistema.roles", "ver")) {
      items.push({ label: "Roles y permisos", icon: ShieldCheck, to: "/sistema/roles" });
    }
    return items;
  }, [canManageUsers, canSeeEppRoute, canSeeAmbientalRoute, can]);

  const inventoryNavItems = useMemo(() => {
    if (!canSeeInventorySection) return [];
    const items: Array<NavItem & { recurso: string; accion?: string }> = [
      { label: "Pedidos de compra", icon: ShoppingCart, to: "/inventario/compras", recurso: "inventario.compras" },
      { label: "Recepción", icon: ClipboardCheck, to: "/inventario/recepcion", recurso: "inventario.recepcion" },
      { label: "Vales", icon: PackageCheck, to: "/inventario/vales", recurso: "inventario.vales" },
      { label: "Vales históricos", icon: CalendarClock, to: "/inventario/vales-historicos", recurso: "inventario.vales_historicos" },
      { label: "Proveedores", icon: Building2, to: "/inventario/proveedores", recurso: "inventario.proveedores" },
      { label: "Stock", icon: Layers3, to: "/inventario/stock", recurso: "inventario.stock" },
      { label: "Reportes", icon: FileBarChart2, to: "/inventario/reportes", recurso: "inventario.reportes" },
      { label: "Contabilidad", icon: Landmark, to: "/inventario/contabilidad", recurso: "inventario.contabilidad" },
      { label: "Bitácora de ajustes", icon: ClipboardList, to: "/inventario/bitacora-ajustes", recurso: "inventario.bitacora_ajustes" },
      { label: "Importación", icon: UploadCloud, to: "/inventario/importacion", recurso: "inventario.stock", accion: "importar" },
      { label: "Editar stock inicial", icon: PencilLine, to: "/inventario/stock-inicial-editar", recurso: "inventario.stock", accion: "importar" }
    ];
    const visibles = items.filter((item) => can(item.recurso, item.accion ?? "ver")) as NavItem[];
    if (isAdmin) {
      visibles.push({ label: "Monitoreo offline", icon: Truck, to: "/inventario/offline-monitor" });
    }
    return visibles;
  }, [canSeeInventorySection, can, isAdmin]);

  // Personal usa permisos dinámicos (Sistema → Roles y permisos)
  const personalNavItems = useMemo(() => {
    const items: Array<NavItem & { recurso: string }> = [
      { label: "Personal", icon: IdCard, to: "/personal/empleados", recurso: "personal.empleados" },
      { label: "Biométrico", icon: Fingerprint, to: "/personal/biometrico", recurso: "personal.asistencia" },
      { label: "Horarios", icon: CalendarClock, to: "/personal/horarios", recurso: "personal.horarios" },
      { label: "Asignaciones", icon: ClipboardList, to: "/personal/asignaciones", recurso: "personal.asignaciones" },
      { label: "Ausencias", icon: RefreshCw, to: "/personal/ausencias", recurso: "personal.ausencias" },
      { label: "Sobretiempos", icon: Timer, to: "/personal/sobretiempos", recurso: "personal.sobretiempos" },
      { label: "Reporte de asistencia", icon: FileBarChart2, to: "/personal/reporte", recurso: "personal.asistencia" }
    ];
    return items.filter((item) => can(item.recurso, "ver")) as NavItem[];
  }, [can]);

  // Logística usa permisos dinámicos (Sistema → Roles y permisos)
  const logisticaNavItems = useMemo(() => {
    const items: Array<NavItem & { recurso: string }> = [
      { label: "Flota", icon: Truck, to: "/logistica/flota", recurso: "logistica.flota" },
      { label: "Lotes de despacho", icon: PackageSearch, to: "/logistica/lotes", recurso: "logistica.lotes" },
      { label: "Liquidaciones", icon: ReceiptText, to: "/logistica/liquidaciones", recurso: "logistica.liquidaciones" },
      { label: "Reportes", icon: FileBarChart2, to: "/logistica/reportes", recurso: "logistica.reportes" },
      { label: "Parámetros", icon: Landmark, to: "/logistica/parametros", recurso: "logistica.parametros" }
    ];
    return items.filter((item) => can(item.recurso, "ver")) as NavItem[];
  }, [can]);

  // Caja Chica usa permisos dinámicos (Sistema → Roles y permisos)
  const cajaChicaNavItems = useMemo(() => {
    const items: Array<NavItem & { recurso: string }> = [
      { label: "Parámetros", icon: Landmark, to: "/caja-chica/parametros", recurso: "caja.parametros" },
      { label: "Gastos", icon: Wallet, to: "/caja-chica/gastos", recurso: "caja.gastos" },
      { label: "Saldos y Movimientos", icon: Scale, to: "/caja-chica/saldos", recurso: "caja.saldos" },
      { label: "Presupuesto", icon: ClipboardList, to: "/caja-chica/presupuesto", recurso: "caja.presupuestos" },
      { label: "Rendiciones", icon: ReceiptText, to: "/caja-chica/rendiciones", recurso: "caja.rendiciones" },
      { label: "Reportes", icon: FileBarChart2, to: "/caja-chica/reportes", recurso: "caja.reportes" }
    ];
    return items.filter((item) => can(item.recurso, "ver")) as NavItem[];
  }, [can]);

  const avatarLabel = useMemo(() => {
    const source = user?.nombre?.trim();
    if (!source) return "UO";
    const parts = source.split(" ").filter(Boolean);
    const initials = parts
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("");
    return initials || "UO";
  }, [user?.nombre]);

  useEffect(() => {
    const persisted = window.localStorage.getItem("ui:sidebar-collapsed");
    if (persisted === "true") {
      setIsSidebarCollapsed(true);
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem("ui:sidebar-collapsed", isSidebarCollapsed ? "true" : "false");
  }, [isSidebarCollapsed]);

  useEffect(() => {
    const persisted = window.localStorage.getItem("ui:inventory-expanded");
    if (persisted === "true") {
      setIsInventoryExpanded(true);
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem("ui:inventory-expanded", isInventoryExpanded ? "true" : "false");
  }, [isInventoryExpanded]);

  useEffect(() => {
    const persisted = window.localStorage.getItem("ui:personal-expanded");
    if (persisted === "true") {
      setIsPersonalExpanded(true);
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem("ui:personal-expanded", isPersonalExpanded ? "true" : "false");
  }, [isPersonalExpanded]);

  useEffect(() => {
    if (location.pathname.startsWith("/inventario")) {
      setIsInventoryExpanded(true);
    }
  }, [location.pathname]);

  useEffect(() => {
    if (location.pathname.startsWith("/personal")) {
      setIsPersonalExpanded(true);
    }
  }, [location.pathname]);

  useEffect(() => {
    const persisted = window.localStorage.getItem("ui:logistica-expanded");
    if (persisted === "true") {
      setIsLogisticaExpanded(true);
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem("ui:logistica-expanded", isLogisticaExpanded ? "true" : "false");
  }, [isLogisticaExpanded]);

  useEffect(() => {
    if (location.pathname.startsWith("/logistica")) {
      setIsLogisticaExpanded(true);
    }
  }, [location.pathname]);

  useEffect(() => {
    const persisted = window.localStorage.getItem("ui:caja-chica-expanded");
    if (persisted === "true") {
      setIsCajaChicaExpanded(true);
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem("ui:caja-chica-expanded", isCajaChicaExpanded ? "true" : "false");
  }, [isCajaChicaExpanded]);

  useEffect(() => {
    if (location.pathname.startsWith("/caja-chica")) {
      setIsCajaChicaExpanded(true);
    }
  }, [location.pathname]);

  useEffect(() => {
    if (location.pathname.startsWith("/tareas")) setIsTareasExpanded(true);
  }, [location.pathname]);

  const isTareasSectionActive = location.pathname.startsWith("/tareas");
  const isInventorySectionActive = location.pathname.startsWith("/inventario");
  const isPersonalSectionActive = location.pathname.startsWith("/personal");
  const isLogisticaSectionActive = location.pathname.startsWith("/logistica");
  const isCajaChicaSectionActive = location.pathname.startsWith("/caja-chica");

  return (
    <div className="app-shell min-h-screen bg-[var(--color-surface)] font-body text-[var(--color-on-surface)]">
      <aside
        className={`fixed left-0 top-0 z-50 flex h-full w-64 flex-col overflow-y-auto bg-[var(--color-surface-container-low)] px-0 py-6 transition-all duration-300 lg:translate-x-0 ${
          isSidebarCollapsed ? "lg:w-20" : "lg:w-64"
        } ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className={`${isSidebarCollapsed ? "mb-6 px-3" : "mb-8 px-6"}`}>
          <div className="relative min-h-[28px]">
            <div
              className={`absolute left-0 top-0 flex items-center gap-1 transition-all duration-300 ${
                isSidebarCollapsed
                  ? "translate-x-0 opacity-100"
                  : "-translate-x-2 opacity-0 pointer-events-none"
              }`}
            >
              <h1 className="font-headline text-xl font-bold uppercase tracking-[0.03em] text-[var(--color-primary)]">
                MM
              </h1>
              <span className="text-[8px] font-medium tracking-[0.2em] text-[var(--color-tertiary)]">
                v0.1
              </span>
            </div>
            <div
              className={`overflow-hidden transition-all duration-500 ${
                isSidebarCollapsed
                  ? "max-w-0 translate-x-1 opacity-0"
                  : "max-w-[210px] translate-x-0 opacity-100 delay-200"
              }`}
            >
              <h1 className="whitespace-nowrap font-headline text-xl font-bold uppercase tracking-[0.03em] text-[var(--color-primary)]">
                Minera Marte
              </h1>
              <p className="mt-1 whitespace-nowrap text-[8px] font-medium tracking-[0.2em] text-[var(--color-tertiary)]">
                SISTEMA MINERO INTEGRAL V1.0
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          {topNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center py-3 text-sm font-medium transition-all ${
                  isSidebarCollapsed ? "justify-center px-2" : "gap-3 px-4"
                } ${
                  isActive
                    ? "border-l-4 border-[var(--color-primary)] bg-[var(--color-surface-container-high)] text-[var(--color-primary)]"
                    : "text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container)] hover:text-[var(--color-on-surface)]"
                }`
              }
            >
              <item.icon size={18} />
              {isSidebarCollapsed ? null : <span>{item.label}</span>}
            </NavLink>
          ))}

          <>
            <div
              className={`mt-2 flex items-center ${
                isTareasSectionActive
                  ? "border-l-4 border-[var(--color-primary)] bg-[var(--color-surface-container-high)] text-[var(--color-primary)]"
                  : "text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container)] hover:text-[var(--color-on-surface)]"
              }`}
            >
              <NavLink
                to="/tareas"
                onClick={() => setMobileOpen(false)}
                className={`flex items-center py-3 text-sm font-semibold transition-all ${
                  isSidebarCollapsed ? "w-full justify-center px-2" : "flex-1 gap-3 px-4"
                }`}
              >
                <ClipboardPen size={18} />
                {isSidebarCollapsed ? null : <span>Tareas</span>}
              </NavLink>
              {isSidebarCollapsed ? null : (
                <button
                  type="button"
                  onClick={() => setIsTareasExpanded((current) => !current)}
                  className="px-3 text-[var(--color-on-surface-variant)] transition hover:text-[var(--color-on-surface)]"
                  aria-label={isTareasExpanded ? "Contraer tareas" : "Expandir tareas"}
                >
                  <ChevronDown size={16} className={`transition-transform ${isTareasExpanded ? "rotate-180" : ""}`} />
                </button>
              )}
            </div>

            {isSidebarCollapsed || !isTareasExpanded
              ? null
              : tareasNavItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === "/tareas"}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `ml-5 mr-2 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                        isActive
                          ? "bg-[var(--color-surface-container-high)] text-[var(--color-primary)]"
                          : "text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container)] hover:text-[var(--color-on-surface)]"
                      }`
                    }
                  >
                    <item.icon size={16} />
                    <span>{item.label}</span>
                  </NavLink>
                ))}
          </>

          {can("pedidosLocales.envios", "ver") ? (
            <NavLink
              to="/envios"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `mt-2 flex items-center py-3 text-sm font-semibold transition-all ${
                  isSidebarCollapsed ? "w-full justify-center px-2" : "gap-3 px-4"
                } ${
                  isActive
                    ? "border-l-4 border-[var(--color-primary)] bg-[var(--color-surface-container-high)] text-[var(--color-primary)]"
                    : "text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container)] hover:text-[var(--color-on-surface)]"
                }`
              }
            >
              <Truck size={18} />
              {isSidebarCollapsed ? null : <span className="flex-1">Envíos (prueba)</span>}
            </NavLink>
          ) : null}

          {pedidosContexto.data?.puedeUsar ? (
            <NavLink
              to="/pedidos-locales"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `mt-2 flex items-center py-3 text-sm font-semibold transition-all ${
                  isSidebarCollapsed ? "w-full justify-center px-2" : "gap-3 px-4"
                } ${
                  isActive || location.pathname.startsWith("/pedidos-locales")
                    ? "border-l-4 border-[var(--color-primary)] bg-[var(--color-surface-container-high)] text-[var(--color-primary)]"
                    : "text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container)] hover:text-[var(--color-on-surface)]"
                }`
              }
            >
              <ShoppingBasket size={18} />
              {isSidebarCollapsed ? null : <span className="flex-1">Pedidos locales</span>}
              {!isSidebarCollapsed && pedidosSinEnviar > 0 ? (
                <span className="mr-2 rounded-full bg-[var(--color-warning)] px-2 text-xs font-bold text-black" title="Sin enviar">
                  {pedidosSinEnviar}
                </span>
              ) : null}
            </NavLink>
          ) : null}

          {inventoryNavItems.length > 0 ? (
            <>
              <div
                className={`mt-2 flex items-center ${
                  isInventorySectionActive
                    ? "border-l-4 border-[var(--color-primary)] bg-[var(--color-surface-container-high)] text-[var(--color-primary)]"
                    : "text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container)] hover:text-[var(--color-on-surface)]"
                }`}
              >
                <NavLink
                  to={isContador ? "/inventario/reportes" : "/inventario"}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center py-3 text-sm font-semibold transition-all ${
                    isSidebarCollapsed ? "w-full justify-center px-2" : "flex-1 gap-3 px-4"
                  }`}
                >
                  <Boxes size={18} />
                  {isSidebarCollapsed ? null : <span>Inventario</span>}
                </NavLink>
                {isSidebarCollapsed ? null : (
                  <button
                    type="button"
                    onClick={() => setIsInventoryExpanded((current) => !current)}
                    className="px-3 text-[var(--color-on-surface-variant)] transition hover:text-[var(--color-on-surface)]"
                    aria-label={isInventoryExpanded ? "Contraer inventario" : "Expandir inventario"}
                  >
                    <ChevronDown
                      size={16}
                      className={`transition-transform ${isInventoryExpanded ? "rotate-180" : ""}`}
                    />
                  </button>
                )}
              </div>

              {isSidebarCollapsed || !isInventoryExpanded
                ? null
                : inventoryNavItems.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `ml-5 mr-2 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                          isActive
                            ? "bg-[var(--color-surface-container-high)] text-[var(--color-primary)]"
                            : "text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container)] hover:text-[var(--color-on-surface)]"
                        }`
                      }
                    >
                      <item.icon size={16} />
                      <span>{item.label}</span>
                    </NavLink>
                  ))}
            </>
          ) : null}

          {personalNavItems.length > 0 ? (
            <>
              <div
                className={`mt-2 flex items-center ${
                  isPersonalSectionActive
                    ? "border-l-4 border-[var(--color-primary)] bg-[var(--color-surface-container-high)] text-[var(--color-primary)]"
                    : "text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container)] hover:text-[var(--color-on-surface)]"
                }`}
              >
                <NavLink
                  to="/personal"
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center py-3 text-sm font-semibold transition-all ${
                    isSidebarCollapsed ? "w-full justify-center px-2" : "flex-1 gap-3 px-4"
                  }`}
                >
                  <IdCard size={18} />
                  {isSidebarCollapsed ? null : <span>Personal</span>}
                </NavLink>
                {isSidebarCollapsed ? null : (
                  <button
                    type="button"
                    onClick={() => setIsPersonalExpanded((current) => !current)}
                    className="px-3 text-[var(--color-on-surface-variant)] transition hover:text-[var(--color-on-surface)]"
                    aria-label={isPersonalExpanded ? "Contraer personal" : "Expandir personal"}
                  >
                    <ChevronDown
                      size={16}
                      className={`transition-transform ${isPersonalExpanded ? "rotate-180" : ""}`}
                    />
                  </button>
                )}
              </div>

              {isSidebarCollapsed || !isPersonalExpanded
                ? null
                : personalNavItems.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `ml-5 mr-2 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                          isActive
                            ? "bg-[var(--color-surface-container-high)] text-[var(--color-primary)]"
                            : "text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container)] hover:text-[var(--color-on-surface)]"
                        }`
                      }
                    >
                      <item.icon size={16} />
                      <span>{item.label}</span>
                    </NavLink>
                  ))}
            </>
          ) : null}

          {logisticaNavItems.length > 0 ? (
            <>
              <div
                className={`mt-2 flex items-center ${
                  isLogisticaSectionActive
                    ? "border-l-4 border-[var(--color-primary)] bg-[var(--color-surface-container-high)] text-[var(--color-primary)]"
                    : "text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container)] hover:text-[var(--color-on-surface)]"
                }`}
              >
                <NavLink
                  to="/logistica"
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center py-3 text-sm font-semibold transition-all ${
                    isSidebarCollapsed ? "w-full justify-center px-2" : "flex-1 gap-3 px-4"
                  }`}
                >
                  <Truck size={18} />
                  {isSidebarCollapsed ? null : <span>Logística</span>}
                </NavLink>
                {isSidebarCollapsed ? null : (
                  <button
                    type="button"
                    onClick={() => setIsLogisticaExpanded((current) => !current)}
                    className="px-3 text-[var(--color-on-surface-variant)] transition hover:text-[var(--color-on-surface)]"
                    aria-label={isLogisticaExpanded ? "Contraer logística" : "Expandir logística"}
                  >
                    <ChevronDown
                      size={16}
                      className={`transition-transform ${isLogisticaExpanded ? "rotate-180" : ""}`}
                    />
                  </button>
                )}
              </div>

              {isSidebarCollapsed || !isLogisticaExpanded
                ? null
                : logisticaNavItems.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `ml-5 mr-2 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                          isActive
                            ? "bg-[var(--color-surface-container-high)] text-[var(--color-primary)]"
                            : "text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container)] hover:text-[var(--color-on-surface)]"
                        }`
                      }
                    >
                      <item.icon size={16} />
                      <span>{item.label}</span>
                    </NavLink>
                  ))}
            </>
          ) : null}

          {can("pagos.solicitudes", "ver") ? (
            <NavLink
              to="/pagos/solicitudes"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `mt-2 flex items-center py-3 text-sm font-semibold transition-all ${
                  isSidebarCollapsed ? "w-full justify-center px-2" : "gap-3 px-4"
                } ${
                  isActive
                    ? "border-l-4 border-[var(--color-primary)] bg-[var(--color-surface-container-high)] text-[var(--color-primary)]"
                    : "text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container)] hover:text-[var(--color-on-surface)]"
                }`
              }
            >
              <Wallet size={18} />
              {isSidebarCollapsed ? null : <span>Solicitudes de pago</span>}
            </NavLink>
          ) : null}

          {can("pagos.facturas", "ver") ? (
            <NavLink
              to="/pagos/facturas"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `mt-2 flex items-center py-3 text-sm font-semibold transition-all ${
                  isSidebarCollapsed ? "w-full justify-center px-2" : "gap-3 px-4"
                } ${
                  isActive
                    ? "border-l-4 border-[var(--color-primary)] bg-[var(--color-surface-container-high)] text-[var(--color-primary)]"
                    : "text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container)] hover:text-[var(--color-on-surface)]"
                }`
              }
            >
              <ReceiptText size={18} />
              {isSidebarCollapsed ? null : <span>Facturas SIAT</span>}
            </NavLink>
          ) : null}

          {cajaChicaNavItems.length > 0 ? (
            <>
              <div
                className={`mt-2 flex items-center ${
                  isCajaChicaSectionActive
                    ? "border-l-4 border-[var(--color-primary)] bg-[var(--color-surface-container-high)] text-[var(--color-primary)]"
                    : "text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container)] hover:text-[var(--color-on-surface)]"
                }`}
              >
                <NavLink
                  to="/caja-chica"
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center py-3 text-sm font-semibold transition-all ${
                    isSidebarCollapsed ? "w-full justify-center px-2" : "flex-1 gap-3 px-4"
                  }`}
                >
                  <PiggyBank size={18} />
                  {isSidebarCollapsed ? null : <span>Caja Chica</span>}
                </NavLink>
                {isSidebarCollapsed ? null : (
                  <button
                    type="button"
                    onClick={() => setIsCajaChicaExpanded((current) => !current)}
                    className="px-3 text-[var(--color-on-surface-variant)] transition hover:text-[var(--color-on-surface)]"
                    aria-label={isCajaChicaExpanded ? "Contraer caja chica" : "Expandir caja chica"}
                  >
                    <ChevronDown
                      size={16}
                      className={`transition-transform ${isCajaChicaExpanded ? "rotate-180" : ""}`}
                    />
                  </button>
                )}
              </div>

              {isSidebarCollapsed || !isCajaChicaExpanded
                ? null
                : cajaChicaNavItems.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `ml-5 mr-2 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                          isActive
                            ? "bg-[var(--color-surface-container-high)] text-[var(--color-primary)]"
                            : "text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container)] hover:text-[var(--color-on-surface)]"
                        }`
                      }
                    >
                      <item.icon size={16} />
                      <span>{item.label}</span>
                    </NavLink>
                  ))}
            </>
          ) : null}
          {otherNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center py-3 text-sm font-medium transition-all ${
                  isSidebarCollapsed ? "justify-center px-2" : "gap-3 px-4"
                } ${
                  isActive
                    ? "border-l-4 border-[var(--color-primary)] bg-[var(--color-surface-container-high)] text-[var(--color-primary)]"
                    : "text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container)] hover:text-[var(--color-on-surface)]"
                }`
              }
            >
              <item.icon size={18} />
              {isSidebarCollapsed ? null : <span>{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        <div
          className={`mt-auto border-t border-[var(--color-border-soft)] pt-6 ${isSidebarCollapsed ? "px-3" : "px-6"}`}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-[var(--color-surface-container-highest)] text-xs font-bold text-[var(--color-primary)]">
              {avatarLabel}
            </div>
            {isSidebarCollapsed ? null : (
              <div>
                <p className="text-xs font-semibold text-[var(--color-on-surface)]">
                  {user?.nombre ?? "Usuario"}
                </p>
                <p className="text-[10px] uppercase text-[var(--color-on-surface-variant)]">
                  {user?.role ?? "SIN ROL"}
                </p>
              </div>
            )}
          </div>
          {isSidebarCollapsed ? null : (
            <p className="mt-4 text-[10px] tracking-wide text-[var(--color-on-surface-variant)]/80">
              Marte Mining {yearLabel}
            </p>
          )}
        </div>
      </aside>

      <button
        type="button"
        onClick={() => setIsSidebarCollapsed((current) => !current)}
        className={`fixed top-20 z-[60] hidden rounded-full border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] p-1.5 text-[var(--color-on-surface-variant)] shadow-lg transition-all duration-300 hover:text-[var(--color-primary)] lg:block ${
          isSidebarCollapsed ? "left-[68px]" : "left-[244px]"
        }`}
        aria-label={isSidebarCollapsed ? "Expandir menu lateral" : "Colapsar menu lateral"}
      >
        {isSidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
      </button>

      {mobileOpen ? (
        <button
          type="button"
          aria-label="Cerrar menu"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      ) : null}

      <header
        className={`fixed right-0 top-0 z-40 flex h-16 items-center justify-between border-b border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)]/90 px-4 backdrop-blur-md transition-all duration-300 lg:px-8 ${
          isSidebarCollapsed ? "left-0 lg:left-20" : "left-0 lg:left-64"
        }`}
      >
        <div className="app-shell__header-search flex items-center gap-4">
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="rounded p-2 text-[var(--color-on-surface-variant)] hover:text-[var(--color-primary)] lg:hidden"
            aria-label="Abrir menu"
          >
            <Menu size={20} />
          </button>
          <button
            type="button"
            onClick={toggleMode}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-outline-variant)] bg-[var(--color-surface-container)] px-3 py-2 text-xs font-semibold text-[var(--color-on-surface-variant)] transition hover:border-[var(--color-primary)] hover:text-[var(--color-on-surface)]"
            aria-label="Cambiar tema"
            title={`Cambiar a modo ${mode === "dark" ? "claro" : "oscuro"}`}
          >
            {mode === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            <span className="hidden sm:inline">
              {mode === "dark" ? "Modo claro" : "Modo oscuro"}
            </span>
          </button>
        </div>

        <div className="app-shell__header-actions flex items-center gap-2 lg:gap-4">
          <button className="p-2 text-[var(--color-on-surface-variant)] transition-colors hover:text-[var(--color-primary)]">
            <RefreshCw size={18} />
          </button>
          {enPedidosLocales ? <EstadoConexion /> : null}
          <NotificacionesBell />
          <div className="mx-1 hidden h-6 w-px bg-[var(--color-border-soft)] sm:block" />
          <button
            type="button"
            onClick={() => navigate("/perfil")}
            className="hidden items-center gap-2 text-sm font-medium text-[var(--color-on-surface-variant)] transition hover:text-[var(--color-on-surface)] sm:flex"
          >
            <span>Perfil</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--color-outline-variant)] bg-[var(--color-surface-container-high)] text-[var(--color-on-surface-variant)]">
              <CircleUserRound size={16} />
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate("/login", { replace: true });
            }}
            className="app-shell__logout-btn rounded-lg border border-[var(--color-outline-variant)] px-3 py-1.5 text-xs font-semibold text-[var(--color-on-surface-variant)] transition hover:border-[var(--color-primary)] hover:text-[var(--color-on-surface)]"
          >
            Cerrar sesión
          </button>
        </div>
      </header>

      <RecordatorioAprobar />
      {barraConexion ? <ConexionBarra className={isSidebarCollapsed ? "left-0 lg:left-20" : "left-0 lg:left-64"} /> : null}

      <main
        className={`min-h-screen px-4 pb-56 ${barraConexion ? "pt-40 sm:pt-32" : "pt-24"} transition-all duration-300 lg:px-8 ${
          isSidebarCollapsed ? "lg:ml-20" : "lg:ml-64"
        }`}
      >
        <Outlet />
      </main>

      <img
        src={minerImage}
        alt=""
        aria-hidden="true"
        className="app-shell__miner pointer-events-none fixed right-5 z-30 h-24 w-24 opacity-90 md:h-28 md:w-28"
      />
    </div>
  );
}
