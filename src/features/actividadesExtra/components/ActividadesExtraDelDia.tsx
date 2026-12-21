import { Link } from "react-router-dom";
import { CalendarClock, ChevronRight } from "lucide-react";
import { useActividadesQuery } from "@/features/actividadesExtra/hooks/useActividadesExtra";
import { ESTADO_ACTIVIDAD_META, rangoHoras } from "@/features/actividadesExtra/lib/actividadesUi";

// Para la pantalla de revisión y el parte: las actividades extra en las que participó esa persona ese día.
// No muestra nada si no hay (o si no se tiene permiso para verlas).
export function ActividadesExtraDelDia({ userId, fecha }: { userId: number; fecha: string }) {
  const consulta = useActividadesQuery({ desde: fecha, hasta: fecha, userId });
  const items = consulta.data ?? [];
  if (items.length === 0) return null;

  return (
    <article className="rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)]">
      <header className="flex items-center gap-2 border-b border-[var(--color-border-soft)] px-5 py-3">
        <CalendarClock size={18} className="text-[var(--color-primary)]" />
        <h2 className="font-headline text-base font-bold">Actividades extra de este día</h2>
        <span className="text-xs text-[var(--color-on-surface-variant)]">fuera del horario laboral</span>
      </header>
      <ul className="divide-y divide-[var(--color-border-soft)]">
        {items.map((a) => {
          const estado = ESTADO_ACTIVIDAD_META[a.estado];
          return (
            <li key={a.id}>
              <Link to={`/tareas/actividades-extra?actividad=${a.id}`} className="flex items-center gap-3 px-5 py-3 text-sm transition hover:bg-[var(--color-surface-container-high)]">
                <span className="w-36 shrink-0 font-semibold tabular-nums">{rangoHoras(a.horaInicio, a.horaFin)}</span>
                <span className="min-w-0 flex-1 truncate">
                  <strong>{a.titulo}</strong>
                  {a.lugar ? <span className="text-[var(--color-on-surface-variant)]"> · {a.lugar}</span> : null}
                </span>
                <span className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ color: estado.color, background: `color-mix(in srgb, ${estado.color} 14%, transparent)` }}>
                  {estado.label}
                </span>
                <ChevronRight size={16} className="shrink-0 text-[var(--color-on-surface-variant)]" />
              </Link>
            </li>
          );
        })}
      </ul>
    </article>
  );
}
