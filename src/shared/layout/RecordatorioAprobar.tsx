import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { BellRing, X } from "lucide-react";
import { useContextoPedidos, useListaPedidos } from "@/features/pedidosLocales/hooks";
import { sonarCampanita } from "@/shared/lib/campanita";

// Para quien aprueba: mientras haya pedidos sin aprobar ni rechazar, abajo a la derecha
// queda un recordatorio y vuelve a sonar cada 5 minutos (aunque ya haya leído el aviso).
export function RecordatorioAprobar() {
  const contexto = useContextoPedidos();
  const puedeAprobar = Boolean(contexto.data?.puedeAprobar);
  const lista = useListaPedidos({ vista: "por_aprobar" }, puedeAprobar);
  const n = lista.data?.length ?? 0;
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [oculto, setOculto] = useState(false);
  const anterior = useRef(0);

  // Suena cuando aparece algo nuevo por aprobar
  useEffect(() => {
    if (n > anterior.current) {
      setOculto(false);
      sonarCampanita();
    }
    anterior.current = n;
  }, [n]);

  // Y cada 5 minutos mientras siga pendiente
  useEffect(() => {
    if (n === 0) return;
    const t = window.setInterval(() => {
      setOculto(false);
      sonarCampanita();
    }, 5 * 60_000);
    return () => window.clearInterval(t);
  }, [n > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!puedeAprobar || n === 0 || oculto || pathname.startsWith("/pedidos-locales")) return null;

  return (
    <div role="alert" className="fixed bottom-4 right-4 z-[45] flex max-w-sm items-start gap-3 rounded-2xl border-2 border-[var(--color-warning)] bg-[var(--color-surface-container-high)] p-4 shadow-2xl">
      <BellRing size={22} className="mt-0.5 shrink-0 text-[var(--color-warning)]" />
      <div className="min-w-0 flex-1">
        <p className="font-bold leading-snug">
          {n === 1 ? "Hay 1 pedido local esperando tu aprobación" : `Hay ${n} pedidos locales esperando tu aprobación`}
        </p>
        <p className="text-xs text-[var(--color-on-surface-variant)]">Falta aprobar o rechazar. Este aviso vuelve a sonar cada 5 minutos.</p>
        <button type="button" onClick={() => navigate("/pedidos-locales?vista=por_aprobar")} className="mt-2 rounded-xl bg-[var(--color-primary)] px-4 py-1.5 text-sm font-bold text-[var(--color-on-primary)]">
          Revisar ahora
        </button>
      </div>
      <button type="button" onClick={() => setOculto(true)} aria-label="Ocultar por ahora" className="shrink-0 text-[var(--color-on-surface-variant)]">
        <X size={18} />
      </button>
    </div>
  );
}
