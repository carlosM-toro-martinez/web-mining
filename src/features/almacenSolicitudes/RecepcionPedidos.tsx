// Recepción de una solicitud de pago armada con pedidos locales: almacén anota
// cuánto llegó de cada línea de pedido y, cuando el área se lo lleva, marca
// "Ya lo recogió". Por ahora solo registra (no cambia el stock), salvo que
// tenga el permiso para ingresar a stock lo de solicitudes de pago.
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, HandHeart, PackageCheck, Undo2 } from "lucide-react";
import {
  useDeshacerRecepcionMutation,
  useDeshacerRecogidoMutation,
  useLlegadaPedidosMutation,
  useRecogidoMutation,
  type LineaPedidoAlmacen,
  type SolicitudAlmacen
} from "@/features/almacenSolicitudes/almacenSolicitudes";
import { usePermisos } from "@/features/auth/hooks/usePermisos";
import { useProductosQuery } from "@/features/productos/hooks/useProductos";
import { ApiError } from "@/shared/api/core/apiError";
import { AutocompleteSelect } from "@/shared/ui/AutocompleteSelect";
import { useToast } from "@/shared/ui/toast/ToastProvider";

const campo =
  "w-full min-w-0 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-highest)] px-3 py-2 text-sm text-[var(--color-on-surface)] outline-none focus:border-[var(--color-primary)] disabled:opacity-60";
const suave = "text-xs text-[var(--color-on-surface-variant)]";

const bs = (n: number) => `Bs ${n.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-BO", { timeZone: "UTC" });
const cant = (n: number) => (Number.isInteger(n) ? String(n) : n.toLocaleString("es-BO", { maximumFractionDigits: 2 }));
const numeroPedido = (n: number) => `N° ${String(n).padStart(4, "0")}`;
const aNumero = (texto: string) => Number(texto.replace(",", ".")) || 0;
const redondear = (n: number) => Math.round(n * 100) / 100;
const hoyIso = () => new Date().toLocaleDateString("en-CA");
const nuevoId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

function Pedido({ linea }: { linea: LineaPedidoAlmacen }) {
  return (
    <span className={suave}>
      Pedido {numeroPedido(linea.pedido.numero)} · {linea.pedido.area} · {linea.pedido.solicitante}
    </span>
  );
}

export function RecepcionPedidos({ solicitud, canRecibir, canDeshacer }: { solicitud: SolicitudAlmacen; canRecibir: boolean; canDeshacer: boolean }) {
  const { showError, showSuccess } = useToast();
  const { can } = usePermisos();
  const llegada = useLlegadaPedidosMutation();
  const recogido = useRecogidoMutation();
  const deshacerRecogido = useDeshacerRecogidoMutation();
  const deshacer = useDeshacerRecepcionMutation();
  // Sumar al stock solo con su propio permiso (se habilita cuando almacén esté al día)
  const puedeSumarStock = canRecibir && can("inventario.recepcion", "recibir_solicitudes");

  const [cantidades, setCantidades] = useState<Record<string, string>>({});
  const [productos, setProductos] = useState<Record<string, string>>({});
  const [fechaLlegada, setFechaLlegada] = useState(hoyIso);
  const [nota, setNota] = useState("");
  const [sumarStock, setSumarStock] = useState(false);
  const [iva, setIva] = useState<"normal" | "gas" | "sin">("normal");
  const [quienRecogio, setQuienRecogio] = useState<Record<string, string>>({});
  // Mismo identificador hasta que se registre: si se reintenta, el servidor no lo cuenta dos veces
  const [clienteId, setClienteId] = useState(nuevoId);

  const catalogo = useProductosQuery({ page: 1, limit: 5000, search: "" });
  const opciones = useMemo(() => (catalogo.data?.data ?? []).map((p) => ({ id: String(p.id), label: `${p.codigo} · ${p.nombre}` })), [catalogo.data]);

  // Se vuelve a empezar solo al cambiar de solicitud o registrar algo (no en cada recarga)
  const version = `${solicitud.id}|${solicitud.recepciones.length}`;
  useEffect(() => {
    setCantidades({});
    setProductos(Object.fromEntries(solicitud.lineasPedido.filter((l) => l.productoSugerido).map((l) => [l.id, String(l.productoSugerido!.id)])));
    setFechaLlegada(hoyIso());
    setNota("");
    setSumarStock(false);
    setIva(solicitud.tipoDocumento === "RECIBO" || solicitud.tipoDocumento === "SIN_DOCUMENTO" ? "sin" : "normal");
    setClienteId(nuevoId());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  const porId = useMemo(() => new Map(solicitud.lineasPedido.map((l) => [l.id, l])), [solicitud.lineasPedido]);
  const pendientes = solicitud.lineasPedido.filter((l) => l.pendiente > 0);
  // Agrupadas por documento (factura/cotización), como en la solicitud
  const documentos = useMemo(() => {
    const grupos = new Map<string, LineaPedidoAlmacen[]>();
    for (const l of solicitud.lineasPedido) {
      const clave = l.documento ?? "";
      grupos.set(clave, [...(grupos.get(clave) ?? []), l]);
    }
    return [...grupos.entries()];
  }, [solicitud.lineasPedido]);

  // Lo que llegó y el área todavía no se llevó
  const paraEntregar = solicitud.recepciones.flatMap((r) =>
    r.lineas.filter((l) => l.asignacionId && l.id && !l.recogidoAt && l.cantidad > 0).map((l) => ({ ...l, fecha: r.fecha, linea: porId.get(l.asignacionId!) }))
  );

  async function registrar() {
    const lineas = [];
    for (const l of pendientes) {
      const cantidad = redondear(aNumero(cantidades[l.id] ?? ""));
      if (cantidad <= 0) continue;
      if (cantidad > l.pendiente + 0.0001) return showError(`"${l.descripcion}": solo faltan ${cant(l.pendiente)} ${l.unidad}.`);
      if (sumarStock && !productos[l.id]) return showError(`Elige el producto del almacén de "${l.descripcion}".`);
      lineas.push({ asignacionId: l.id, cantidad, productoId: sumarStock ? Number(productos[l.id]) : null });
    }
    if (lineas.length === 0) return showError("Escribe cuánto llegó (o toca «Llegó todo»).");
    try {
      const r = await llegada.mutateAsync({
        solicitudId: solicitud.id,
        payload: { clienteId, fecha: fechaLlegada, nota: nota.trim() || null, sumarStock, tieneIva: iva !== "sin", esGasEspecial: iva === "gas", lineas }
      });
      if (r.data.advertencia) showError(r.data.advertencia);
      else showSuccess(sumarStock ? "Registrado y sumado al stock. Se avisó a quien pidió." : "Llegada registrada. Se avisó a quien pidió que pase a recogerlo.");
    } catch (error) {
      showError(error instanceof ApiError ? error.message : "No se pudo registrar la llegada.");
    }
  }

  function marcarRecogido(lineaId: string) {
    recogido.mutate(
      { lineaId, nota: quienRecogio[lineaId]?.trim() || null },
      {
        onSuccess: () => showSuccess("Listo: entregado. Se avisó a quien pidió."),
        onError: (e) => showError(e instanceof ApiError ? e.message : "No se pudo marcar.")
      }
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="font-semibold">{solicitud.proveedor}</p>
        <p className={suave}>
          Solicitud Nº {solicitud.numero} · {solicitud.mes}/{solicitud.anio} · {fecha(solicitud.fecha)} · {bs(solicitud.total)} ·{" "}
          {solicitud.estado === "PAGADA" ? "Pagada" : "Todavía sin pagar"}
        </p>
        <p className="mt-1 text-xs font-semibold text-[var(--color-primary)]">Armada con pedidos locales: anota cuánto llegó de cada cosa.</p>
      </div>

      {paraEntregar.length > 0 ? (
        <section className="space-y-2 rounded-xl border-2 border-[var(--color-warning)] p-3">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <HandHeart size={18} className="text-[var(--color-warning)]" /> Para entregar al área ({paraEntregar.length})
          </h3>
          <p className={suave}>Cuando el área se lo lleve, marca «Ya lo recogió». Así quien pidió sabe que su pedido terminó.</p>
          {paraEntregar.map((l) => (
            <div key={l.id} className="space-y-2 rounded-lg bg-[var(--color-surface-container-high)] p-2.5">
              <div>
                <p className="text-sm font-semibold">
                  {cant(l.cantidad)} {l.linea?.unidad ?? l.unidad ?? ""} · {l.linea?.descripcion ?? l.descripcion}
                </p>
                {l.linea ? <Pedido linea={l.linea} /> : null}
                <p className={suave}>Llegó el {fecha(l.fecha)}</p>
              </div>
              {canRecibir ? (
                <div className="flex flex-wrap gap-2">
                  <input
                    className={`${campo} flex-1`}
                    value={quienRecogio[l.id!] ?? ""}
                    onChange={(e) => setQuienRecogio((x) => ({ ...x, [l.id!]: e.target.value }))}
                    placeholder="¿Quién lo recogió? (opcional)"
                    maxLength={500}
                  />
                  <button
                    type="button"
                    disabled={recogido.isPending}
                    onClick={() => marcarRecogido(l.id!)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-success)] px-3 py-2 text-sm font-bold text-black disabled:opacity-50"
                  >
                    <CheckCircle2 size={16} /> Ya lo recogió
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </section>
      ) : null}

      {documentos.map(([documento, lineas]) => (
        <div key={documento} className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-on-surface-variant)]">
            {documento ? `Factura / cotización Nº ${documento}` : "Sin número de documento"}
          </h3>
          {lineas.map((l) => {
            const ahora = aNumero(cantidades[l.id] ?? "");
            const excede = ahora > l.pendiente + 0.0001;
            return (
              <div key={l.id} className="space-y-2 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] p-3">
                <div>
                  <p className="text-sm font-semibold">{l.descripcion}</p>
                  <Pedido linea={l} />
                  <p className={suave}>
                    Se compró {cant(l.cantidad)} {l.unidad} ({bs(l.montoBs)})
                    {l.recibido > 0 ? ` · ya llegó ${cant(l.recibido)}` : ""}
                  </p>
                </div>
                {l.pendiente <= 0 ? (
                  <p className="flex items-center gap-1 text-xs font-semibold text-[var(--color-success)]">
                    <PackageCheck size={14} /> Ya llegó todo.
                  </p>
                ) : !canRecibir ? (
                  <p className={suave}>Faltan {cant(l.pendiente)} {l.unidad}.</p>
                ) : (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-end gap-2">
                      <label className={`${suave} w-36`}>
                        ¿Cuánto llegó? ({l.unidad})
                        <input
                          className={`${campo} ${excede ? "border-[var(--color-error)]" : ""}`}
                          inputMode="decimal"
                          value={cantidades[l.id] ?? ""}
                          onChange={(e) => setCantidades((x) => ({ ...x, [l.id]: e.target.value }))}
                          placeholder="0"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setCantidades((x) => ({ ...x, [l.id]: cant(l.pendiente) }))}
                        className="rounded-lg border border-[var(--color-primary)] px-3 py-2 text-xs font-semibold text-[var(--color-primary)]"
                      >
                        Llegó todo ({cant(l.pendiente)})
                      </button>
                      <span className={excede ? "text-xs font-semibold text-[var(--color-error)]" : suave}>Faltan {cant(l.pendiente)}</span>
                    </div>
                    {sumarStock ? (
                      <AutocompleteSelect
                        value={productos[l.id] ?? ""}
                        onChange={(v) => setProductos((x) => ({ ...x, [l.id]: v }))}
                        options={opciones}
                        placeholder="¿Qué producto del almacén es?"
                        className={campo}
                      />
                    ) : null}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}

      {canRecibir && pendientes.length > 0 ? (
        <div className="space-y-2">
          <label className={suave}>
            Fecha en que llegó
            <input type="date" className={campo} value={fechaLlegada} max={hoyIso()} onChange={(e) => setFechaLlegada(e.target.value || hoyIso())} />
          </label>
          {puedeSumarStock ? (
            <label className="flex items-start gap-2 rounded-lg border border-[var(--color-border-soft)] p-2.5 text-xs">
              <input type="checkbox" className="mt-0.5" checked={sumarStock} onChange={(e) => setSumarStock(e.target.checked)} />
              <span>
                <strong>Sumar también al stock</strong>
                <span className="block text-[var(--color-on-surface-variant)]">Si no lo marcas, solo se registra que llegó (el stock no cambia).</span>
              </span>
            </label>
          ) : null}
          {sumarStock ? (
            <label className={suave}>
              Fórmula de IVA
              <select className={campo} value={iva} onChange={(e) => setIva(e.target.value as typeof iva)}>
                <option value="normal">IVA 13% normal (× 0.87)</option>
                <option value="gas">Gas especial IVA (× 0.909)</option>
                <option value="sin">Sin IVA (× 1)</option>
              </select>
            </label>
          ) : null}
          <input className={campo} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Nota (opcional)" maxLength={500} />
          <button
            type="button"
            onClick={() => void registrar()}
            disabled={llegada.isPending}
            className="w-full rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--color-on-primary)] disabled:opacity-50"
          >
            {llegada.isPending ? "Registrando..." : "Registrar lo que llegó"}
          </button>
        </div>
      ) : null}

      {solicitud.recepciones.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-sm font-bold">Llegadas registradas</h3>
          {solicitud.recepciones.map((r) => {
            const algoRecogido = r.lineas.some((l) => l.recogidoAt);
            return (
              <div key={r.id} className="space-y-1 rounded-lg border border-[var(--color-border-soft)] p-3 text-xs">
                <p className="font-semibold">
                  {fecha(r.fecha)} · {r.usuario}
                  {r.compraId ? " · sumó al stock" : " · solo registro (no cambió el stock)"}
                </p>
                {r.lineas.map((l, i) => {
                  const linea = l.asignacionId ? porId.get(l.asignacionId) : undefined;
                  return (
                    <div key={l.id ?? i} className="text-[var(--color-on-surface-variant)]">
                      <p>
                        {cant(l.cantidad)} {l.unidad ?? ""} · {l.descripcion} · {bs(l.montoBs)}
                        {linea ? ` · Pedido ${numeroPedido(linea.pedido.numero)} (${linea.pedido.area})` : ""}
                      </p>
                      {l.recogidoAt ? (
                        <p className="flex flex-wrap items-center gap-2 text-[var(--color-success)]">
                          ✓ Recogido el {new Date(l.recogidoAt).toLocaleDateString("es-BO")}
                          {l.recogidoNota ? ` por ${l.recogidoNota}` : ""}
                          {l.recogidoPor ? ` (marcó ${l.recogidoPor})` : ""}
                          {canRecibir && l.id ? (
                            <button
                              type="button"
                              disabled={deshacerRecogido.isPending}
                              onClick={() =>
                                deshacerRecogido.mutate(l.id!, {
                                  onSuccess: () => showSuccess("Marca quitada."),
                                  onError: (e) => showError(e instanceof ApiError ? e.message : "No se pudo quitar.")
                                })
                              }
                              className="inline-flex items-center gap-0.5 font-semibold text-[var(--color-on-surface-variant)] hover:text-[var(--color-error)]"
                            >
                              <Undo2 size={12} /> quitar
                            </button>
                          ) : null}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
                {r.nota ? <p>Nota: {r.nota}</p> : null}
                {r.compraId ? (
                  <a href={`/inventario/recepcion?vista=recibidas&pedido=${r.compraId}`} className="font-semibold text-[var(--color-primary)]">
                    Ver la compra (para anularla)
                  </a>
                ) : canDeshacer && !algoRecogido ? (
                  <button
                    type="button"
                    disabled={deshacer.isPending}
                    onClick={() => deshacer.mutate(r.id, { onSuccess: () => showSuccess("Llegada deshecha."), onError: (e) => showError(e instanceof ApiError ? e.message : "No se pudo deshacer.") })}
                    className="font-semibold text-[var(--color-error)]"
                  >
                    Deshacer esta llegada
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
