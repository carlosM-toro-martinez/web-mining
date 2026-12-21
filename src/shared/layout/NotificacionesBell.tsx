import { useEffect, useRef, useState } from "react";
import { campanitaSilenciada, silenciarCampanita, sonarCampanita } from "@/shared/lib/campanita";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/shared/ui/toast/ToastProvider";
import { Bell, BellOff, BellRing, CalendarClock, CheckCheck, Volume2, VolumeX, ClipboardCheck, CornerUpLeft, MessageSquare, Send, ListTodo, PackageX } from "lucide-react";
import {
  useLeerNotificacionMutation,
  useLeerTodasNotificacionesMutation,
  useNotificacionesQuery
} from "@/features/tareas/hooks/useTareas";

const ICONOS: Record<string, { icono: typeof Bell; color: string }> = {
  PARTE_DEVUELTO: { icono: CornerUpLeft, color: "var(--color-warning)" },
  PARTE_REVISADO: { icono: ClipboardCheck, color: "var(--color-success)" },
  PARTE_ENTREGADO: { icono: Send, color: "var(--color-primary)" },
  PARTE_MENSAJE: { icono: MessageSquare, color: "var(--color-primary)" },
  TAREA_ASIGNADA: { icono: ListTodo, color: "var(--color-tertiary)" },
  COMPRA_INCOMPLETA: { icono: PackageX, color: "var(--color-warning)" },
  ACTIVIDAD_EXTRA: { icono: CalendarClock, color: "var(--color-warning)" },
  ACTIVIDAD_EXTRA_CAMBIO: { icono: CalendarClock, color: "var(--color-primary)" },
  ACTIVIDAD_EXTRA_MENSAJE: { icono: MessageSquare, color: "var(--color-primary)" }
};

function hace(iso: string) {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ayer" : `hace ${d} días`;
}

export function NotificacionesBell() {
  const navigate = useNavigate();
  const { showSuccess } = useToast();
  const consulta = useNotificacionesQuery();
  const leer = useLeerNotificacionMutation();
  const leerTodas = useLeerTodasNotificacionesMutation();
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) setAbierto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", esc);
    };
  }, [abierto]);

  const items = consulta.data?.items ?? [];
  const noLeidas = consulta.data?.noLeidas ?? 0;
  const [silencio, setSilencio] = useState(campanitaSilenciada());
  // null = todavía no cargó la primera vez
  const anterior = useRef<number | null>(null);

  // Suena SOLO cuando llega un aviso nuevo (y siempre con un mensaje que dice cuál es).
  // Al abrir la app solo suena si hay un aviso sin leer de los últimos 30 minutos.
  // Lo viejo sin leer no vuelve a sonar: queda el numerito rojo en la campanita.
  useEffect(() => {
    if (!consulta.data) return;
    const previo = anterior.current;
    anterior.current = noLeidas;
    const sinLeer = items.filter((n) => !n.leida);
    const recientes = sinLeer.filter((n) => Date.now() - new Date(n.createdAt).getTime() < 30 * 60_000);
    const hayNuevo = previo === null ? recientes.length > 0 : noLeidas > previo;
    if (!hayNuevo) return;
    const nuevos = previo === null ? recientes : sinLeer.slice(0, Math.max(1, noLeidas - previo));
    sonarCampanita();
    const [primero] = nuevos;
    if (primero) {
      showSuccess(`🔔 ${primero.titulo}${nuevos.length > 1 ? ` (y ${nuevos.length - 1} aviso${nuevos.length > 2 ? "s" : ""} más)` : ""}`, 12_000);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consulta.data, noLeidas]);

  return (
    <div ref={caja} className="relative">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-label={noLeidas > 0 ? `Notificaciones (${noLeidas} sin leer)` : "Notificaciones"}
        className="relative p-2 text-[var(--color-on-surface-variant)] transition-colors hover:text-[var(--color-primary)]"
      >
        {noLeidas > 0 ? <BellRing size={18} className="text-[var(--color-primary)]" /> : <Bell size={18} />}
        {noLeidas > 0 ? (
          <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-error)] px-1 text-[10px] font-bold leading-none text-white">
            {noLeidas > 9 ? "9+" : noLeidas}
          </span>
        ) : null}
      </button>

      {abierto ? (
        <div className="fixed inset-x-3 top-16 z-50 overflow-hidden sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-[380px] rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container)] shadow-2xl">
          <div className="flex items-center justify-between border-b border-[var(--color-border-soft)] px-4 py-3">
            <h3 className="font-headline text-sm font-bold">Notificaciones</h3>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const nuevo = !silencio;
                  silenciarCampanita(nuevo);
                  setSilencio(nuevo);
                  if (!nuevo) sonarCampanita(true);
                }}
                title={silencio ? "Activar el sonido de campanita" : "Silenciar la campanita"}
                aria-label={silencio ? "Activar sonido" : "Silenciar sonido"}
                className="text-[var(--color-on-surface-variant)] hover:text-[var(--color-primary)]"
              >
                {silencio ? <VolumeX size={15} /> : <Volume2 size={15} />}
              </button>
            {noLeidas > 0 ? (
              <button type="button" onClick={() => leerTodas.mutate()} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary)] hover:underline">
                <CheckCheck size={13} /> Marcar todas como leídas
              </button>
            ) : null}
            </div>
          </div>
          {items.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-[var(--color-on-surface-variant)]">
              <BellOff size={28} className="mx-auto mb-2 opacity-50" />
              No tienes notificaciones.
            </div>
          ) : (
            <ul className="max-h-[420px] divide-y divide-[var(--color-border-soft)] overflow-y-auto">
              {items.map((n) => {
                const meta = ICONOS[n.tipo] ?? { icono: Bell, color: "var(--color-primary)" };
                const Icono = meta.icono;
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (!n.leida) leer.mutate(n.id);
                        setAbierto(false);
                        if (n.enlace) navigate(n.enlace);
                      }}
                      className={`flex w-full gap-3 px-4 py-3 text-left transition hover:bg-[var(--color-surface-container-high)] ${n.leida ? "" : "bg-[var(--color-primary)]/6"}`}
                    >
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={{ background: `color-mix(in srgb, ${meta.color} 18%, transparent)`, color: meta.color }}>
                        <Icono size={15} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[13px] leading-snug ${n.leida ? "" : "font-bold"}`}>{n.titulo}</span>
                        {n.mensaje ? <span className="mt-0.5 line-clamp-2 block text-xs text-[var(--color-on-surface-variant)]">{n.mensaje}</span> : null}
                        <span className="mt-1 block text-[11px] text-[var(--color-on-surface-variant)] opacity-80">{hace(n.createdAt)}</span>
                      </span>
                      {!n.leida ? <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[var(--color-primary)]" /> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
