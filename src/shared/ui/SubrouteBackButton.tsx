import { ChevronLeft } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

interface SubrouteBackButtonProps {
  // Si no se indica, vuelve al inicio del módulo en el que está la pantalla
  to?: string;
  label?: string;
}

// Módulos con varias pantallas: "Volver" lleva al inicio de ese módulo.
// Las pantallas que no pertenecen a un módulo con portada vuelven al inicio ("/").
const PORTADAS: Array<{ prefijo: string; destino: string }> = [
  { prefijo: "/inventario", destino: "/inventario" },
  { prefijo: "/almacen", destino: "/inventario" },
  { prefijo: "/logistica", destino: "/logistica" },
  { prefijo: "/caja-chica", destino: "/caja-chica" },
  { prefijo: "/personal", destino: "/personal" }
];

export function destinoDeVolver(ruta: string): string {
  const portada = PORTADAS.find(({ prefijo }) => ruta === prefijo || ruta.startsWith(`${prefijo}/`));
  // Estando ya en la portada del módulo, el siguiente nivel es el inicio
  if (portada && ruta !== portada.destino) return portada.destino;
  return "/";
}

export function SubrouteBackButton({ to, label = "Volver" }: SubrouteBackButtonProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <button
      type="button"
      onClick={() => navigate(to ?? destinoDeVolver(pathname))}
      className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] px-3 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-on-surface-variant)] transition hover:border-[var(--color-primary)]/45 hover:text-[var(--color-on-surface)]"
    >
      <ChevronLeft size={14} />
      {label}
    </button>
  );
}
