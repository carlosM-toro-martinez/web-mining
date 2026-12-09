// ¿Hay internet de verdad?
//
// navigator.onLine solo dice si el teléfono está pegado a una red (wifi o datos),
// no si esa red llega a Internet. Por eso además se pregunta al servidor
// (/api/health) y se recuerda la respuesta. Cualquier parte de la app puede
// suscribirse a los cambios: al volver la conexión se dispara el envío de lo
// que quedó pendiente.
import { useSyncExternalStore } from "react";
import { httpClient } from "@/shared/api/core/httpClient";

export type EstadoConexion = "en_linea" | "sin_internet";

let estado: EstadoConexion = typeof navigator !== "undefined" && navigator.onLine === false ? "sin_internet" : "en_linea";
const oyentes = new Set<() => void>();
const alRecuperar = new Set<() => void>();
let revisando: Promise<EstadoConexion> | null = null;

function cambiar(nuevo: EstadoConexion) {
  if (nuevo === estado) return;
  const habiaCaido = estado === "sin_internet";
  estado = nuevo;
  oyentes.forEach((o) => o());
  if (habiaCaido && nuevo === "en_linea") alRecuperar.forEach((f) => f());
}

export const estadoConexion = () => estado;
export const marcarEnLinea = () => cambiar("en_linea");
export const marcarSinInternet = () => cambiar("sin_internet");

// Pregunta al servidor. Tarda como máximo unos segundos.
export function comprobarConexion(): Promise<EstadoConexion> {
  if (revisando) return revisando;
  revisando = (async () => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      cambiar("sin_internet");
      return estado;
    }
    const control = new AbortController();
    const corte = window.setTimeout(() => control.abort(), 5000);
    try {
      const base = String(httpClient.defaults.baseURL ?? "").replace(/\/+$/, "");
      const r = await fetch(`${base}/api/health?t=${Date.now()}`, { cache: "no-store", signal: control.signal });
      cambiar(r.ok ? "en_linea" : "sin_internet");
    } catch {
      cambiar("sin_internet");
    } finally {
      window.clearTimeout(corte);
    }
    return estado;
  })().finally(() => {
    revisando = null;
  });
  return revisando;
}

export function suscribirConexion(fn: () => void) {
  oyentes.add(fn);
  return () => {
    oyentes.delete(fn);
  };
}

// Se llama una sola vez cuando se cae y vuelve la conexión
export function alVolverLaConexion(fn: () => void) {
  alRecuperar.add(fn);
  return () => {
    alRecuperar.delete(fn);
  };
}

export function useEstadoConexion(): EstadoConexion {
  return useSyncExternalStore(suscribirConexion, estadoConexion, estadoConexion);
}

// Vigila la conexión: cambios del teléfono, volver a la app, y revisión periódica
// (más seguido mientras no hay internet, para detectar el regreso casi al instante).
export function iniciarVigilanciaConexion() {
  const revisar = () => void comprobarConexion();
  const alOnline = () => revisar();
  const alOffline = () => cambiar("sin_internet");
  const alVolverVisible = () => {
    if (document.visibilityState === "visible") revisar();
  };
  window.addEventListener("online", alOnline);
  window.addEventListener("offline", alOffline);
  window.addEventListener("focus", revisar);
  document.addEventListener("visibilitychange", alVolverVisible);

  let parar = false;
  let temporizador = 0;
  const vuelta = () => {
    if (parar) return;
    if (document.visibilityState === "visible") revisar();
    temporizador = window.setTimeout(vuelta, estado === "sin_internet" ? 4000 : 20000);
  };
  revisar();
  temporizador = window.setTimeout(vuelta, 4000);

  return () => {
    parar = true;
    window.clearTimeout(temporizador);
    window.removeEventListener("online", alOnline);
    window.removeEventListener("offline", alOffline);
    window.removeEventListener("focus", revisar);
    document.removeEventListener("visibilitychange", alVolverVisible);
  };
}
