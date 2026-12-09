import { useEffect, useRef, useState } from "react";
import { campanitaSilenciada, silenciarCampanita, sonarCampanita } from "@/shared/lib/campanita";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/shared/ui/toast/ToastProvider";
import { Bell, BellOff, BellRing, CheckCheck, Volume2, VolumeX, ClipboardCheck, CornerUpLeft, MessageSquare, Send, ListTodo } from "lucide-react";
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
  TAREA_ASIGNADA: { icono: ListTodo, color: "var(--color-tertiary)" }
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

  // Suena al abrir la app con avisos sin leer, y cada vez que llega uno nuevo
  useEffect(() => {
    if (!consulta.data) return;
    const previo = anterior.current;
    if ((previo === null && noLeidas > 0) || (previo !== null && noLeidas > previo)) {
      sonarCampanita();
      avisarQueSuena();
    }
    anterior.current = noLeidas;
  }, [consulta.data, noLeidas]);

  // Siempre que suena, también se dice POR QUÉ: un mensaje con lo que está sin leer
  const sinLeer = useRef<string[]>([]);
  sinLeer.current = items.filter((n) => !n.leida).map((n) => n.titulo);
  const avisarQueSuena = () => {
    const t = sinLeer.current;
    if (t.length === 0) return;
    showSuccess(`🔔 ${t.length === 1 ? "Tienes 1 aviso sin leer" : `Tienes ${t.length} avisos sin leer`}: «${t[0]}»${t.length > 1 ? ` y ${t.length - 1} más` : ""}.`, 12_000);
  };
  // Si hay avisos sin leer, vuelve a sonar cada 5 minutos hasta que se atiendan
  const hayPendientes = noLeidas > 0;
  useEffect(() => {
    if (!hayPendientes) return;
    const t = window.setInterval(() => {
      sonarCampanita();
      avisarQueSuena();
    }, 5 * 60_000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hayPendientes]);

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
        <div className="absolute right-0 z-50 mt-2 w-[min(380px,calc(100vw-24px))] overflow-hidden rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container)] shadow-2xl">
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
