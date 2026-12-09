import { useMemo, useState } from "react";

// Motivos ya hechos para no escribir lo mismo cada vez. También se puede escribir uno propio:
// los propios que se usan quedan guardados en este navegador y salen primero la próxima vez.
export type TipoMotivo = "RECHAZO" | "MENOS" | "CIERRE";

const BASE: Record<TipoMotivo, string[]> = {
  RECHAZO: [
    "Hay existencias en almacén",
    "No es prioridad por ahora",
    "No hay presupuesto este mes",
    "Falta detalle (marca, medida o para qué es)",
    "Ya se pidió en otro pedido",
    "No corresponde a esta área"
  ],
  MENOS: [
    "Se aprueba menos: hay existencias en almacén",
    "Se aprueba menos: según presupuesto",
    "Se aprueba menos: no se necesita tanto",
    "Cantidad ajustada por superintendencia"
  ],
  CIERRE: ["El proveedor no lo tiene", "Ya no se necesita", "El precio es muy alto", "Se compró por otro medio", "Se consiguió en almacén"]
};

const clave = (tipo: TipoMotivo) => `pedidosLocales:motivos:${tipo}`;
const normalizar = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function propios(tipo: TipoMotivo): string[] {
  try {
    const lista = JSON.parse(window.localStorage.getItem(clave(tipo)) ?? "[]") as unknown;
    return Array.isArray(lista) ? lista.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

// Llamar cuando el motivo ya se guardó: si es uno escrito a mano, se recuerda
export function recordarMotivo(tipo: TipoMotivo, texto: string) {
  const t = texto.trim();
  if (t.length < 3 || BASE[tipo].includes(t)) return;
  try {
    const nuevos = [t, ...propios(tipo).filter((x) => x !== t)].slice(0, 6);
    window.localStorage.setItem(clave(tipo), JSON.stringify(nuevos));
  } catch {
    // sin almacenamiento: no pasa nada
  }
}

interface Props {
  tipo: TipoMotivo;
  value: string;
  onChange: (texto: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  error?: boolean;
  ariaLabel?: string;
}

export function MotivoSugerido({ tipo, value, onChange, placeholder, autoFocus, error, ariaLabel }: Props) {
  const [abierto, setAbierto] = useState(false);
  const todas = useMemo(() => {
    const mios = abierto ? propios(tipo) : [];
    return [...mios, ...BASE[tipo].filter((b) => !mios.includes(b))];
  }, [tipo, abierto]);
  const q = normalizar(value.trim());
  const visibles = todas.filter((m) => !q || normalizar(m).includes(q)).filter((m) => m !== value.trim());

  return (
    <div className="relative">
      <input
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setAbierto(true);
        }}
        onFocus={() => setAbierto(true)}
        onBlur={() => setAbierto(false)}
        maxLength={300}
        autoFocus={autoFocus}
        aria-label={ariaLabel}
        placeholder={placeholder ?? "Elige un motivo o escribe el tuyo"}
        className={`w-full rounded-lg border bg-[var(--color-surface-container)] px-3 py-2 text-sm ${error ? "border-[var(--color-error)]" : "border-[var(--color-outline-variant)]"}`}
      />
      {abierto && visibles.length > 0 ? (
        <ul role="listbox" className="absolute left-0 right-0 z-[70] mt-1 max-h-56 overflow-y-auto rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] py-1 shadow-xl">
          {visibles.map((m) => (
            <li key={m}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(m);
                  setAbierto(false);
                }}
                className="w-full px-3 py-2 text-left text-sm hover:bg-[var(--color-primary)]/12"
              >
                {m}
              </button>
            </li>
          ))}
          <li className="px-3 pb-1 pt-1 text-[11px] text-[var(--color-on-surface-variant)]">…o escribe uno distinto.</li>
        </ul>
      ) : null}
    </div>
  );
}
