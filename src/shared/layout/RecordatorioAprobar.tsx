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
  const { pathname, search } = useLocation();
  const [oculto, setOculto] = useState(false);
  const anterior = useRef(0);

  // Si ya está revisando pedidos, no hace falta recordárselo (ni sonar)
  const trabajando = pathname.startsWith("/pedidos-locales/") || (pathname === "/pedidos-locales" && search.includes("por_aprobar"));
  const refetchRef = useRef(lista.refetch);
  refetchRef.current = lista.refetch;
  const trabajandoRef = useRef(trabajando);
  trabajandoRef.current = trabajando;

  // Solo suena si la tarjeta se ve: nunca un sonido sin mensaje
  useEffect(() => {
    if (n > anterior.current && !trabajandoRef.current) {
      setOculto(false);
      sonarCampanita();
    }
    anterior.current = n;
  }, [n]);

  // Y cada 5 minutos mientras siga habiendo pedidos sin decidir
  useEffect(() => {
    if (n === 0) return;
    const t = window.setInterval(async () => {
      if (trabajandoRef.current) return;
      // Pregunta de nuevo al servidor: si ya no hay pendientes, ni mensaje ni sonido
      const r = await refetchRef.current();
      if ((r.data?.length ?? 0) === 0 || trabajandoRef.current) return;
      setOculto(false);
      sonarCampanita();
    }, 5 * 60_000);
    return () => window.clearInterval(t);
  }, [n > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!puedeAprobar || n === 0 || oculto || trabajando) return null;

  return (
    <div role="alert" className="fixed bottom-4 right-4 z-[45] flex max-w-sm items-start gap-3 rounded-2xl border-2 border-[var(--color-warning)] bg-[var(--color-surface-container-high)] p-4 shadow-2xl">
      <BellRing size={22} className="mt-0.5 shrink-0 text-[var(--color-warning)]" />
      <div className="min-w-0 flex-1">
        <p className="font-bold leading-snug">
          {n === 1 ? "Hay 1 pedido local esperando tu aprobación" : `Hay ${n} pedidos locales esperando tu aprobación`}
        </p>
        <p className="text-xs text-[var(--color-on-surface-variant)]">Falta aprobar o rechazar. Este aviso vuelve a sonar cada 5 minutos mientras haya pendientes.</p>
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
