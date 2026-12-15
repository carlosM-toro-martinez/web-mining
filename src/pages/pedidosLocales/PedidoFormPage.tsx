import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, CloudOff, Minus, PackageSearch, Plus, Search, Send, Trash2, Wifi, X } from "lucide-react";
import { useAuth } from "@/features/auth/context/AuthContext";
import { pedidosApi, type EmpresaPedido, type LineaNueva, type ProductoCatalogo } from "@/features/pedidosLocales/api";
import { ElegirProveedor, type ProveedorElegido } from "@/features/pedidosLocales/ElegirProveedor";
import { buscarProductos, indexar } from "@/features/pedidosLocales/buscar";
import { useAccionPedido, useCatalogoPedidos, useContextoPedidos, useDetallePedido } from "@/features/pedidosLocales/hooks";
import {
  borrarGuardado,
  encolar,
  escribirGuardado,
  leerGuardado,
  nuevoClienteId,
  pedidosDb,
  enviarPendientesAhora,
  useEnLinea
} from "@/features/pedidosLocales/offline";
import { FiltroEmpresa, UNIDADES, cantidadTexto } from "@/features/pedidosLocales/ui";
import { mensajeDeError } from "@/shared/api/core/apiError";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { useToast } from "@/shared/ui/toast/ToastProvider";

interface LineaForm extends LineaNueva {
  clave: string;
  codigo: string | null;
  // Proveedor sugerido (solo lo ve quien también aprueba)
  proveedor?: ProveedorElegido | null;
}

interface Borrador {
  empresa?: EmpresaPedido;
  areaId: number | null;
  nota: string;
  lineas: LineaForm[];
}

const claveLinea = () => Math.random().toString(36).slice(2);

function redondear(n: number) {
  return Math.round(n * 100) / 100;
}

export function PedidoFormPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const localId = params.get("local");
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showError, showSuccess } = useToast();
  const enLinea = useEnLinea();

  const contexto = useContextoPedidos();
  const catalogo = useCatalogoPedidos(Boolean(contexto.data?.puedeUsar));
  const detalle = useDetallePedido(id);
  const editar = useAccionPedido((v: { id: string; areaId: number; nota: string | null; lineas: LineaNueva[] }) =>
    pedidosApi.editar(v.id, { areaId: v.areaId, nota: v.nota, lineas: v.lineas })
  );

  const modo: "nuevo" | "servidor" | "local" = id ? "servidor" : localId ? "local" : "nuevo";
  const claveBorrador = `borrador:${user?.id ?? 0}`;

  const [areaId, setAreaId] = useState<number | null>(null);
  const [empresa, setEmpresa] = useState<EmpresaPedido>("MARTE");
  const [nota, setNota] = useState("");
  const [pidiendoMotivo, setPidiendoMotivo] = useState(false);
  const [lineas, setLineas] = useState<LineaForm[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [cargado, setCargado] = useState(false);
  const buscadorRef = useRef<HTMLInputElement>(null);
  const finRef = useRef<HTMLDivElement>(null);

  const areas = contexto.data?.areas ?? [];
  // Quien aprueba deja su pedido aprobado en el acto: ahí puede sugerir el proveedor
  const puedeSugerir = Boolean(contexto.data?.puedeAprobar);

  // Cargar lo que se va a editar (o el borrador que quedó a medias)
  useEffect(() => {
    if (cargado) return;
    if (modo === "servidor") {
      const p = detalle.data;
      if (!p) return;
      setAreaId(p.area.id);
      setEmpresa(p.empresa);
      setNota(p.nota ?? "");
      setLineas(p.lineas.map((l) => ({ clave: claveLinea(), productoId: l.producto?.id ?? null, codigo: l.producto?.codigo ?? null, descripcion: l.descripcion, unidad: l.unidad, cantidad: l.cantidad, esServicio: l.esServicio, ...(l.proveedorSugerido ? { proveedorSugerido: l.proveedorSugerido } : {}), ...(l.precioSugerido ? { precioSugerido: l.precioSugerido } : {}) })));
      setCargado(true);
    } else if (modo === "local") {
      void pedidosDb.cola.get(localId!).then((item) => {
        if (item) {
          setAreaId(item.payload.areaId);
          setEmpresa(item.payload.empresa ?? "MARTE");
          setNota(item.payload.nota ?? "");
          setLineas(item.payload.lineas.map((l) => ({ ...l, clave: claveLinea(), codigo: null, proveedor: l.proveedorId ? { id: l.proveedorId, nombre: "Proveedor elegido" } : null })));
        }
        setCargado(true);
      });
    } else {
      void leerGuardado<Borrador>(claveBorrador).then((g) => {
        if (g) {
          setAreaId(g.valor.areaId);
          setEmpresa(g.valor.empresa ?? "MARTE");
          setNota(g.valor.nota);
          setLineas(g.valor.lineas);
        }
        setCargado(true);
      });
    }
  }, [modo, detalle.data, localId, claveBorrador, cargado]);

  // Si puede pedir para una sola área, se elige sola
  useEffect(() => {
    if (areaId == null && areas.length === 1) setAreaId(areas[0].id);
  }, [areas, areaId]);

  const enviandoRef = useRef(false);

  // El pedido nuevo se guarda mientras se escribe: si se cierra la app, no se pierde
  useEffect(() => {
    if (modo !== "nuevo" || !cargado) return;
    const t = window.setTimeout(() => {
      // Ya se está enviando: el borrador se borró y no debe volver a escribirse
      if (enviandoRef.current) return;
      if (lineas.length === 0 && !nota) void borrarGuardado(claveBorrador);
      else void escribirGuardado(claveBorrador, { empresa, areaId, nota, lineas } satisfies Borrador);
    }, 400);
    return () => window.clearTimeout(t);
  }, [modo, cargado, empresa, areaId, nota, lineas, claveBorrador]);

  const indice = useMemo(() => indexar(catalogo.data ?? []), [catalogo.data]);
  const resultados = useMemo(() => buscarProductos(indice, busqueda, 8), [indice, busqueda]);

  const agregarProducto = (p: ProductoCatalogo) => {
    const ya = lineas.find((l) => l.productoId === p.id);
    if (ya) {
      setLineas((ls) => ls.map((l) => (l.clave === ya.clave ? { ...l, cantidad: redondear(l.cantidad + 1) } : l)));
      showSuccess(`Ya estaba en la lista: ahora son ${cantidadTexto(redondear(ya.cantidad + 1))}.`);
    } else {
      setLineas((ls) => [...ls, { clave: claveLinea(), productoId: p.id, codigo: p.codigo, descripcion: p.nombre, unidad: p.unidad || "Pza", cantidad: 1 }]);
    }
    setBusqueda("");
    window.setTimeout(() => finRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  };

  const agregarTexto = () => {
    const texto = busqueda.trim();
    if (!texto) return;
    setLineas((ls) => [...ls, { clave: claveLinea(), productoId: null, codigo: null, descripcion: texto, unidad: "Pza", cantidad: 1 }]);
    setBusqueda("");
    window.setTimeout(() => finRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  };

  const cambiar = (clave: string, cambios: Partial<LineaForm>) =>
    setLineas((ls) => ls.map((l) => (l.clave === clave ? { ...l, ...cambios } : l)));

  const quitar = (clave: string) => setLineas((ls) => ls.filter((l) => l.clave !== clave));

  const problemas = useMemo(() => {
    const lista: string[] = [];
    if (areaId == null) lista.push("Elige el área.");
    if (lineas.length === 0) lista.push("Agrega al menos una cosa.");
    if (nota.trim().length < 5) lista.push("Escribe para qué se necesita.");
    lineas.forEach((l, i) => {
      if (!l.descripcion.trim()) lista.push(`La línea ${i + 1} no dice qué es.`);
      if (!(l.cantidad > 0)) lista.push(`"${l.descripcion || `Línea ${i + 1}`}": falta la cantidad.`);
      if (!l.unidad.trim()) lista.push(`"${l.descripcion || `Línea ${i + 1}`}": falta la unidad.`);
    });
    return lista;
  }, [areaId, lineas, nota]);

  const enviar = async () => {
    if (problemas.length) {
      showError(problemas[0]);
      return;
    }
    const payloadLineas: LineaNueva[] = lineas.map((l) => ({
      productoId: l.productoId,
      descripcion: l.descripcion.trim(),
      unidad: l.unidad.trim(),
      cantidad: redondear(l.cantidad),
      ...(l.esServicio ? { esServicio: true } : {}),
      ...(l.proveedorSugerido?.trim() ? { proveedorSugerido: l.proveedorSugerido.trim() } : {}),
      ...(l.precioSugerido && l.precioSugerido > 0 ? { precioSugerido: l.precioSugerido } : {}),
      ...(puedeSugerir && l.proveedorId ? { proveedorId: l.proveedorId } : {})
    }));
    setEnviando(true);
    enviandoRef.current = true;
    try {
      if (modo === "servidor") {
        const p = await editar.mutateAsync({ id: id!, areaId: areaId!, nota: nota.trim() || null, lineas: payloadLineas });
        showSuccess("Pedido corregido.");
        navigate(`/pedidos-locales/${p.id}`, { replace: true });
        return;
      }
      // Primero queda guardado en el teléfono; después se intenta mandar
      const anterior = modo === "local" ? await pedidosDb.cola.get(localId!) : undefined;
      const clienteId = anterior?.clienteId ?? nuevoClienteId();
      await encolar({
        clienteId,
        userId: user!.id,
        areaNombre: areas.find((a) => a.id === areaId)?.nombre ?? "",
        payload: {
          clienteId,
          empresa,
          areaId: areaId!,
          creadoEn: anterior?.payload.creadoEn ?? new Date().toISOString(),
          nota: nota.trim() || null,
          lineas: payloadLineas
        }
      });
      if (modo === "nuevo") await borrarGuardado(claveBorrador);
      // (un guardado automático pendiente ya no escribe: enviandoRef)

      const r = await enviarPendientesAhora();
      const enviado = r.enviados.find((e) => e.clienteId === clienteId);
      if (enviado) {
        showSuccess("¡Pedido enviado! Te avisaremos cuando lo revisen.");
        navigate(`/pedidos-locales/${enviado.id}`, { replace: true });
        return;
      }
      const item = await pedidosDb.cola.get(clienteId);
      if (item?.error) {
        showError(`No se pudo enviar: ${item.error}`);
        navigate("/pedidos-locales", { replace: true });
        return;
      }
      showSuccess("Guardado en tu teléfono. Se enviará solo cuando tengas internet.", 6000);
      navigate("/pedidos-locales", { replace: true });
    } catch (error) {
      // Falló antes de salir de la pantalla: el borrador vuelve a guardarse solo
      enviandoRef.current = false;
      showError(mensajeDeError(error, "No se pudo guardar el pedido."));
    } finally {
      setEnviando(false);
    }
  };

  if (modo === "servidor" && detalle.data && !detalle.data.editable) {
    return (
      <section className="mx-auto max-w-xl space-y-4 p-4">
        <p className="rounded-xl bg-[var(--color-surface-container)] p-4">Este pedido ya se está revisando: ya no se puede cambiar.</p>
        <Link to={`/pedidos-locales/${id}`} className="font-semibold text-[var(--color-primary)]">Volver al pedido</Link>
      </section>
    );
  }

  const titulo = modo === "nuevo" ? "Nuevo pedido" : "Corregir pedido";
  const sinCatalogo = !catalogo.data && !catalogo.isLoading;

  return (
    <section className="mx-auto max-w-2xl space-y-4 pb-36">
      <header className="flex items-center gap-3">
        <button type="button" onClick={() => navigate(-1)} className="rounded-full p-2 hover:bg-[var(--color-surface-container)]" aria-label="Volver">
          <ArrowLeft size={22} />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold">{titulo}</h1>
          <p className="text-sm text-[var(--color-on-surface-variant)]">
            {user?.nombre} · {new Intl.DateTimeFormat("es-BO", { timeZone: "America/La_Paz", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date())}
          </p>
        </div>
      </header>

      <div
        className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium ${
          enLinea
            ? "bg-[color-mix(in_srgb,var(--color-success)_12%,transparent)] text-[var(--color-success)]"
            : "bg-[color-mix(in_srgb,var(--color-warning)_16%,transparent)] text-[var(--color-warning)]"
        }`}
      >
        {enLinea ? <Wifi size={18} /> : <CloudOff size={18} />}
        {enLinea ? "Con internet: tu pedido se enviará al instante." : "Sin internet: tu pedido se guardará en el teléfono y se enviará solo después."}
      </div>

      {/* Empresa: solo al hacer el pedido */}
      {modo !== "servidor" ? (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-[var(--color-on-surface-variant)]">¿Para qué empresa es?</p>
          <FiltroEmpresa valor={empresa} onChange={(v) => setEmpresa(v ?? "MARTE")} />
        </div>
      ) : null}

      {/* Área */}
      {areas.length > 1 ? (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-[var(--color-on-surface-variant)]">¿Para qué área es?</p>
          <div className="flex flex-wrap gap-2">
            {areas.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setAreaId(a.id)}
                className={`rounded-full border-2 px-4 py-2 text-sm font-semibold transition ${
                  areaId === a.id
                    ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                    : "border-[var(--color-outline-variant)] hover:border-[var(--color-primary)]"
                }`}
              >
                {a.nombre}
              </button>
            ))}
          </div>
        </div>
      ) : areas.length === 1 ? (
        <p className="text-sm text-[var(--color-on-surface-variant)]">
          Área: <span className="font-semibold text-[var(--color-on-surface)]">{areas[0].nombre}</span>
        </p>
      ) : null}

      {/* Buscador */}
      <div className="sticky top-16 z-20 -mx-1 bg-[var(--color-surface)] px-1 pb-2 pt-1">
        <label className="flex items-center gap-3 rounded-2xl border-2 border-[var(--color-primary)] bg-[var(--color-surface-container-low)] px-4 py-3 shadow-lg focus-within:shadow-xl">
          <Search size={22} className="shrink-0 text-[var(--color-primary)]" />
          <input
            ref={buscadorRef}
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (resultados[0]) agregarProducto(resultados[0]);
                else agregarTexto();
              }
            }}
            placeholder="¿Qué necesitas? Ej: cemento, guantes…"
            className="min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-[var(--color-outline-variant)]"
            autoComplete="off"
            enterKeyHint="done"
          />
          {busqueda ? (
            <button type="button" onClick={() => setBusqueda("")} aria-label="Borrar búsqueda" className="text-[var(--color-on-surface-variant)]">
              <X size={20} />
            </button>
          ) : null}
        </label>

        {busqueda.trim().length >= 2 ? (
          <ul className="mt-2 max-h-[55vh] overflow-y-auto rounded-2xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] shadow-xl">
            {resultados.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => agregarProducto(p)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-[var(--color-surface-container)]">
                  <PackageSearch size={20} className="shrink-0 text-[var(--color-primary)]" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{p.nombre}</span>
                    <span className="block text-xs text-[var(--color-on-surface-variant)]">
                      {p.codigo} · {p.unidad}
                    </span>
                  </span>
                  <Plus size={20} className="shrink-0 text-[var(--color-success)]" />
                </button>
              </li>
            ))}
            <li className="border-t border-[var(--color-border-soft)]">
              <button type="button" onClick={agregarTexto} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-[var(--color-surface-container)]">
                <Plus size={20} className="shrink-0 text-[var(--color-tertiary)]" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">Agregar «{busqueda.trim()}»</span>
                  <span className="block text-xs text-[var(--color-on-surface-variant)]">
                    {resultados.length ? "¿No es ninguno? Agrégalo tal como lo escribiste" : "No está en la lista: se agrega tal como lo escribiste"}
                  </span>
                </span>
              </button>
            </li>
          </ul>
        ) : null}
        {sinCatalogo ? (
          <p className="mt-1 text-xs text-[var(--color-on-surface-variant)]">La lista de productos todavía no se descargó: escribe lo que necesitas y agrégalo.</p>
        ) : null}
      </div>

      {/* Lo pedido */}
      {lineas.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-[var(--color-outline-variant)] px-6 py-10 text-center text-[var(--color-on-surface-variant)]">
          <PackageSearch size={44} className="text-[var(--color-primary)]" />
          <p className="text-base font-semibold text-[var(--color-on-surface)]">Busca arriba lo que necesitas</p>
          <p className="text-sm">Si no aparece en la lista, igual puedes agregarlo tal como lo escribas.</p>
        </div>
      ) : (
        <ol className="space-y-3">
          {lineas.map((l, i) => (
            <li key={l.clave} className="rounded-2xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-container-high)] text-sm font-bold">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  {l.productoId ? (
                    <>
                      <p className="font-semibold leading-snug">{l.descripcion}</p>
                      {l.codigo ? <p className="text-xs text-[var(--color-on-surface-variant)]">{l.codigo}</p> : null}
                    </>
                  ) : (
                    <textarea
                      value={l.descripcion}
                      onChange={(e) => cambiar(l.clave, { descripcion: e.target.value })}
                      rows={2}
                      maxLength={300}
                      className="w-full resize-none rounded-lg border border-[var(--color-outline-variant)] bg-transparent px-2 py-1 font-semibold outline-none focus:border-[var(--color-primary)]"
                      placeholder="¿Qué es?"
                    />
                  )}
                </div>
                <button type="button" onClick={() => quitar(l.clave)} className="rounded-full p-2 text-[var(--color-error)] hover:bg-[var(--color-surface-container)]" aria-label="Quitar">
                  <Trash2 size={20} />
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-3">
                <div className="flex items-center overflow-hidden rounded-xl border-2 border-[var(--color-outline-variant)]">
                  <button
                    type="button"
                    onClick={() => cambiar(l.clave, { cantidad: Math.max(0, redondear(l.cantidad - 1)) })}
                    className="flex h-11 w-11 items-center justify-center hover:bg-[var(--color-surface-container)]"
                    aria-label="Menos"
                  >
                    <Minus size={20} />
                  </button>
                  <input
                    inputMode="decimal"
                    value={Number.isNaN(l.cantidad) ? "" : String(l.cantidad)}
                    onChange={(e) => {
                      const v = e.target.value.replace(",", ".");
                      cambiar(l.clave, { cantidad: v === "" ? Number.NaN : Number(v) });
                    }}
                    className="h-11 w-20 border-x-2 border-[var(--color-outline-variant)] bg-transparent text-center text-lg font-bold outline-none"
                    aria-label="Cantidad"
                  />
                  <button
                    type="button"
                    onClick={() => cambiar(l.clave, { cantidad: redondear((Number.isNaN(l.cantidad) ? 0 : l.cantidad) + 1) })}
                    className="flex h-11 w-11 items-center justify-center hover:bg-[var(--color-surface-container)]"
                    aria-label="Más"
                  >
                    <Plus size={20} />
                  </button>
                </div>
                <SelectorUnidad valor={l.unidad} onChange={(u) => cambiar(l.clave, { unidad: u })} />
              </div>
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-[var(--color-on-surface-variant)]">
                <input type="checkbox" checked={Boolean(l.esServicio)} onChange={(e) => cambiar(l.clave, { esServicio: e.target.checked })} className="h-5 w-5" />
                Es un servicio <span className="text-xs">(no llega nada a almacén)</span>
              </label>
              <details className="mt-3 rounded-xl bg-[var(--color-surface-container)] px-3 py-2 text-sm" open={Boolean(l.proveedorSugerido || l.precioSugerido)}>
                <summary className="cursor-pointer font-semibold text-[var(--color-on-surface-variant)]">¿Ya sabes dónde comprarlo o cuánto cuesta? (opcional)</summary>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {puedeSugerir ? null : (
                    <label className="space-y-1">
                      <span className="text-xs font-semibold text-[var(--color-on-surface-variant)]">Proveedor o tienda</span>
                      <input
                        value={l.proveedorSugerido ?? ""}
                        onChange={(e) => cambiar(l.clave, { proveedorSugerido: e.target.value })}
                        maxLength={120}
                        placeholder="Ej.: Ferretería Andina"
                        className="w-full rounded-lg border border-[var(--color-outline-variant)] bg-transparent px-2 py-2 outline-none focus:border-[var(--color-primary)]"
                      />
                    </label>
                  )}
                  <label className="space-y-1">
                    <span className="text-xs font-semibold text-[var(--color-on-surface-variant)]">Precio por unidad (Bs)</span>
                    <input
                      inputMode="decimal"
                      value={l.precioSugerido ? String(l.precioSugerido) : ""}
                      onChange={(e) => {
                        const v = Number(e.target.value.replace(",", "."));
                        cambiar(l.clave, { precioSugerido: Number.isFinite(v) && v > 0 ? v : undefined });
                      }}
                      placeholder="Ej.: 35.50"
                      className="w-full rounded-lg border border-[var(--color-outline-variant)] bg-transparent px-2 py-2 outline-none focus:border-[var(--color-primary)]"
                    />
                  </label>
                </div>
              </details>
              {puedeSugerir && modo !== "servidor" ? (
                <div className="mt-3 space-y-1">
                  <ElegirProveedor
                    key={`${l.clave}-${l.proveedor?.id ?? 0}`}
                    valor={l.proveedor ?? null}
                    onChange={(prov) => cambiar(l.clave, { proveedor: prov, proveedorId: prov?.id ?? null })}
                  />
                  {l.proveedor && lineas.some((o) => o.clave !== l.clave && o.proveedor?.id !== l.proveedor?.id) ? (
                    <button
                      type="button"
                      onClick={() => setLineas((ls) => ls.map((o) => ({ ...o, proveedor: l.proveedor ?? null, proveedorId: l.proveedor?.id ?? null })))}
                      className="text-xs font-semibold text-[var(--color-primary)]"
                    >
                      Usar «{l.proveedor.nombre}» para todo el pedido
                    </button>
                  ) : null}
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      )}
      <div ref={finRef} />

      <ConfirmDialog
        open={pidiendoMotivo}
        title="¿Para qué lo necesitas?"
        confirmLabel={modo === "servidor" ? "Guardar cambios" : enLinea ? "Enviar pedido" : "Guardar en el teléfono"}
        cancelLabel="Volver"
        confirmDisabled={nota.trim().length < 5}
        onCancel={() => setPidiendoMotivo(false)}
        onConfirm={() => {
          setPidiendoMotivo(false);
          void enviar();
        }}
      >
        <label className="block space-y-2">
          <span className="text-sm text-[var(--color-on-surface-variant)]">
            Explica por qué se necesita este pedido (para qué trabajo es, urgencia…). Es obligatorio: sin esto no se puede enviar.
          </span>
          <textarea
            autoFocus
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            rows={4}
            maxLength={500}
            placeholder="Ej.: Para reparar la bomba del nivel 2; se necesita esta semana."
            className="w-full rounded-xl border border-[var(--color-outline-variant)] bg-[var(--color-surface-container-low)] px-3 py-2 outline-none focus:border-[var(--color-primary)]"
          />
        </label>
      </ConfirmDialog>

      {/* Botón fijo abajo */}
      <div className="fixed inset-x-0 bottom-0 z-[35] border-t border-[var(--color-border-soft)] bg-[var(--color-surface)] px-4 py-3 lg:left-20">
        <div className="mx-auto max-w-2xl">
          <button
            type="button"
            onClick={() => (problemas.filter((x) => x !== "Escribe para qué se necesita.").length ? void enviar() : setPidiendoMotivo(true))}
            disabled={enviando || lineas.length === 0}
            className="flex w-full items-center justify-center gap-3 rounded-2xl bg-[var(--color-primary)] px-6 py-4 text-lg font-bold text-[var(--color-on-primary)] shadow-lg transition disabled:opacity-40"
          >
            {enLinea || modo === "servidor" ? <Send size={22} /> : <CloudOff size={22} />}
            {enviando
              ? "Enviando…"
              : modo === "servidor"
                ? "Guardar cambios"
                : enLinea
                  ? `Enviar pedido${lineas.length ? ` (${lineas.length})` : ""}`
                  : `Guardar en el teléfono${lineas.length ? ` (${lineas.length})` : ""}`}
          </button>
        </div>
      </div>
    </section>
  );
}

function SelectorUnidad({ valor, onChange }: { valor: string; onChange: (u: string) => void }) {
  const [otra, setOtra] = useState(false);
  const opciones = UNIDADES.includes(valor) || !valor ? UNIDADES : [valor, ...UNIDADES];
  if (otra) {
    return (
      <input
        autoFocus
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => setOtra(false)}
        maxLength={30}
        placeholder="Unidad"
        className="h-11 w-32 rounded-xl border-2 border-[var(--color-primary)] bg-transparent px-3 font-semibold outline-none"
      />
    );
  }
  return (
    <select
      value={valor}
      onChange={(e) => (e.target.value === "__otra" ? (onChange(""), setOtra(true)) : onChange(e.target.value))}
      className="h-11 rounded-xl border-2 border-[var(--color-outline-variant)] bg-[var(--color-surface-container-low)] px-3 font-semibold outline-none focus:border-[var(--color-primary)]"
      aria-label="Unidad"
    >
      {opciones.map((u) => (
        <option key={u} value={u}>
          {u}
        </option>
      ))}
      <option value="__otra">Otra…</option>
    </select>
  );
}
