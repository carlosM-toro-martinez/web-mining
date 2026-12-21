import { useEffect, type PropsWithChildren } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import {
  queryClient,
  restoreQueryCacheFromStorage,
  startPersistingQueryCache
} from "@/shared/lib/queryClient";
import { AuthProvider } from "@/features/auth/context/AuthContext";
import { startInventoryOfflineSync } from "@/features/inventory-offline/lib/inventoryOfflineQueue";
import { iniciarSincronizacionParte } from "@/features/tareas/offline/parteOffline";
import { iniciarSincronizacionActividades } from "@/features/actividadesExtra/offline/actividadesOffline";
import { iniciarSincronizacionPedidos } from "@/features/pedidosLocales/offline";
import { iniciarVigilanciaConexion } from "@/shared/lib/conexion";
import { ToastProvider } from "@/shared/ui/toast/ToastProvider";
import { ThemeProvider } from "@/shared/theme/ThemeProvider";

export function AppProviders({ children }: PropsWithChildren) {
  useEffect(() => {
    restoreQueryCacheFromStorage();
    const stopPersist = startPersistingQueryCache();
    const stop = startInventoryOfflineSync();
    const stopConexion = iniciarVigilanciaConexion();
    const stopPedidos = iniciarSincronizacionPedidos();
    const stopParte = iniciarSincronizacionParte();
    const stopActividades = iniciarSincronizacionActividades();
    return () => {
      stopPersist();
      stop();
      stopPedidos();
      stopParte();
      stopActividades();
      stopConexion();
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>{children}</AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
