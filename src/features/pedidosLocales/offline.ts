// Pedidos locales sin internet.
//
// Todo pedido nuevo se guarda primero en el teléfono (cola) y después se manda.
// Si no hay señal queda "Por enviar" y se manda solo cuando vuelve: al abrir la
// app, al recuperar la conexión y cada 30 s. El clienteId hace que un reenvío
// nunca cree un pedido repetido en el servidor.
// También se guardan el contexto (áreas, permisos) y el catálogo de productos,
// para poder pedir con el buscador aunque no haya internet.
import Dexie, { liveQuery, type EntityTable } from "dexie";
import { useEffect, useState } from "react";
import { ApiError } from "@/shared/api/core/apiError";
import { getStoredAuthSession } from "@/features/auth/lib/authSessionStorage";
import { queryClient } from "@/shared/lib/queryClient";
import { pedidosApi, type CrearPedidoPayload } from "@/features/pedidosLocales/api";

export interface PedidoEnCola {
  clienteId: string;
  userId: number;
  areaNombre: string;
  payload: CrearPedidoPayload;
  intentos: number;
  // Error que necesita que la persona haga algo (no los de falta de señal)
  error?: string;
  // Id en el servidor cuando ya llegó (se borra enseguida de la cola)
  enviadoId?: string;
}

interface Guardado {
  clave: string;
  valor: unknown;
  guardadoEn: string;
}

class PedidosLocalesDb extends Dexie {
  cola!: EntityTable<PedidoEnCola, "clienteId">;
  guardado!: EntityTable<Guardado, "clave">;

  constructor() {
    super("pedidos_locales_db");
    this.version(1).stores({
      cola: "clienteId, userId",
      guardado: "clave"
    });
  }
}

export const pedidosDb = new PedidosLocalesDb();

export const nuevoClienteId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

// ── Guardado local (contexto, catálogo, borrador) ──────────────────────────
export async function leerGuardado<T>(clave: string): Promise<{ valor: T; guardadoEn: string } | null> {
  try {
    const g = await pedidosDb.guardado.get(clave);
    return g ? { valor: g.valor as T, guardadoEn: g.guardadoEn } : null;
  } catch {
    return null;
  }
}

export async function escribirGuardado(clave: string, valor: unknown) {
  try {
    await pedidosDb.guardado.put({ clave, valor, guardadoEn: new Date().toISOString() });
  } catch {
    // sin espacio o sin IndexedDB: la app sigue funcionando en línea
  }
}

export async function borrarGuardado(clave: string) {
  try {
    await pedidosDb.guardado.delete(clave);
  } catch {
    // nada
  }
}

// ── Conexión ────────────────────────────────────────────────────────────────
// Falta de señal o servidor caído: se reintenta más tarde sin molestar
export function esFaltaDeSenal(error: unknown) {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  if (!(error instanceof ApiError)) return false;
  if (error.statusCode === undefined) {
    const msg = error.message.toLowerCase();
    return msg.includes("no se pudo conectar") || msg.includes("network") || msg.includes("timeout") || msg.includes("inesperado de red");
  }
  return error.statusCode >= 500 || error.statusCode === 408 || error.statusCode === 429;
}

export function useEnLinea() {
  const [enLinea, setEnLinea] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));
  useEffect(() => {
    const on = () => setEnLinea(true);
    const off = () => setEnLinea(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return enLinea;
}

// ── Cola ────────────────────────────────────────────────────────────────────
const usuarioActual = () => getStoredAuthSession()?.user.id ?? null;

export async function encolar(item: Omit<PedidoEnCola, "intentos">) {
  await pedidosDb.cola.put({ ...item, intentos: 0 });
}

export async function quitarDeCola(clienteId: string) {
  await pedidosDb.cola.delete(clienteId);
}

let enCurso: Promise<SincronizacionResultado> | null = null;

export interface SincronizacionResultado {
  enviados: { clienteId: string; id: string }[];
  sinSenal: boolean;
}

// Manda lo que está en la cola del usuario actual, en el orden en que se hizo
export function sincronizarPedidos(): Promise<SincronizacionResultado> {
  if (enCurso) return enCurso;
  enCurso = (async () => {
    const resultado: SincronizacionResultado = { enviados: [], sinSenal: false };
    const userId = usuarioActual();
    if (!userId) return resultado;
    if (typeof navigator !== "undefined" && !navigator.onLine) return { ...resultado, sinSenal: true };

    const items = (await pedidosDb.cola.where("userId").equals(userId).toArray()).sort((a, b) =>
      a.payload.creadoEn.localeCompare(b.payload.creadoEn)
    );
    for (const item of items) {
      // Los que tienen un error esperan a que la persona los corrija
      if (item.error) continue;
      try {
        const { pedido } = await pedidosApi.crear(item.payload);
        await pedidosDb.cola.delete(item.clienteId);
        resultado.enviados.push({ clienteId: item.clienteId, id: pedido.id });
      } catch (error) {
        // Sin señal, o la sesión venció: se reintenta cuando vuelva a entrar
        if (esFaltaDeSenal(error) || (error instanceof ApiError && error.statusCode === 401)) {
          await pedidosDb.cola.update(item.clienteId, { intentos: item.intentos + 1 });
          resultado.sinSenal = true;
          break;
        }
        const mensaje = error instanceof Error ? error.message : "No se pudo enviar";
        await pedidosDb.cola.update(item.clienteId, { intentos: item.intentos + 1, error: mensaje });
      }
    }
    if (resultado.enviados.length) await queryClient.invalidateQueries({ queryKey: ["pedidosLocales"] });
    return resultado;
  })().finally(() => {
    enCurso = null;
  });
  return enCurso;
}

export function iniciarSincronizacionPedidos() {
  const alVolver = () => void sincronizarPedidos();
  window.addEventListener("online", alVolver);
  const intervalo = window.setInterval(alVolver, 30_000);
  void sincronizarPedidos();
  return () => {
    window.removeEventListener("online", alVolver);
    window.clearInterval(intervalo);
  };
}

// Lo que todavía está en el teléfono (se actualiza solo)
export function useColaPedidos(userId: number | null) {
  const [items, setItems] = useState<PedidoEnCola[]>([]);
  useEffect(() => {
    if (!userId) {
      setItems([]);
      return;
    }
    const sub = liveQuery(() => pedidosDb.cola.where("userId").equals(userId).toArray()).subscribe({
      next: (lista) => setItems(lista.sort((a, b) => b.payload.creadoEn.localeCompare(a.payload.creadoEn))),
      error: () => setItems([])
    });
    return () => sub.unsubscribe();
  }, [userId]);
  return items;
}
