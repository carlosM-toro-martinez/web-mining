import { useState } from "react";
import { CheckCircle2, CloudOff, Loader2, RefreshCw, Send, Wifi } from "lucide-react";
import { useAuth } from "@/features/auth/context/AuthContext";
import { enviarPendientesAhora, useColaPedidos } from "@/features/pedidosLocales/offline";
import { comprobarConexion, useEstadoConexion } from "@/shared/lib/conexion";
import { useToast } from "@/shared/ui/toast/ToastProvider";

// Puntito en la cabecera: se ve en todas las pantallas si hay internet o no
export function EstadoConexion() {
  const estado = useEstadoConexion();
  const ok = estado === "en_linea";
  return (
    <span
      className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
        ok ? "bg-[color-mix(in_srgb,var(--color-success)_16%,transparent)] text-[var(--color-success)]" : "bg-[color-mix(in_srgb,var(--color-error)_16%,transparent)] text-[var(--color-error)]"
      }`}
      title={ok ? "Hay internet" : "Sin internet"}
    >
      {ok ? <Wifi size={13} /> : <CloudOff size={13} />}
      {ok ? "En línea" : "Sin internet"}
    </span>
  );
}

// Franja grande bajo la cabecera: aparece cuando no hay internet o hay pedidos esperando enviarse
export function useBarraConexionVisible() {
  const { user } = useAuth();
  const estado = useEstadoConexion();
  const pendientes = useColaPedidos(user?.id ?? null).length;
  return estado === "sin_internet" || pendientes > 0;
}

export function ConexionBarra({ className = "" }: { className?: string }) {
  const { user } = useAuth();
  const estado = useEstadoConexion();
  const cola = useColaPedidos(user?.id ?? null);
  const { showSuccess, showError } = useToast();
  const [ocupado, setOcupado] = useState(false);
  const pendientes = cola.length;
  const conError = cola.filter((p) => p.error).length;

  if (estado === "en_linea" && pendientes === 0) return null;

  const accion = async () => {
    setOcupado(true);
    try {
      const r = await enviarPendientesAhora();
      if (r.enviados.length) showSuccess(r.enviados.length === 1 ? "Pedido enviado." : `${r.enviados.length} pedidos enviados.`);
      else if (r.sinSenal) showError("Todavía no hay internet. Se enviará solo cuando vuelva.");
    } finally {
      setOcupado(false);
    }
  };
  const probar = async () => {
    setOcupado(true);
    try {
      await comprobarConexion();
    } finally {
      setOcupado(false);
    }
  };

  const sinInternet = estado === "sin_internet";
  const texto = sinInternet
    ? pendientes > 0
      ? `Sin internet. ${pendientes === 1 ? "1 pedido está guardado" : `${pendientes} pedidos están guardados`} en tu teléfono y se enviará${pendientes === 1 ? "" : "n"} solo al volver.`
      : "Sin internet. Lo que pidas se guardará en tu teléfono y se enviará solo al volver."
    : conError === pendientes
      ? `${pendientes === 1 ? "Hay un pedido" : `Hay ${pendientes} pedidos`} que no se pudo enviar. Revísalo en Pedidos locales.`
      : `Hay internet. ${pendientes === 1 ? "1 pedido está esperando" : `${pendientes} pedidos están esperando`} para enviarse.`;

  return (
    <div
      role="status"
      className={`fixed right-0 top-16 z-30 flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm font-semibold shadow-md lg:px-8 ${
        sinInternet ? "bg-[var(--color-error)] text-white" : "bg-[var(--color-warning)] text-black"
      } ${className}`}
    >
      {sinInternet ? <CloudOff size={18} className="shrink-0" /> : <CheckCircle2 size={18} className="shrink-0" />}
      <span className="min-w-0 flex-1">{texto}</span>
      <button
        type="button"
        disabled={ocupado}
        onClick={() => void (sinInternet ? probar() : accion())}
        className={`flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold disabled:opacity-60 ${
          sinInternet ? "bg-white/95 text-[var(--color-error)]" : "bg-black/85 text-white"
        }`}
      >
        {ocupado ? <Loader2 size={16} className="animate-spin" /> : sinInternet ? <RefreshCw size={16} /> : <Send size={16} />}
        {ocupado ? (sinInternet ? "Probando…" : "Enviando…") : sinInternet ? "Probar conexión" : "Enviar ahora"}
      </button>
    </div>
  );
}
