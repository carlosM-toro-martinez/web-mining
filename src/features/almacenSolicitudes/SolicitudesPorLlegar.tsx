import { Link } from "react-router-dom";
import { useSolicitudesAlmacenQuery } from "@/features/almacenSolicitudes/almacenSolicitudes";
import { usePermisos } from "@/features/auth/hooks/usePermisos";

// En Pedidos de compra: lo pedido por solicitud de pago que todavía no llegó (el producto se identifica al recibir)
export function SolicitudesPorLlegar() {
  const { can } = usePermisos();
  const lista = useSolicitudesAlmacenQuery("MARTE", false).data?.data ?? [];
  if (lista.length === 0) return null;

  return (
    <article className="rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Pedidos desde solicitudes de pago ({lista.length})</h2>
        {can("inventario.recepcion", "ver") ? (
          <Link to="/inventario/recepcion?vista=solicitudes" className="text-sm font-semibold text-[var(--color-primary)]">
            Ir a recibirlos
          </Link>
        ) : null}
      </div>
      <ul className="grid gap-2 md:grid-cols-2">
        {lista.map((s) => (
          <li key={s.id} className="rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] p-3 text-xs">
            <p className="text-sm font-semibold">{s.proveedor}</p>
            <p className="text-[var(--color-on-surface-variant)]">
              Solicitud Nº {s.numero} · {s.mes}/{s.anio} · Bs {s.total.toFixed(2)} · {s.estado === "PAGADA" ? "Pagada" : "Sin pagar"}
              {s.llegada === "PARCIAL" ? " · llegó una parte" : ""}
            </p>
            {s.conPedidos ? (
              <>
                {s.lineasPedido.filter((l) => l.pendiente > 0).map((l) => (
                  <p key={l.id}>
                    {l.pendiente} {l.unidad} × {l.descripcion}{" "}
                    <span className="text-[var(--color-on-surface-variant)]">(pedido local N° {String(l.pedido.numero).padStart(4, "0")} · {l.pedido.area})</span>
                  </p>
                ))}
                {s.porRecoger > 0 ? <p className="font-semibold text-[var(--color-warning)]">Hay {s.porRecoger} llegada(s) por entregar al área.</p> : null}
              </>
            ) : (
              s.items.filter((i) => !i.completa).map((i) => (
                <p key={i.id}>
                  {i.cantidad} × {i.descripcion} <span className="text-[var(--color-warning)]">(producto por identificar)</span>
                </p>
              ))
            )}
          </li>
        ))}
      </ul>
    </article>
  );
}
