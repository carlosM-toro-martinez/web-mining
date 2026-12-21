import type { EstadoActividad, TipoActividad } from "@/features/actividadesExtra/model/actividadesExtra.schema";

export const TIPO_META: Record<TipoActividad, { label: string; color: string }> = {
  FUERA_DE_HORARIO: { label: "Fuera de horario", color: "var(--color-primary)" },
  FIN_DE_SEMANA_O_FERIADO: { label: "Fin de semana o feriado", color: "var(--color-tertiary)" },
  GUARDIA: { label: "Guardia", color: "var(--color-secondary)" },
  EMERGENCIA: { label: "Emergencia", color: "var(--color-error)" },
  OTRO: { label: "Otro", color: "var(--color-on-surface-variant)" }
};

export const TIPOS = Object.keys(TIPO_META) as TipoActividad[];

export const ESTADO_ACTIVIDAD_META: Record<EstadoActividad, { label: string; color: string }> = {
  PROGRAMADA: { label: "Programada", color: "var(--color-primary)" },
  REALIZADA: { label: "Realizada", color: "var(--color-success)" },
  CANCELADA: { label: "Cancelada", color: "var(--color-on-surface-variant)" }
};

// Minutos entre dos horas "HH:MM"; si la final es menor, termina al día siguiente
export function minutosActividad(inicio: string, fin: string) {
  const [h1 = 0, m1 = 0] = inicio.split(":").map(Number);
  const [h2 = 0, m2 = 0] = fin.split(":").map(Number);
  const dif = h2 * 60 + m2 - (h1 * 60 + m1);
  return dif > 0 ? dif : dif + 24 * 60;
}

export function textoDuracion(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`;
}

export const rangoHoras = (inicio: string, fin: string) => `${inicio} – ${fin}${fin < inicio ? " (+1 día)" : ""}`;

export const nombreCorto = (nombre: string) => nombre.split(/\s+/).slice(0, 2).join(" ");
