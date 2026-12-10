import { useMemo } from "react";
import { AlertTriangle } from "lucide-react";
import { useComprasQuery } from "@/features/compras/hooks/useCompras";
import {
  avanceDeCompra,
  diasDesde,
  fechaDeCompra,
  formatBs,
  formatCantidad,
  formatFecha,
  llegadaDeEstado,
  pendienteDeItem
} from "@/features/compras/lib/compraResumen";
import type { Compra } from "@/features/compras/model/compras.schema";
import { BarraAvance, DocumentoBadge, LlegadaBadge } from "@/features/compras/ui/CompraBadges";

export type ModoLista = "lista" | "proveedor";

// ── Aviso permanente: pedidos que llegaron incompletos ───────────────────────
export function AlertaPedidosIncompletos({
  onSeleccionar,
  seleccionadoId
}: {
  onSeleccionar: (id: string) => void;
  seleccionadoId?: string;
}) {
  const query = useComprasQuery({ page: 1, limit: 100, estado: "PARCIAL" }, true, { refetchInterval: 60_000 });
  const incompletos = query.data?.data ?? [];
  if (incompletos.length === 0) return null;

  return (
    <section
      role="alert"
      className="rounded-xl border border-[var(--color-warning)]/50 bg-[var(--color-warning)]/10 p-4"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle size={20} className="mt-0.5 shrink-0 text-[var(--color-warning)]" />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-[var(--color-warning)]">
            {incompletos.length === 1
              ? "1 pedido llegó incompleto"
              : `${incompletos.length} pedidos llegaron incompletos`}
          </h2>
          <p className="text-xs text-[var(--color-on-surface-variant)]">Falta mercadería por llegar. Toca uno para ver qué falta.</p>
          <ul className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
            {incompletos.map((compra) => {
              const faltan = compra.items.filter((item) => pendienteDeItem(item) > 0);
              const dias = diasDesde(fechaDeCompra(compra));
              return (
                <li key={compra.id}>
                  <button
                    type="button"
                    onClick={() => onSeleccionar(compra.id)}
                    className={`w-full rounded-lg border bg-[var(--color-surface-container-low)] p-3 text-left transition hover:border-[var(--color-warning)] ${
                      seleccionadoId === compra.id ? "border-[var(--color-warning)]" : "border-[var(--color-border-soft)]"
                    }`}
                  >
                    <p className="truncate text-sm font-semibold">{compra.proveedor?.nombre ?? "Proveedor"}</p>
                    <p className="text-[11px] text-[var(--color-on-surface-variant)]">
                      Pedido del {formatFecha(fechaDeCompra(compra))}
                      {dias !== null && dias > 0 ? ` · hace ${dias} ${dias === 1 ? "día" : "días"}` : ""}
                    </p>
                    <p className="mt-1 text-xs text-[var(--color-on-surface)]">
                      Falta:{" "}
                      {faltan
                        .slice(0, 3)
                        .map((item) => `${formatCantidad(pendienteDeItem(item))} ${item.producto?.nombre ?? "producto"}`)
                        .join(", ")}
                      {faltan.length > 3 ? ` y ${faltan.length - 3} más` : ""}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

// ── Tarjeta de un pedido (celular y vista por proveedor) ─────────────────────
export function TarjetaPedido({
  compra,
  activa,
  onSeleccionar
}: {
  compra: Compra;
  activa: boolean;
  onSeleccionar: (id: string) => void;
}) {
  const avance = avanceDeCompra(compra);
  const llegada = llegadaDeEstado(compra.estado);
  return (
    <button
      type="button"
      onClick={() => onSeleccionar(compra.id)}
      aria-pressed={activa}
      className={`w-full space-y-2 rounded-lg border p-3 text-left transition ${
        activa
          ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10"
          : "border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] hover:border-[var(--color-primary)]/60"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{compra.proveedor?.nombre ?? "-"}</p>
          <p className="text-[11px] text-[var(--color-on-surface-variant)]">
            {formatFecha(fechaDeCompra(compra))} · {compra.items.length} {compra.items.length === 1 ? "ítem" : "ítems"} ·{" "}
            {formatBs(avance.pedidoBs)}
          </p>
        </div>
        <LlegadaBadge estado={compra.estado} />
      </div>
      {compra.estado !== "ANULADA" ? <BarraAvance porcentaje={avance.porcentaje} tono={llegada.tono} /> : null}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--color-on-surface-variant)]">
        <span>
          {compra.estado === "COMPLETADO" || compra.estado === "ANULADA" ? (
            `${Math.round(avance.porcentaje)} % recibido`
          ) : (
            <>
              Falta recibir <strong className="text-[var(--color-warning)]">{formatBs(avance.pendienteBs)}</strong>
            </>
          )}
        </span>
        <DocumentoBadge compra={compra} />
      </div>
    </button>
  );
}

// ── Pedidos agrupados por proveedor ──────────────────────────────────────────
export function PedidosPorProveedor({
  compras,
  seleccionadoId,
  onSeleccionar
}: {
  compras: Compra[];
  seleccionadoId: string;
  onSeleccionar: (id: string) => void;
}) {
  const grupos = useMemo(() => {
    const mapa = new Map<string, { nombre: string; lugar: string; compras: Compra[] }>();
    for (const compra of compras) {
      const clave = String(compra.proveedorId ?? compra.proveedor?.nombre ?? "-");
      const grupo = mapa.get(clave) ?? {
        nombre: compra.proveedor?.nombre ?? "Sin proveedor",
        lugar: compra.proveedor?.lugar ?? "",
        compras: []
      };
      grupo.compras.push(compra);
      mapa.set(clave, grupo);
    }
    return [...mapa.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }));
  }, [compras]);

  return (
    <div className="space-y-4">
      {grupos.map((grupo) => {
        const incompletos = grupo.compras.filter((compra) => compra.estado === "PARCIAL").length;
        const porRecibir = grupo.compras.filter((compra) => compra.estado === "PENDIENTE").length;
        return (
          <section key={grupo.nombre + grupo.lugar} className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border-soft)] pb-1">
              <h3 className="min-w-0 text-sm font-bold">
                {grupo.nombre}
                {grupo.lugar ? <span className="font-normal text-[var(--color-on-surface-variant)]"> — {grupo.lugar}</span> : null}
              </h3>
              <p className="flex flex-wrap gap-2 text-[11px] text-[var(--color-on-surface-variant)]">
                <span>{grupo.compras.length} {grupo.compras.length === 1 ? "pedido" : "pedidos"}</span>
                {porRecibir > 0 ? <span>· {porRecibir} por recibir</span> : null}
                {incompletos > 0 ? (
                  <span className="font-semibold text-[var(--color-warning)]">· {incompletos} incompleto{incompletos === 1 ? "" : "s"}</span>
                ) : null}
              </p>
            </div>
            <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              {grupo.compras.map((compra) => (
                <li key={compra.id}>
                  <TarjetaPedido compra={compra} activa={compra.id === seleccionadoId} onSeleccionar={onSeleccionar} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

// ── Selector "Lista | Por proveedor" ─────────────────────────────────────────
export function SelectorModoLista({ modo, onChange }: { modo: ModoLista; onChange: (modo: ModoLista) => void }) {
  return (
    <div className="inline-flex rounded-lg border border-[var(--color-border-soft)] p-0.5" role="group" aria-label="Cómo ver los pedidos">
      {([
        { clave: "lista" as const, etiqueta: "Lista" },
        { clave: "proveedor" as const, etiqueta: "Por proveedor" }
      ]).map((opcion) => (
        <button
          key={opcion.clave}
          type="button"
          onClick={() => onChange(opcion.clave)}
          aria-pressed={modo === opcion.clave}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
            modo === opcion.clave
              ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
              : "text-[var(--color-on-surface-variant)] hover:text-[var(--color-on-surface)]"
          }`}
        >
          {opcion.etiqueta}
        </button>
      ))}
    </div>
  );
}
