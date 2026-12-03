import { Navigate, Outlet } from "react-router-dom";
import { usePermisos } from "@/features/auth/hooks/usePermisos";

// Entrada a Caja Chica: basta con algún permiso "caja.*" (Sistema → Roles y permisos).
// Cada pantalla se protege además con su propio PermisoRoute.
export function CajaChicaRoute() {
  const { canAny, isLoading } = usePermisos();

  if (isLoading) return null;

  if (!canAny("caja")) {
    return <Navigate to="/perfil" replace />;
  }

  return <Outlet />;
}
