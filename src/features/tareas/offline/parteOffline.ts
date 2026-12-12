// Parte diario sin internet (misma técnica que los pedidos locales).
//
// Lo que la persona anota en su parte (tareas nuevas, horas, avance, notas) se manda
// al servidor si hay internet. Si no hay señal, queda guardado en el teléfono ("Por enviar")
// y se manda solo al volver el internet, en el mismo orden en que se hizo.
// Las tareas nuevas llevan un clienteId: si el reenvío se repite, el servidor devuelve la
// misma tarea en vez de crear otra. Mientras algo está por enviar, la pantalla muestra el
// parte con esos cambios ya aplicados.
import Dexie, { liveQuery, type EntityTable } from "dexie";
import { useEffect, useState } from "react";
import { alVolverLaConexion, comprobarConexion, estadoConexion, marcarEnLinea, marcarSinInternet } from "@/shared/lib/conexion";
import { ApiError } from "@/shared/api/core/apiError";
import { getStoredAuthSession } from "@/features/auth/lib/authSessionStorage";
import { queryClient } from "@/shared/lib/queryClient";
import { esFaltaDeSenal, nuevoClienteId } from "@/features/pedidosLocales/offline";
import * as api from "@/features/tareas/api/tareasApi";
import type { ParteDiario, ReporteDiaPayload, Tarea, TareaPayload, TareasContexto, TareaUpdatePayload } from "@/features/tareas/model/tareas.schema";

export type TipoOp = "crear" | "actualizar" | "reportar" | "parte" | "eliminar";

export interface GuardarPartePayload {
  fecha: string;
  sugerencias?: string;
  observaciones?: string;
  nota?: string;
}

export interface OpParte {
  // Para "crear" es también el clienteId que se manda al servidor
  id: string;
  userId: number;
  tipo: TipoOp;
  creadoEn: string;
  // Tarea a la que se refiere. Negativo = tarea creada sin internet que aún no llegó al servidor
  tareaId?: number;
  payload: unknown;
  intentos: number;
  error?: string;
}

interface Guardado {
  clave: string;
  valor: unknown;
}

class ParteDb extends Dexie {
  cola!: EntityTable<OpParte, "id">;
  guardado!: EntityTable<Guardado, "clave">;
  constructor() {
    super("parte_diario_db");
    this.version(1).stores({ cola: "id, userId", guardado: "clave" });
  }
}
const db = new ParteDb();

const usuarioActual = () => getStoredAuthSession()?.user.id ?? null;

// ── Respaldo de lo último que se vio (para abrir el parte sin internet) ───────
export async function leerRespaldo<T>(clave: string): Promise<T | null> {
  try {
    return ((await db.guardado.get(clave))?.valor as T | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function escribirRespaldo(clave: string, valor: unknown) {
  try {
    await db.guardado.put({ clave, valor });
  } catch {
    // sin espacio: la app sigue funcionando en línea
  }
}

// Fecha de hoy en Bolivia (UTC-4) tomada del teléfono, para cuando el servidor no responde
export const hoyBoliviaLocal = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);

// Parte vacío para poder anotar hoy aunque nunca se haya abierto ese día sin internet
export function parteVacio(contexto: TareasContexto, fecha: string): ParteDiario {
  return {
    fecha,
    usuario: { ...contexto.usuario, jefeNombre: null },
    parte: { estado: "BORRADOR", sugerencias: "", observaciones: "", nota: "", entregadoAt: null, revisadoAt: null, revisadoPorNombre: null },
    superiores: [],
    comentarios: [],
    tareas: [],
    resumen: { total: 0, completadas: 0, avance: 0 },
    atrasadas: 0,
    permisos: { puedeComentar: false, puedeAsignar: true, puedeEditarParte: true, puedeEntregar: true, puedeRevisar: false, puedeDevolver: false }
  };
}

// ── Cola ────────────────────────────────────────────────────────────────────
let contadorTemp = 0;
const nuevoIdTemporal = () => -((Date.now() % 1_000_000_000) * 10 + (contadorTemp++ % 10)) - 1;

async function colaDe(userId: number) {
  return (await db.cola.where("userId").equals(userId).toArray()).sort((a, b) => a.creadoEn.localeCompare(b.creadoEn));
}

export async function pendientesParte(userId: number | null) {
  return userId ? (await colaDe(userId)).length : 0;
}

export async function descartarOp(id: string) {
  await db.cola.delete(id);
}

type NuevaOp =
  | { tipo: "crear"; payload: TareaPayload }
  | { tipo: "actualizar"; tareaId: number; payload: TareaUpdatePayload }
  | { tipo: "reportar"; tareaId: number; payload: ReporteDiaPayload }
  | { tipo: "parte"; payload: GuardarPartePayload }
  | { tipo: "eliminar"; tareaId: number };

async function guardarEnCola(userId: number, op: NuevaOp) {
  const ahora = new Date().toISOString();
  const cola = await colaDe(userId);

  if (op.tipo === "crear") {
    await db.cola.put({ id: nuevoClienteId(), userId, tipo: "crear", creadoEn: ahora, tareaId: nuevoIdTemporal(), payload: op.payload, intentos: 0 });
    return;
  }
  if (op.tipo === "eliminar") {
    const propias = cola.filter((o) => o.tareaId === op.tareaId);
    await db.cola.bulkDelete(propias.map((o) => o.id));
    // Una tarea que nunca llegó al servidor simplemente desaparece
    if (op.tareaId < 0) return;
    await db.cola.put({ id: nuevoClienteId(), userId, tipo: "eliminar", creadoEn: ahora, tareaId: op.tareaId, payload: null, intentos: 0 });
    return;
  }
  // Varios cambios seguidos sobre lo mismo se juntan en uno solo
  const previo = cola.find((o) => {
    if (o.tipo !== op.tipo) return false;
    if (op.tipo === "parte") return (o.payload as GuardarPartePayload).fecha === op.payload.fecha;
    if (op.tipo === "reportar") return o.tareaId === op.tareaId && (o.payload as ReporteDiaPayload).fecha === op.payload.fecha;
    return o.tareaId === op.tareaId;
  });
  if (previo) {
    await db.cola.update(previo.id, { payload: { ...(previo.payload as object), ...op.payload }, error: undefined });
    return;
  }
  // Un cambio sobre una tarea nueva todavía sin enviar se suma a su creación
  if (op.tipo === "actualizar") {
    const crear = cola.find((o) => o.tipo === "crear" && o.tareaId === op.tareaId);
    if (crear) {
      await db.cola.update(crear.id, { payload: { ...(crear.payload as object), ...op.payload } });
      return;
    }
  }
  await db.cola.put({
    id: nuevoClienteId(),
    userId,
    tipo: op.tipo,
    creadoEn: ahora,
    ...("tareaId" in op ? { tareaId: op.tareaId } : {}),
    payload: op.payload,
    intentos: 0
  });
}

async function enviar(op: { id: string; tipo: TipoOp; tareaId?: number; payload: unknown }): Promise<{ tareaId?: number }> {
  switch (op.tipo) {
    case "crear": {
      const r = await api.crearTarea({ ...(op.payload as TareaPayload), clienteId: op.id });
      return { tareaId: r.data.id };
    }
    case "actualizar":
      await api.actualizarTarea(op.tareaId!, op.payload as TareaUpdatePayload);
      return {};
    case "reportar":
      await api.reportarDia(op.tareaId!, op.payload as ReporteDiaPayload);
      return {};
    case "parte":
      await api.guardarParte(op.payload as GuardarPartePayload);
      return {};
    case "eliminar":
      await api.eliminarTarea(op.tareaId!);
      return {};
  }
}

const refrescar = () => queryClient.invalidateQueries({ queryKey: ["tareas"] });

// Intenta mandarlo ya. Sin señal (o si ya hay cosas esperando, para no desordenar) se guarda en el teléfono.
export async function hacerOGuardar(op: NuevaOp): Promise<"enviado" | "guardado"> {
  const userId = usuarioActual();
  if (!userId) throw new Error("Sesión no iniciada");
  const tareaTemporal = "tareaId" in op && op.tareaId < 0;
  const hayCola = (await pendientesParte(userId)) > 0;

  if (estadoConexion() === "en_linea" && !hayCola && !tareaTemporal) {
    const id = nuevoClienteId();
    try {
      await enviar({ id, tipo: op.tipo, ...("tareaId" in op ? { tareaId: op.tareaId } : {}), payload: "payload" in op ? op.payload : null });
      marcarEnLinea();
      void refrescar();
      return "enviado";
    } catch (error) {
      if (!esFaltaDeSenal(error)) throw error;
      marcarSinInternet();
    }
  }
  await guardarEnCola(userId, op);
  void sincronizarParte();
  return "guardado";
}

let enCurso: Promise<{ enviados: number; sinSenal: boolean }> | null = null;

export function sincronizarParte() {
  if (enCurso) return enCurso;
  enCurso = (async () => {
    const resultado = { enviados: 0, sinSenal: false };
    const userId = usuarioActual();
    if (!userId) return resultado;
    if (estadoConexion() === "sin_internet") return { ...resultado, sinSenal: true };

    for (const op of await colaDe(userId)) {
      if (op.error) continue;
      // Algo que depende de una tarea nueva que no pudo crearse: espera
      if (op.tareaId !== undefined && op.tareaId < 0 && op.tipo !== "crear") continue;
      try {
        const r = await enviar(op);
        await db.cola.delete(op.id);
        resultado.enviados += 1;
        marcarEnLinea();
        if (op.tipo === "crear" && r.tareaId && op.tareaId !== undefined) {
          // Lo que se anotó sobre la tarea nueva pasa a apuntar a la tarea real
          const hijos = (await colaDe(userId)).filter((o) => o.tareaId === op.tareaId);
          await Promise.all(hijos.map((h) => db.cola.update(h.id, { tareaId: r.tareaId })));
        }
      } catch (error) {
        if (esFaltaDeSenal(error) || (error instanceof ApiError && error.statusCode === 401)) {
          await db.cola.update(op.id, { intentos: op.intentos + 1 });
          if (!(error instanceof ApiError && error.statusCode === 401)) marcarSinInternet();
          resultado.sinSenal = true;
          break;
        }
        // La tarea ya no existe: no hay nada que borrar o corregir
        if (error instanceof ApiError && error.statusCode === 404 && op.tipo === "eliminar") {
          await db.cola.delete(op.id);
          continue;
        }
        await db.cola.update(op.id, { intentos: op.intentos + 1, error: error instanceof Error ? error.message : "No se pudo enviar" });
      }
    }
    if (resultado.enviados > 0) await refrescar();
    return resultado;
  })().finally(() => {
    enCurso = null;
  });
  return enCurso;
}

export async function enviarParteAhora() {
  if (estadoConexion() === "sin_internet" && (await comprobarConexion()) === "sin_internet") return { enviados: 0, sinSenal: true };
  return sincronizarParte();
}

export function iniciarSincronizacionParte() {
  const intentar = () => void sincronizarParte();
  const dejarDeOirConexion = alVolverLaConexion(intentar);
  const intervalo = window.setInterval(async () => {
    const userId = usuarioActual();
    if (!userId) return;
    const pendientes = (await colaDe(userId)).filter((o) => !o.error).length;
    if (pendientes === 0) return;
    if (estadoConexion() === "sin_internet") void comprobarConexion();
    else intentar();
  }, 8_000);
  intentar();
  return () => {
    dejarDeOirConexion();
    window.clearInterval(intervalo);
  };
}

export function useColaParte(userId: number | null) {
  const [items, setItems] = useState<OpParte[]>([]);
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

// ── Lo que se ve mientras hay cambios por enviar ─────────────────────────────
export function aplicarCola(parte: ParteDiario, cola: OpParte[]): ParteDiario {
  if (cola.length === 0) return parte;
  let tareas: Tarea[] = parte.tareas.map((t) => ({ ...t }));
  let datos = { ...parte.parte };
  const miId = parte.usuario.id;

  for (const op of cola) {
    if (op.tipo === "crear") {
      const p = op.payload as TareaPayload;
      if (p.fecha !== parte.fecha) continue;
      const avance = p.avance ?? (p.estado === "COMPLETADA" ? 100 : 0);
      tareas.push({
        id: op.tareaId!,
        titulo: p.titulo,
        descripcion: p.descripcion ?? null,
        fecha: p.fecha,
        fechaLimite: p.fechaLimite ?? null,
        horaInicio: null,
        horaFin: null,
        nota: null,
        avance,
        avanceActual: avance,
        reportes: [],
        estado: p.estado ?? (avance >= 100 ? "COMPLETADA" : "PENDIENTE"),
        prioridad: p.prioridad ?? "MEDIA",
        asignadoAId: miId,
        asignadoANombre: parte.usuario.nombre,
        creadoPorId: miId,
        creadoPorNombre: parte.usuario.nombre,
        areaId: parte.usuario.areaId,
        areaNombre: parte.usuario.areaNombre,
        atrasada: false,
        puedeActualizar: true,
        puedeEditarTodo: true,
        puedeEliminar: true
      });
    } else if (op.tipo === "actualizar") {
      const p = op.payload as TareaUpdatePayload;
      tareas = tareas.map((t) => (t.id === op.tareaId ? { ...t, ...definidos(p) } : t));
    } else if (op.tipo === "reportar") {
      const p = op.payload as ReporteDiaPayload;
      if (p.fecha !== parte.fecha) continue;
      tareas = tareas.map((t) => {
        if (t.id !== op.tareaId) return t;
        const avance = p.avance ?? t.avance;
        const estado = p.estado ?? (p.avance !== undefined ? (avance >= 100 ? "COMPLETADA" : t.estado === "COMPLETADA" ? "EN_PROCESO" : avance > 0 && t.estado === "PENDIENTE" ? "EN_PROCESO" : t.estado) : t.estado);
        return {
          ...t,
          avance,
          avanceActual: avance,
          estado,
          horaInicio: p.horaInicio !== undefined ? p.horaInicio : t.horaInicio,
          horaFin: p.horaFin !== undefined ? p.horaFin : t.horaFin,
          nota: p.nota !== undefined ? p.nota : t.nota
        };
      });
    } else if (op.tipo === "eliminar") {
      tareas = tareas.filter((t) => t.id !== op.tareaId);
    } else if (op.tipo === "parte") {
      const p = op.payload as GuardarPartePayload;
      if (p.fecha !== parte.fecha) continue;
      datos = {
        ...datos,
        ...(p.sugerencias !== undefined && { sugerencias: p.sugerencias }),
        ...(p.observaciones !== undefined && { observaciones: p.observaciones }),
        ...(p.nota !== undefined && { nota: p.nota })
      };
    }
  }

  const completadas = tareas.filter((t) => t.estado === "COMPLETADA").length;
  const avance = tareas.length ? Math.round(tareas.reduce((s, t) => s + t.avance, 0) / tareas.length) : 0;
  return { ...parte, tareas, parte: datos, resumen: { total: tareas.length, completadas, avance } };
}

function definidos<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
}
