import type { EstadoParte, EstadoTarea, PrioridadTarea } from "@/features/tareas/model/tareas.schema";

export const ESTADO_META: Record<EstadoTarea, { label: string; color: string }> = {
  COMPLETADA: { label: "Completada", color: "var(--color-success)" },
  EN_PROCESO: { label: "En proceso", color: "var(--color-primary)" },
  PENDIENTE: { label: "Pendiente", color: "var(--color-warning)" },
  CANCELADA: { label: "Cancelada", color: "var(--color-secondary)" }
};

export const PRIORIDAD_META: Record<PrioridadTarea, { label: string; color: string }> = {
  ALTA: { label: "Alta", color: "var(--color-error)" },
  MEDIA: { label: "Media", color: "var(--color-warning)" },
  BAJA: { label: "Baja", color: "var(--color-success)" }
};

export const PARTE_META: Record<EstadoParte, { label: string; color: string }> = {
  BORRADOR: { label: "Borrador", color: "var(--color-secondary)" },
  ENTREGADO: { label: "Por revisar", color: "var(--color-warning)" },
  REVISADO: { label: "Revisado", color: "var(--color-success)" }
};

// Color según el % de avance (semáforo suave)
export function colorAvance(valor: number) {
  if (valor >= 80) return "var(--color-success)";
  if (valor >= 40) return "var(--color-primary)";
  return "var(--color-warning)";
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

// Las fechas del módulo son "AAAA-MM-DD" (día calendario, sin zona horaria).
const parse = (f: string) => new Date(`${f}T00:00:00.000Z`);
const aStr = (d: Date) => d.toISOString().slice(0, 10);

export function sumarDias(fecha: string, dias: number) {
  const d = parse(fecha);
  d.setUTCDate(d.getUTCDate() + dias);
  return aStr(d);
}

export function fechaLarga(fecha: string) {
  const d = parse(fecha);
  return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
}

export function fechaCorta(fecha: string) {
  const [y, m, d] = fecha.split("-");
  return `${d}/${m}/${y}`;
}

export function diaMes(fecha: string) {
  const d = parse(fecha);
  return `${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
}

export function inicioSemana(fecha: string) {
  const d = parse(fecha);
  const dia = (d.getUTCDay() + 6) % 7; // lunes = 0
  d.setUTCDate(d.getUTCDate() - dia);
  return aStr(d);
}

export function inicioMes(fecha: string) {
  return `${fecha.slice(0, 7)}-01`;
}

export function finMes(fecha: string) {
  const d = parse(inicioMes(fecha));
  d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(0);
  return aStr(d);
}

export function esFinDeSemana(fecha: string) {
  const dia = parse(fecha).getUTCDay();
  return dia === 0 || dia === 6;
}

export function horaCorta(hora: string | null) {
  return hora ?? "";
}
