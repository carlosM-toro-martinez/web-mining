import { Navigate, Outlet } from "react-router-dom";
import { useContextoPedidos } from "@/features/pedidosLocales/hooks";

// Pedidos locales: entran los jefes de área (por ser jefes) y quien tenga algún
// permiso del módulo. El contexto queda guardado en el teléfono, así que
// también funciona sin internet.
export function PedidosLocalesRoute() {
  const contexto = useContextoPedidos();
  if (contexto.isLoading) return null;
  if (contexto.isError) {
    return <p className="p-6 text-[var(--color-on-surface-variant)]">No se pudo cargar Pedidos locales. Revisa tu conexión e intenta de nuevo.</p>;
  }
  if (!contexto.data?.puedeUsar) return <Navigate to="/perfil" replace />;
  return <Outlet />;
}
