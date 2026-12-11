// Piezas visuales de pedidos locales: estados con ícono y color, el camino del
// pedido y formatos de fecha. Pensado para gente que no usa sistemas: cada
// estado dice en palabras simples qué pasa y qué sigue.
import type { LucideIcon } from "lucide-react";
import {
  Ban,
  CircleCheckBig,
  CircleX,
  Hourglass,
  PackageCheck,
  Send,
  ShoppingCart,
  Smartphone,
  Truck,
  HandHeart
} from "lucide-react";
import type { EmpresaPedido, Etapa, EstadoLinea, EstadoPedido, LineaPedido, Pedido } from "@/features/pedidosLocales/api";

export interface Aspecto {
  etiqueta: string;
  ayuda: string;
  icono: LucideIcon;
  // color del texto/ícono y del fondo suave
  color: string;
  fondo: string;
}

const verde = { color: "text-[var(--color-success)]", fondo: "bg-[color-mix(in_srgb,var(--color-success)_14%,transparent)]" };
const amarillo = { color: "text-[var(--color-warning)]", fondo: "bg-[color-mix(in_srgb,var(--color-warning)_16%,transparent)]" };
const rojo = { color: "text-[var(--color-error)]", fondo: "bg-[color-mix(in_srgb,var(--color-error)_14%,transparent)]" };
const azul = { color: "text-[var(--color-primary)]", fondo: "bg-[color-mix(in_srgb,var(--color-primary)_14%,transparent)]" };
const gris = { color: "text-[var(--color-on-surface-variant)]", fondo: "bg-[var(--color-surface-container-high)]" };

export const ASPECTO_PEDIDO: Record<EstadoPedido | "POR_ENVIAR", Aspecto> = {
  POR_ENVIAR: { etiqueta: "Por enviar", ayuda: "Está guardado en tu teléfono. Se enviará solo cuando tengas internet.", icono: Smartphone, ...gris },
  ESPERANDO: { etiqueta: "Esperando aprobación", ayuda: "Ya llegó. El superintendente todavía no lo revisó.", icono: Hourglass, ...amarillo },
  EN_REVISION: { etiqueta: "Revisándose", ayuda: "Ya revisaron una parte; falta el resto.", icono: Hourglass, ...amarillo },
  REVISADO: { etiqueta: "Aprobado", ayuda: "Lo aprobado se va a comprar.", icono: CircleCheckBig, ...verde },
  RECHAZADO: { etiqueta: "Rechazado", ayuda: "No se aprobó nada. Mira el motivo en cada línea.", icono: CircleX, ...rojo },
  CANCELADO: { etiqueta: "Cancelado", ayuda: "Lo cancelaste tú.", icono: Ban, ...gris }
};

export const ASPECTO_LINEA: Record<EstadoLinea, Aspecto> = {
  PENDIENTE: { etiqueta: "Esperando aprobación", ayuda: "", icono: Hourglass, ...amarillo },
  APROBADA: { etiqueta: "Aprobado", ayuda: "", icono: CircleCheckBig, ...verde },
  RECHAZADA: { etiqueta: "Rechazado", ayuda: "", icono: CircleX, ...rojo },
  CERRADA: { etiqueta: "No se comprará", ayuda: "", icono: Ban, ...gris }
};

// Lo aprobado sigue avanzando: compra → camino → almacén → recogido
export const ASPECTO_ETAPA: Record<Etapa, Aspecto> = {
  APROBADA: { etiqueta: "Aprobado", ayuda: "Aprobado. Falta que lo compren.", icono: CircleCheckBig, ...verde },
  EN_COMPRA: { etiqueta: "En compra", ayuda: "Ya está en una solicitud de pago. Falta que la paguen.", icono: ShoppingCart, ...azul },
  EN_CAMINO: { etiqueta: "En camino", ayuda: "Ya se pagó. Falta que llegue a almacén.", icono: Truck, ...azul },
  EN_ALMACEN: { etiqueta: "Listo para recoger", ayuda: "Llegó a almacén. Pasa a recogerlo.", icono: PackageCheck, ...amarillo },
  RECOGIDO: { etiqueta: "Completado", ayuda: "Ya está todo (recogido o pagado si era un servicio). Este pedido terminó.", icono: HandHeart, ...verde }
};

export function aspectoLinea(l: LineaPedido): Aspecto {
  if (l.estado === "APROBADA" && l.seguimiento?.etapa) return ASPECTO_ETAPA[l.seguimiento.etapa];
  return ASPECTO_LINEA[l.estado];
}

export function aspectoPedido(p: Pick<Pedido, "estado" | "lineas" | "etapa" | "paraRecoger">): Aspecto {
  if (p.estado === "REVISADO" || p.estado === "EN_REVISION") {
    // Lo más importante para el jefe: si hay algo esperándolo en almacén
    if (p.paraRecoger > 0) {
      const ayuda = p.paraRecoger === 1 ? "Una cosa ya llegó a almacén. Pasa a recogerla." : `${p.paraRecoger} cosas ya llegaron a almacén. Pasa a recogerlas.`;
      return { ...ASPECTO_ETAPA.EN_ALMACEN, ayuda };
    }
    if (p.estado === "REVISADO" && p.etapa && p.etapa !== "APROBADA") return ASPECTO_ETAPA[p.etapa];
  }
  if (p.estado === "REVISADO" && p.lineas.some((l) => l.estado === "RECHAZADA" || l.estado === "CERRADA")) {
    return { ...ASPECTO_PEDIDO.REVISADO, etiqueta: "Aprobado en parte", ayuda: "Una parte se aprobó y otra no. Mira cada línea." };
  }
  return ASPECTO_PEDIDO[p.estado];
}

export function Chip({ aspecto, grande = false }: { aspecto: Aspecto; grande?: boolean }) {
  const Icono = aspecto.icono;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${aspecto.color} ${aspecto.fondo} ${
        grande ? "px-3 py-1.5 text-sm" : "px-2.5 py-1 text-xs"
      }`}
    >
      <Icono size={grande ? 16 : 14} />
      {aspecto.etiqueta}
    </span>
  );
}

// El camino que recorre un pedido. Avanza según la línea aprobada más atrasada
// (lo que todavía falta); los pasos siguientes se ven en gris.
const PASOS: { clave: string; etiqueta: string; icono: LucideIcon }[] = [
  { clave: "enviado", etiqueta: "Enviado", icono: Send },
  { clave: "aprobado", etiqueta: "Aprobado", icono: CircleCheckBig },
  { clave: "compra", etiqueta: "En compra", icono: ShoppingCart },
  { clave: "camino", etiqueta: "En camino", icono: Truck },
  { clave: "almacen", etiqueta: "En almacén", icono: PackageCheck },
  { clave: "recogido", etiqueta: "Recogido", icono: HandHeart }
];

const ORDEN_ETAPA: Record<Etapa, number> = { APROBADA: 1, EN_COMPRA: 2, EN_CAMINO: 3, EN_ALMACEN: 4, RECOGIDO: 5 };

export function CaminoPedido({ estado, etapa = null }: { estado: EstadoPedido | "POR_ENVIAR"; etapa?: Etapa | null }) {
  if (estado === "CANCELADO" || estado === "RECHAZADO") return null;
  const alcanzado = estado === "POR_ENVIAR" ? -1 : estado === "REVISADO" ? (etapa ? ORDEN_ETAPA[etapa] : 1) : 0;
  return (
    <ol className="flex items-start justify-between gap-1">
      {PASOS.map((paso, i) => {
        const Icono = paso.icono;
        const hecho = i <= alcanzado;
        const siguiente = i === alcanzado + 1;
        return (
          <li key={paso.clave} className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-full border-2 ${
                hecho
                  ? "border-[var(--color-success)] bg-[var(--color-success)] text-[var(--color-surface)]"
                  : siguiente
                    ? "border-[var(--color-warning)] text-[var(--color-warning)]"
                    : "border-[var(--color-outline-variant)] text-[var(--color-outline-variant)]"
              }`}
            >
              <Icono size={16} />
            </span>
            <span
              className={`text-[10px] font-semibold leading-tight sm:text-xs ${
                hecho ? "text-[var(--color-on-surface)]" : siguiente ? "text-[var(--color-warning)]" : "text-[var(--color-outline-variant)]"
              }`}
            >
              {paso.etiqueta}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

// ── Formatos (hora de Bolivia) ──────────────────────────────────────────────
const ZONA = "America/La_Paz";

export function fechaHora(iso: string) {
  return new Intl.DateTimeFormat("es-BO", { timeZone: ZONA, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
}

export function fechaLarga(iso: string) {
  return new Intl.DateTimeFormat("es-BO", { timeZone: ZONA, day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));
}

// "hace 5 min", "hoy 14:32", "ayer 09:10", o la fecha
export function cuando(iso: string) {
  const d = new Date(iso);
  const minutos = Math.round((Date.now() - d.getTime()) / 60_000);
  if (minutos >= 0 && minutos < 1) return "recién";
  if (minutos >= 0 && minutos < 60) return `hace ${minutos} min`;
  const dia = (x: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(x);
  const hora = new Intl.DateTimeFormat("es-BO", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  if (dia(d) === dia(new Date())) return `hoy ${hora}`;
  if (dia(d) === dia(new Date(Date.now() - 86_400_000))) return `ayer ${hora}`;
  return fechaHora(iso);
}

// Días guardados sin hora (como la fecha de llegada a almacén): "hoy", "ayer" o "8 dic"
export function dia(iso: string) {
  const d = iso.slice(0, 10);
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date());
  const ayer = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date(Date.now() - 86_400_000));
  if (d === hoy) return "hoy";
  if (d === ayer) return "ayer";
  return new Intl.DateTimeFormat("es-BO", { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(`${d}T12:00:00Z`));
}

export const numeroPedido = (n: number) => `N° ${String(n).padStart(4, "0")}`;

export function cantidadTexto(n: number) {
  return Number.isInteger(n) ? String(n) : n.toLocaleString("es-BO", { maximumFractionDigits: 2 });
}

export const UNIDADES = ["Pza", "Par", "Kg", "m", "Lt", "Bolsa", "Caja", "Rollo", "Galón", "Juego", "Global"];

// Etiqueta «EMUSA» (los de Marte no llevan etiqueta para no llenar la pantalla)
export function InsigniaEmpresa({ empresa }: { empresa: EmpresaPedido }) {
  if (empresa !== "EMUSA") return null;
  return <span className="rounded-md bg-[var(--color-tertiary)] px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-[var(--color-on-tertiary)]">EMUSA</span>;
}

// Filtro Marte / EMUSA que se repite en cada paso (lista, cotizaciones…)
export function FiltroEmpresa({ valor, onChange, conTodas = false }: { valor: EmpresaPedido | undefined; onChange: (v: EmpresaPedido | undefined) => void; conTodas?: boolean }) {
  const opciones: { v: EmpresaPedido | undefined; texto: string }[] = [...(conTodas ? [{ v: undefined, texto: "Todas las empresas" }] : []), { v: "MARTE", texto: "Marte" }, { v: "EMUSA", texto: "EMUSA" }];
  return (
    <nav aria-label="Filtrar por empresa" className="flex gap-2 overflow-x-auto">
      {opciones.map((o) => (
        <button
          key={o.texto}
          type="button"
          onClick={() => onChange(o.v)}
          className={`shrink-0 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
            valor === o.v
              ? "border-[var(--color-tertiary)] bg-[color-mix(in_srgb,var(--color-tertiary)_16%,transparent)] text-[var(--color-tertiary)]"
              : "border-[var(--color-outline-variant)] hover:bg-[var(--color-surface-container-high)]"
          }`}
        >
          {o.texto}
        </button>
      ))}
    </nav>
  );
}
