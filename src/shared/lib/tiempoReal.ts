// Avisos al instante: el servidor empuja un mensaje cuando hay algo nuevo
// (aprobaron tu pedido, llegó a almacén...) y la app actualiza la campanita y
// las listas abiertas sin esperar. Si el canal se cae, la app sigue
// consultando cada 30 s como antes.
import { useEffect } from "react";
import { io } from "socket.io-client";
import { useQueryClient } from "@tanstack/react-query";
import { httpClient } from "@/shared/api/core/httpClient";
import { getAuthToken } from "@/shared/lib/authToken";
import { comprobarConexion, marcarEnLinea } from "@/shared/lib/conexion";

export function useTiempoReal(activo: boolean) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!activo) return;
    const base = String(httpClient.defaults.baseURL ?? "").replace(/\/+$/, "");
    const socket = io(base, {
      // Siempre con la sesión más reciente (se renueva sola cada cierto tiempo)
      auth: (dar) => dar({ token: getAuthToken() ?? "" }),
      transports: ["websocket", "polling"],
      reconnectionDelayMax: 8000
    });
    let reintento = 0;

    socket.on("connect", () => marcarEnLinea());
    socket.on("disconnect", () => void comprobarConexion());
    // Si rechazó la sesión (venció) no reconecta solo: se vuelve a intentar con la renovada
    socket.on("connect_error", () => {
      window.clearTimeout(reintento);
      reintento = window.setTimeout(() => {
        if (!socket.connected) socket.connect();
      }, 10_000);
    });
    socket.on("notificacion:nueva", () => {
      void qc.invalidateQueries({ queryKey: ["notificaciones"] });
      void qc.invalidateQueries({ queryKey: ["tareas"] });
      void qc.invalidateQueries({ queryKey: ["envios"] });
      void qc.invalidateQueries({ queryKey: ["actividades-extra"] });
      void qc.invalidateQueries({ queryKey: ["pedidos-locales"] });
      void qc.invalidateQueries({ queryKey: ["pedidosLocales"], predicate: (q) => q.queryKey[1] !== "catalogo" && q.queryKey[1] !== "contexto" });
    });

    // Un pedido llegó incompleto: se refresca el aviso fijo de Pedidos y Recepción
    socket.on("compra:incompleta", () => {
      void qc.invalidateQueries({ queryKey: ["compras"] });
    });

    return () => {
      window.clearTimeout(reintento);
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [activo, qc]);
}
