// Actividades extra sin internet (misma técnica que el parte diario).
//
// Avisar de una actividad se puede hacer en mina sin señal: queda guardada en el teléfono
// ("Por enviar") y se manda sola al volver el internet. Lleva un clienteId, así que si el
// reenvío se repite el servidor devuelve la misma actividad en vez de crear otra.
// Confirmar, cancelar o dar seguimiento sí necesitan internet.
import Dexie, { liveQuery, type EntityTable } from "dexie";
import { useEffect, useState } from "react";
import { alVolverLaConexion, estadoConexion, marcarEnLinea, marcarSinInternet } from "@/shared/lib/conexion";
import { ApiError } from "@/shared/api/core/apiError";
import { getStoredAuthSession } from "@/features/auth/lib/authSessionStorage";
import { queryClient } from "@/shared/lib/queryClient";
import { esFaltaDeSenal, nuevoClienteId } from "@/features/pedidosLocales/offline";
import * as api from "@/features/actividadesExtra/api/actividadesExtraApi";
import type { ActividadPayload } from "@/features/actividadesExtra/model/actividadesExtra.schema";

export interface ActividadPendiente {
  // Es también el clienteId que se manda al servidor
  id: string;
  userId: number;
  creadoEn: string;
  payload: ActividadPayload;
  intentos: number;
  error?: string;
}

class ActividadesDb extends Dexie {
  cola!: EntityTable<ActividadPendiente, "id">;
  constructor() {
    super("actividades_extra_db");
    this.version(1).stores({ cola: "id, userId" });
  }
}
const db = new ActividadesDb();

const usuarioActual = () => getStoredAuthSession()?.user.id ?? null;
const refrescar = () => queryClient.invalidateQueries({ queryKey: ["actividades-extra"] });

async function colaDe(userId: number) {
  return (await db.cola.where("userId").equals(userId).toArray()).sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));
}

export async function descartarPendiente(id: string) {
  await db.cola.delete(id);
}

// Intenta mandarla ya. Sin señal se guarda en el teléfono y se manda sola después.
export async function crearOGuardar(payload: ActividadPayload): Promise<"enviado" | "guardado"> {
  const userId = usuarioActual();
  if (!userId) throw new Error("Sesión no iniciada");
  const id = nuevoClienteId();

  if (estadoConexion() === "en_linea") {
    try {
      await api.crearActividad({ ...payload, clienteId: id });
      marcarEnLinea();
      void refrescar();
      return "enviado";
    } catch (error) {
      if (!esFaltaDeSenal(error)) throw error;
      marcarSinInternet();
    }
  }
  await db.cola.put({ id, userId, creadoEn: new Date().toISOString(), payload, intentos: 0 });
  void sincronizarActividades();
  return "guardado";
}

let enCurso: Promise<number> | null = null;

export function sincronizarActividades() {
  if (enCurso) return enCurso;
  enCurso = (async () => {
    const userId = usuarioActual();
    if (!userId || estadoConexion() === "sin_internet") return 0;
    let enviadas = 0;
    for (const op of await colaDe(userId)) {
      if (op.error) continue;
      try {
        await api.crearActividad({ ...op.payload, clienteId: op.id });
        await db.cola.delete(op.id);
        enviadas += 1;
        marcarEnLinea();
      } catch (error) {
        if (esFaltaDeSenal(error) || (error instanceof ApiError && error.statusCode === 401)) {
          await db.cola.update(op.id, { intentos: op.intentos + 1 });
          if (!(error instanceof ApiError && error.statusCode === 401)) marcarSinInternet();
          break;
        }
        // El servidor la rechazó (por ejemplo, ya no tiene permiso): se deja a la vista para corregirla o descartarla
        await db.cola.update(op.id, { intentos: op.intentos + 1, error: error instanceof Error ? error.message : "No se pudo enviar" });
      }
    }
    if (enviadas > 0) await refrescar();
    return enviadas;
  })().finally(() => {
    enCurso = null;
  });
  return enCurso;
}

export function iniciarSincronizacionActividades() {
  const intentar = () => void sincronizarActividades();
  const dejarDeOirConexion = alVolverLaConexion(intentar);
  const intervalo = window.setInterval(async () => {
    const userId = usuarioActual();
    if (!userId) return;
    if ((await colaDe(userId)).some((o) => !o.error)) intentar();
  }, 10_000);
  intentar();
  return () => {
    dejarDeOirConexion();
    window.clearInterval(intervalo);
  };
}

export function useColaActividades(userId: number | null) {
  const [items, setItems] = useState<ActividadPendiente[]>([]);
  useEffect(() => {
    if (!userId) {
      setItems([]);
      return;
    }
    const sub = liveQuery(() => db.cola.where("userId").equals(userId).toArray()).subscribe({
      next: (lista) => setItems(lista.sort((a, b) => a.creadoEn.localeCompare(b.creadoEn))),
      error: () => setItems([])
    });
    return () => sub.unsubscribe();
  }, [userId]);
  return items;
}
