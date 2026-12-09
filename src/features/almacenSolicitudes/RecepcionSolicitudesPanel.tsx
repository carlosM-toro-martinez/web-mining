import { useEffect, useMemo, useState } from "react";
import { Download, Plus, Trash2 } from "lucide-react";
import * as XLSX from "xlsx-js-style";
import {
  useDeshacerRecepcionMutation,
  useRecibirSolicitudMutation,
  useSolicitudesAlmacenQuery,
  useYaCargadoMutation,
  type EmpresaAlmacen,
  type LineaRecepcion,
  type SolicitudAlmacen
} from "@/features/almacenSolicitudes/almacenSolicitudes";
import { RecepcionPedidos } from "@/features/almacenSolicitudes/RecepcionPedidos";
import { usePermisos } from "@/features/auth/hooks/usePermisos";
import { useProductosQuery } from "@/features/productos/hooks/useProductos";
import { ApiError } from "@/shared/api/core/apiError";
import { AutocompleteSelect } from "@/shared/ui/AutocompleteSelect";
import { useToast } from "@/shared/ui/toast/ToastProvider";

const campo =
  "w-full min-w-0 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-highest)] px-3 py-2 text-sm text-[var(--color-on-surface)] outline-none focus:border-[var(--color-primary)] disabled:opacity-60";
const tarjeta = "min-w-0 rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-5";
const suave = "text-xs text-[var(--color-on-surface-variant)]";

const bs = (n: number) => `Bs ${n.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-BO", { timeZone: "UTC" });
const numeroDe = (s: SolicitudAlmacen) => `Nº ${s.numero} · ${s.mes}/${s.anio}`;
const LLEGADA = { PENDIENTE: "Por recibir", PARCIAL: "Llegó una parte", COMPLETA: "Llegó todo" } as const;
const redondear = (n: number) => Math.round(n * 100) / 100;
const aNumero = (texto: string) => Number(texto.replace(",", ".")) || 0;
const hoyIso = () => new Date().toLocaleDateString("en-CA");
const nuevoId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

interface Parte {
  clave: string;
  productoId: string;
  descripcion: string;
  unidad: string;
  cantidad: string;
  monto: string;
}

interface Linea {
  partes: Parte[];
  completa: boolean;
  noIngresa: boolean;
}

const parteVacia = (): Parte => ({ clave: nuevoId(), productoId: "", descripcion: "", unidad: "", cantidad: "", monto: "" });

function FormularioRecepcion({ solicitud, canRecibir, canDeshacer }: { solicitud: SolicitudAlmacen; canRecibir: boolean; canDeshacer: boolean }) {
  const esMarte = solicitud.empresa === "MARTE";
  const { showError, showSuccess } = useToast();
  const recibir = useRecibirSolicitudMutation();
  const deshacer = useDeshacerRecepcionMutation();
  const yaCargado = useYaCargadoMutation();
  const { can } = usePermisos();
  // Lo de Marte entra a stock solo con su propio permiso (se habilita cuando almacén esté al día)
  const puedeRegistrar = canRecibir && (!esMarte || can("inventario.recepcion", "recibir_solicitudes"));
  const [fechaLlegada, setFechaLlegada] = useState(hoyIso);
  const [confirmandoCargado, setConfirmandoCargado] = useState(false);
  const productos = useProductosQuery({ page: 1, limit: 5000, search: "" });
  const opciones = useMemo(
    () => (productos.data?.data ?? []).map((p) => ({ id: String(p.id), label: `${p.codigo} · ${p.nombre}` })),
    [productos.data]
  );
  const unidadDe = (id: string) => (productos.data?.data ?? []).find((p) => String(p.id) === id)?.unidad ?? "";

  const [lineas, setLineas] = useState<Record<string, Linea>>({});
  const [nota, setNota] = useState("");
  const [iva, setIva] = useState<"normal" | "gas" | "sin">("normal");
  // Mismo identificador hasta que se registre: si se reintenta, el servidor no lo cuenta dos veces
  const [clienteId, setClienteId] = useState(nuevoId);

  function reiniciar() {
    setLineas(
      Object.fromEntries(
        solicitud.items.map((i) => [
          i.id,
          { partes: [{ ...parteVacia(), productoId: i.productoSugerido ? String(i.productoSugerido.id) : "" }], completa: false, noIngresa: false }
        ])
      )
    );
    setNota("");
    setFechaLlegada(hoyIso());
    setConfirmandoCargado(false);
    setIva(solicitud.tipoDocumento === "RECIBO" || solicitud.tipoDocumento === "SIN_DOCUMENTO" ? "sin" : "normal");
    setClienteId(nuevoId());
  }
  useEffect(reiniciar, [solicitud.id, solicitud.recepciones.length]);

  const cambiar = (itemId: string, cambio: (linea: Linea) => Linea) =>
    setLineas((actual) => (actual[itemId] ? { ...actual, [itemId]: cambio(actual[itemId]) } : actual));
  const cambiarParte = (itemId: string, clave: string, valores: Partial<Parte>) =>
    cambiar(itemId, (l) => ({ ...l, partes: l.partes.map((p) => (p.clave === clave ? { ...p, ...valores } : p)) }));

  const pendientes = solicitud.items.filter((i) => !i.completa);

  async function confirmar() {
    const envio: LineaRecepcion[] = [];
    for (const item of pendientes) {
      const linea = lineas[item.id];
      if (!linea) continue;
      if (linea.noIngresa) {
        envio.push({ solicitudItemId: item.id, cantidad: 0, montoBs: 0, completa: true, noIngresa: true });
        continue;
      }
      for (const parte of linea.partes.filter((p) => aNumero(p.cantidad) > 0)) {
        if (esMarte && !parte.productoId) return showError(`Elige el producto de "${item.descripcion}".`);
        if (esMarte && aNumero(parte.monto) <= 0) return showError(`Escribe el monto en Bs de "${item.descripcion}".`);
        envio.push({
          solicitudItemId: item.id,
          productoId: esMarte ? Number(parte.productoId) : null,
          descripcion: parte.descripcion.trim() || null,
          unidad: parte.unidad.trim() || null,
          cantidad: redondear(aNumero(parte.cantidad)),
          montoBs: redondear(aNumero(parte.monto)),
          completa: linea.completa,
          noIngresa: false
        });
      }
    }
    if (envio.length === 0) return showError("Escribe la cantidad de lo que llegó.");
    try {
      const respuesta = await recibir.mutateAsync({
        solicitudId: solicitud.id,
        payload: { clienteId, fecha: fechaLlegada, nota: nota.trim() || null, tieneIva: iva !== "sin", esGasEspecial: iva === "gas", lineas: envio }
      });
      if (respuesta.data.advertencia) showError(respuesta.data.advertencia);
      else showSuccess(respuesta.data.compraId ? "Recibido: ya está en el stock." : "Llegada registrada (sin cambiar el stock).");
    } catch (error) {
      showError(error instanceof ApiError ? error.message : "No se pudo registrar la recepción.");
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="font-semibold">{solicitud.proveedor}</p>
        <p className={suave}>
          Solicitud {numeroDe(solicitud)} · {fecha(solicitud.fecha)} · {bs(solicitud.total)} · {solicitud.estado === "PAGADA" ? "Pagada" : "Todavía sin pagar"}
          {solicitud.numeroFactura ? ` · Doc. ${solicitud.numeroFactura}` : ""}
        </p>
        {solicitud.informeUso ? <p className={suave}>Uso: {solicitud.informeUso}</p> : null}
        {!esMarte ? <p className="mt-1 text-xs text-[var(--color-warning)]">EMUSA: se registra lo que llega, sin cambiar el stock.</p> : null}
      </div>

      {solicitud.items.map((item) => {
        const linea = lineas[item.id];
        const falta = redondear(item.total - item.montoRecibido);
        const ahora = linea && !linea.noIngresa ? linea.partes.reduce((a, p) => a + aNumero(p.monto), 0) : 0;
        return (
          <div key={item.id} className="space-y-2 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] p-3">
            <div>
              <p className="text-sm font-semibold">{item.descripcion}</p>
              <p className={suave}>
                Pedido: {item.cantidad} × {bs(item.precioUnit)} = {bs(item.total)}
                {item.montoRecibido > 0 ? ` · ya recibido ${bs(item.montoRecibido)}` : ""}
              </p>
            </div>
            {item.completa ? (
              <p className="text-xs text-[var(--color-success)]">Ya llegó completo.</p>
            ) : !puedeRegistrar || !linea ? (
              <p className={suave}>Pendiente.</p>
            ) : (
              <>
                {linea.noIngresa
                  ? null
                  : linea.partes.map((parte) => {
                      const cantidad = aNumero(parte.cantidad);
                      const unidad = esMarte ? unidadDe(parte.productoId) : parte.unidad;
                      return (
                        <div key={parte.clave} className="space-y-2 border-t border-[var(--color-border-soft)] pt-2">
                          <div className="flex items-start gap-2">
                            <div className="min-w-0 flex-1">
                              {esMarte ? (
                                <AutocompleteSelect value={parte.productoId} onChange={(v) => cambiarParte(item.id, parte.clave, { productoId: v })} options={opciones} placeholder="¿Qué producto es?" className={campo} />
                              ) : (
                                <input className={campo} value={parte.descripcion} onChange={(e) => cambiarParte(item.id, parte.clave, { descripcion: e.target.value })} placeholder="¿Qué llegó? (nombre)" />
                              )}
                            </div>
                            {linea.partes.length > 1 ? (
                              <button type="button" aria-label="Quitar producto" onClick={() => cambiar(item.id, (l) => ({ ...l, partes: l.partes.filter((p) => p.clave !== parte.clave) }))} className="p-2 text-[var(--color-error)]">
                                <Trash2 size={15} />
                              </button>
                            ) : null}
                          </div>
                          <div className={`grid gap-2 ${esMarte ? "grid-cols-2" : "grid-cols-3"}`}>
                            <label className={suave}>
                              Cantidad que llegó{esMarte && unidad ? ` (${unidad})` : ""}
                              <input className={campo} inputMode="decimal" value={parte.cantidad} onChange={(e) => cambiarParte(item.id, parte.clave, { cantidad: e.target.value })} />
                            </label>
                            {!esMarte ? (
                              <label className={suave}>
                                Unidad
                                <input className={campo} value={parte.unidad} onChange={(e) => cambiarParte(item.id, parte.clave, { unidad: e.target.value })} />
                              </label>
                            ) : null}
                            <label className={suave}>
                              Monto en Bs de lo que llegó
                              <input className={campo} inputMode="decimal" value={parte.monto} onChange={(e) => cambiarParte(item.id, parte.clave, { monto: e.target.value })} />
                            </label>
                          </div>
                          {cantidad > 0 && aNumero(parte.monto) > 0 ? <p className={suave}>Sale a {bs(aNumero(parte.monto) / cantidad)} por unidad.</p> : null}
                        </div>
                      );
                    })}
                {linea.noIngresa ? null : (
                  <div className="flex flex-wrap items-center gap-3">
                    <button type="button" onClick={() => cambiar(item.id, (l) => ({ ...l, partes: [...l.partes, parteVacia()] }))} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary)]">
                      <Plus size={13} /> Son varios productos
                    </button>
                    {linea.partes.length === 1 ? (
                      <button type="button" onClick={() => cambiarParte(item.id, linea.partes[0]!.clave, { monto: String(falta) })} className="text-xs font-semibold text-[var(--color-primary)]">
                        Usar todo el monto ({bs(falta)})
                      </button>
                    ) : null}
                    <span className={ahora > falta + 0.01 ? "text-xs text-[var(--color-error)]" : suave}>
                      Ahora {bs(ahora)} de {bs(falta)}
                    </span>
                  </div>
                )}
                <div className="flex flex-wrap gap-4 text-xs">
                  {linea.noIngresa ? null : (
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" checked={linea.completa} onChange={(e) => cambiar(item.id, (l) => ({ ...l, completa: e.target.checked }))} />
                      Con esto llegó todo
                    </label>
                  )}
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={linea.noIngresa} onChange={(e) => cambiar(item.id, (l) => ({ ...l, noIngresa: e.target.checked }))} />
                    No ingresa a almacén (flete, mano de obra…)
                  </label>
                </div>
              </>
            )}
          </div>
        );
      })}

      {canRecibir && !puedeRegistrar && pendientes.length > 0 ? (
        <p className="rounded-lg border border-dashed border-[var(--color-border-soft)] p-3 text-xs text-[var(--color-warning)]">
          Todavía no está habilitado ingresar a stock lo de solicitudes de pago. Sigan cargando las compras como siempre.
        </p>
      ) : null}

      {puedeRegistrar && pendientes.length > 0 ? (
        <div className="space-y-2">
          <label className={suave}>
            Fecha en que llegó
            <input type="date" className={campo} value={fechaLlegada} max={hoyIso()} onChange={(e) => setFechaLlegada(e.target.value || hoyIso())} />
          </label>
          {esMarte ? (
            <label className={suave}>
              Fórmula de IVA
              <select className={campo} value={iva} onChange={(e) => setIva(e.target.value as typeof iva)}>
                <option value="normal">IVA 13% normal (× 0.87)</option>
                <option value="gas">Gas especial IVA (× 0.909)</option>
                <option value="sin">Sin IVA (× 1)</option>
              </select>
            </label>
          ) : null}
          <input className={campo} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Nota (opcional)" />
          <button type="button" onClick={() => void confirmar()} disabled={recibir.isPending} className="w-full rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--color-on-primary)] disabled:opacity-50">
            {recibir.isPending ? "Registrando..." : "Confirmar lo que llegó"}
          </button>
        </div>
      ) : null}

      {canRecibir && pendientes.length > 0 ? (
        confirmandoCargado ? (
          <div className="space-y-2 rounded-lg border border-[var(--color-warning)] p-3 text-xs">
            <p>Se cerrará lo pendiente de esta solicitud sin sumar nada al stock. Úsalo solo si la compra ya se cargó en almacén.</p>
            <div className="flex gap-3">
              <button
                type="button"
                disabled={yaCargado.isPending}
                onClick={() =>
                  yaCargado.mutate(
                    { solicitudId: solicitud.id, nota: nota.trim() || null },
                    { onSuccess: () => showSuccess("Cerrada sin cambiar el stock."), onError: (e) => showError(e instanceof ApiError ? e.message : "No se pudo cerrar.") }
                  )
                }
                className="font-semibold text-[var(--color-primary)]"
              >
                Sí, ya se cargó
              </button>
              <button type="button" onClick={() => setConfirmandoCargado(false)} className="font-semibold">
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmandoCargado(true)} className="w-full rounded-lg border border-[var(--color-border-soft)] px-4 py-2 text-sm font-semibold">
            Ya se cargó en almacén (no sumar stock)
          </button>
        )
      ) : null}

      {solicitud.recepciones.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-sm font-bold">Llegadas registradas</h3>
          {solicitud.recepciones.map((r) => (
            <div key={r.id} className="rounded-lg border border-[var(--color-border-soft)] p-3 text-xs">
              <p className="font-semibold">
                {fecha(r.fecha)} · {r.usuario}
                {r.yaCargado ? " · ya se había cargado en almacén (no sumó stock)" : ""}
              </p>
              {r.lineas.map((l, i) => (
                <p key={i} className="text-[var(--color-on-surface-variant)]">
                  {l.noIngresa ? `${l.descripcion}: no ingresa a almacén` : `${l.cantidad} ${l.unidad ?? ""} ${l.codigo ? `${l.codigo} · ` : ""}${l.descripcion} · ${bs(l.montoBs)}`}
                </p>
              ))}
              {r.nota ? <p>Nota: {r.nota}</p> : null}
              {r.compraId ? (
                <a href={`/inventario/recepcion?vista=recibidas&pedido=${r.compraId}`} className="font-semibold text-[var(--color-primary)]">
                  Ver la compra (para anularla)
                </a>
              ) : canDeshacer ? (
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
          ))}
        </div>
      ) : null}
    </div>
  );
}

function descargarExcel(solicitudes: SolicitudAlmacen[], empresa: EmpresaAlmacen) {
  const encabezado = ["Fecha llegada", "Solicitud", "Proveedor", "Detalle pedido", "Código", "Lo que llegó", "Cantidad", "Unidad", "Monto Bs", "Precio unit. Bs", "Documento", "Recibió", "Nota"];
  // Lo de pedidos locales se registra sin cambiar el stock, pero igual va al Excel
  const filas = solicitudes.flatMap((s) =>
    s.recepciones.filter((r) => !r.yaCargado || r.lineas.some((l) => l.asignacionId)).flatMap((r) =>
      r.lineas.map((l) => [
        fecha(r.fecha),
        numeroDe(s),
        s.proveedor,
        (() => {
          const lp = l.asignacionId ? s.lineasPedido.find((x) => x.id === l.asignacionId) : undefined;
          if (lp) return `Pedido local N° ${String(lp.pedido.numero).padStart(4, "0")} (${lp.pedido.area})${lp.documento ? ` · Doc. ${lp.documento}` : ""}`;
          return s.items.find((i) => i.id === l.solicitudItemId)?.descripcion ?? "";
        })(),
        l.codigo ?? "",
        l.noIngresa ? "No ingresa a almacén" : l.descripcion,
        l.cantidad,
        l.unidad ?? "",
        l.montoBs,
        l.cantidad > 0 ? redondear(l.montoBs / l.cantidad) : 0,
        s.numeroFactura ?? "",
        r.usuario,
        r.nota ?? ""
      ])
    )
  );
  const hoja = XLSX.utils.aoa_to_sheet([encabezado, ...filas]);
  hoja["!cols"] = [14, 16, 30, 34, 12, 34, 10, 8, 12, 12, 14, 22, 24].map((wch) => ({ wch }));
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, `Recibido ${empresa}`);
  XLSX.writeFile(libro, `Recibido_en_almacen_${empresa}.xlsx`);
}

export function RecepcionSolicitudesPanel({ canRecibir, canDeshacer }: { canRecibir: boolean; canDeshacer: boolean }) {
  const [empresa, setEmpresa] = useState<EmpresaAlmacen>("MARTE");
  const [todas, setTodas] = useState(false);
  const [seleccion, setSeleccion] = useState("");
  const { showError } = useToast();
  // Se pide siempre todo: el Excel y la solicitud recién completada deben seguir a mano
  const consulta = useSolicitudesAlmacenQuery(empresa, true);
  const completas = consulta.data?.data ?? [];
  // Lo que llegó de pedidos y falta entregar al área sigue a la vista
  const visibles = completas.filter((s) => todas || s.llegada !== "COMPLETA" || s.porRecoger > 0);
  const actual = completas.find((s) => s.id === seleccion);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <article className={tarjeta}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1">
            {(["MARTE", "EMUSA"] as const).map((e) => (
              <button
                key={e}
                type="button"
                aria-pressed={empresa === e}
                onClick={() => {
                  setEmpresa(e);
                  setSeleccion("");
                }}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${empresa === e ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]" : "border border-[var(--color-border-soft)]"}`}
              >
                {e}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => (completas.some((s) => s.recepciones.length > 0) ? descargarExcel(completas, empresa) : showError("Todavía no hay nada recibido."))}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary)]"
          >
            <Download size={13} /> Excel de lo recibido
          </button>
        </div>
        <label className={`mb-3 flex items-center gap-1.5 ${suave}`}>
          <input type="checkbox" checked={todas} onChange={(e) => setTodas(e.target.checked)} /> Mostrar también las que ya llegaron completas
        </label>
        {consulta.isLoading ? <p className={suave}>Cargando...</p> : null}
        {consulta.isError ? <p className="text-sm text-[var(--color-error)]">No se pudieron cargar las solicitudes.</p> : null}
        {!consulta.isLoading && !consulta.isError && visibles.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[var(--color-border-soft)] px-3 py-8 text-center text-sm text-[var(--color-on-surface-variant)]">
            No hay solicitudes de pago por recibir.
          </p>
        ) : null}
        <ul className="space-y-2">
          {visibles.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => setSeleccion(s.id)}
                aria-pressed={s.id === seleccion}
                className={`w-full rounded-lg border p-3 text-left ${s.id === seleccion ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10" : "border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)]"}`}
              >
                <span className="flex justify-between gap-2">
                  <span className="truncate text-sm font-semibold">{s.proveedor}</span>
                  <span className="whitespace-nowrap text-[11px] font-semibold text-[var(--color-warning)]">
                    {s.porRecoger > 0 ? `Por entregar (${s.porRecoger})` : LLEGADA[s.llegada]}
                  </span>
                </span>
                {s.conPedidos ? <span className="block text-[11px] font-semibold text-[var(--color-primary)]">Pedidos locales</span> : null}
                <span className={`block ${suave}`}>
                  {numeroDe(s)} · {fecha(s.fecha)} · {bs(s.total)} · {s.estado === "PAGADA" ? "Pagada" : "Sin pagar"}
                </span>
                <span className={`block truncate ${suave}`}>
                  {(s.conPedidos ? s.lineasPedido.map((l) => l.descripcion) : s.items.map((i) => i.descripcion)).join(" · ")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </article>

      <article className={`${tarjeta} xl:self-start`}>
        <h2 className="mb-4 text-lg font-bold">Lo que llegó</h2>
        {actual ? (
          actual.conPedidos ? (
            <RecepcionPedidos key={actual.id} solicitud={actual} canRecibir={canRecibir} canDeshacer={canDeshacer} />
          ) : (
            <FormularioRecepcion key={actual.id} solicitud={actual} canRecibir={canRecibir} canDeshacer={canDeshacer} />
          )
        ) : (
          <p className="text-sm text-[var(--color-on-surface-variant)]">Elige una solicitud de la lista.</p>
        )}
      </article>
    </div>
  );
}
