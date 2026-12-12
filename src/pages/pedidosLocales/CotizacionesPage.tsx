import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, FileDown, FileText, FileUp, Search, Trash2, Undo2 } from "lucide-react";
import { PreciosCotizacionModal } from "@/pages/pedidosLocales/PreciosCotizacionModal";
import { pedidosApi, type Cotizacion, type EmpresaPedido } from "@/features/pedidosLocales/api";
import { ElegirProveedor, type ProveedorElegido } from "@/features/pedidosLocales/ElegirProveedor";
import { codigoCotizacion, descargarCotizacionPdf } from "@/features/pedidosLocales/cotizacionPdf";
import { descargarCotizacionExcel } from "@/features/pedidosLocales/cotizacionExcel";
import { FiltroEmpresa, cantidadTexto, cuando } from "@/features/pedidosLocales/ui";
import { useContextoPedidos } from "@/features/pedidosLocales/hooks";
import { mensajeDeError } from "@/shared/api/core/apiError";
import { useToast } from "@/shared/ui/toast/ToastProvider";

const yaCotizadaA = (l: { cotizada: { proveedorId: number }[] }, proveedorId: number) => l.cotizada.some((c) => c.proveedorId === proveedorId);
const normalizar = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function CotizacionesPage() {
  const qc = useQueryClient();
  const { showError, showSuccess } = useToast();
  const [empresa, setEmpresa] = useState<EmpresaPedido>("MARTE");
  // Sin lo que ya tiene una cotización aprobada: no se vuelve a cotizar
  const porComprar = useQuery({ queryKey: ["pedidos-locales", "por-comprar", "cotizar", empresa], queryFn: () => pedidosApi.porComprar(undefined, empresa, true), staleTime: 0, retry: false });
  const historial = useQuery({ queryKey: ["pedidos-locales", "cotizaciones", empresa], queryFn: () => pedidosApi.cotizaciones(empresa), retry: false });
  const [proveedor, setProveedor] = useState<ProveedorElegido | null>(null);
  const [nota, setNota] = useState("");
  const [buscar, setBuscar] = useState("");
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const [generando, setGenerando] = useState(false);
  const contexto = useContextoPedidos();
  const puedeAprobar = Boolean(contexto.data?.puedeAprobarCotizacion);
  const puedeEliminar = Boolean(contexto.data?.puedeEliminarCotizacion);
  const [filtro, setFiltro] = useState<"TODAS" | "POR_APROBAR" | "APROBADAS">("TODAS");
  const [buscarCot, setBuscarCot] = useState("");
  const [verHasta, setVerHasta] = useState(8);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState<string | null>(null);
  const [preciosDe, setPreciosDe] = useState<Cotizacion | null>(null);

  const lineas = useMemo(() => porComprar.data ?? [], [porComprar.data]);

  // Al elegir proveedor se marca lo que ya estaba aprobado para él
  useEffect(() => {
    if (!proveedor) return;
    setMarcadas((actual) => {
      const siguiente = new Set(actual);
      for (const l of lineas) if (l.proveedor?.id === proveedor.id && !yaCotizadaA(l, proveedor.id)) siguiente.add(l.id);
      return siguiente;
    });
  }, [proveedor, lineas]);

  // Proveedores elegidos al aprobar, con lo que todavía no se les cotizó
  const sugeridos = useMemo(() => {
    const mapa = new Map<number, { id: number; nombre: string; pendientes: number }>();
    for (const l of lineas) {
      if (!l.proveedor || yaCotizadaA(l, l.proveedor.id)) continue;
      const m = mapa.get(l.proveedor.id) ?? { id: l.proveedor.id, nombre: l.proveedor.nombre, pendientes: 0 };
      m.pendientes += 1;
      mapa.set(l.proveedor.id, m);
    }
    return [...mapa.values()].sort((a, b) => b.pendientes - a.pendientes);
  }, [lineas]);

  const visibles = useMemo(() => {
    const q = normalizar(buscar.trim());
    const lista = lineas.filter((l) => !q || q.split(/\s+/).every((p) => normalizar(`${l.descripcion} ${l.pedido.area.nombre} ${l.pedido.solicitante.nombre} ${l.proveedor?.nombre ?? ""} ${l.proveedorSugerido ?? ""} ${l.pedido.numero} ${l.pedido.codigo}`).includes(p)));
    return proveedor ? [...lista.filter((l) => l.proveedor?.id === proveedor.id), ...lista.filter((l) => l.proveedor?.id !== proveedor.id)] : lista;
  }, [lineas, buscar, proveedor]);

  // Agrupado por pedido (el más antiguo primero) para que se entienda de dónde viene cada cosa
  const porPedido = useMemo(() => {
    const grupos = new Map<string, { pedido: (typeof visibles)[number]["pedido"]; lineas: typeof visibles }>();
    for (const l of visibles) {
      const g = grupos.get(l.pedido.id) ?? { pedido: l.pedido, lineas: [] };
      g.lineas.push(l);
      grupos.set(l.pedido.id, g);
    }
    return [...grupos.values()].sort((a, b) => a.pedido.numero - b.pedido.numero);
  }, [visibles]);

  const alternar = (id: string) =>
    setMarcadas((actual) => {
      const s = new Set(actual);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return s;
    });

  const generar = async () => {
    if (!proveedor) return showError("Elige el proveedor al que se le pide la cotización.");
    const ids = lineas.filter((l) => marcadas.has(l.id)).map((l) => l.id);
    if (ids.length === 0) return showError("Marca lo que quieres cotizar.");
    setGenerando(true);
    try {
      const cot = await pedidosApi.crearCotizacion({ proveedorId: proveedor.id, lineaIds: ids, nota: nota.trim() || null });
      showSuccess(`Cotización ${codigoCotizacion(cot)} lista. Descárgala abajo, en «Cotizaciones hechas», en Excel o PDF.`);
      setMarcadas(new Set());
      setNota("");
      await Promise.all([qc.invalidateQueries({ queryKey: ["pedidos-locales"] }), qc.invalidateQueries({ queryKey: ["pedidosLocales"] })]);
    } catch (error) {
      showError(mensajeDeError(error, "No se pudo hacer la cotización."));
    } finally {
      setGenerando(false);
    }
  };

  const refrescar = () => Promise.all([qc.invalidateQueries({ queryKey: ["pedidos-locales"] }), qc.invalidateQueries({ queryKey: ["pedidosLocales"] })]);
  const accion = async (id: string, que: "aprobar" | "quitar" | "eliminar", texto: string) => {
    setTrabajando(id);
    try {
      if (que === "aprobar") await pedidosApi.aprobarCotizacion(id);
      else if (que === "quitar") await pedidosApi.quitarAprobacionCotizacion(id);
      else await pedidosApi.eliminarCotizacion(id);
      showSuccess(texto);
      setConfirmando(null);
      await refrescar();
    } catch (error) {
      showError(mensajeDeError(error, "No se pudo hacer el cambio."));
    } finally {
      setTrabajando(null);
    }
  };

  const todas = historial.data ?? [];
  // Aprobada = la elegida; "Descartada" = otra cotización de las mismas cosas ya fue aprobada
  const lineasAprobadas = useMemo(() => new Set(todas.filter((c) => c.aprobada).flatMap((c) => c.lineas.map((l) => l.pedidoLineaId).filter(Boolean))), [todas]);
  const estadoDe = (c: Cotizacion) => (c.aprobada ? "APROBADA" : c.lineas.some((l) => l.pedidoLineaId && lineasAprobadas.has(l.pedidoLineaId)) ? "DESCARTADA" : "PENDIENTE");
  const cotVisibles = useMemo(() => {
    const q = normalizar(buscarCot.trim());
    return todas.filter((c) => {
      const est = c.aprobada ? "APROBADA" : c.lineas.some((l) => l.pedidoLineaId && lineasAprobadas.has(l.pedidoLineaId)) ? "DESCARTADA" : "PENDIENTE";
      if (filtro === "APROBADAS" && est !== "APROBADA") return false;
      if (filtro === "POR_APROBAR" && est === "APROBADA") return false;
      return !q || q.split(/\s+/).every((p) => normalizar(`${codigoCotizacion(c)} ${c.proveedor.nombre} ${c.lineas.map((l) => l.descripcion).join(" ")}`).includes(p));
    });
  }, [todas, filtro, buscarCot, lineasAprobadas]);

  return (
    <section className="mx-auto max-w-3xl space-y-5">
      <Link to="/pedidos-locales" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-primary)]">
        <ArrowLeft size={16} /> Pedidos locales
      </Link>
      <header>
        <h1 className="text-2xl font-bold">Cotizaciones</h1>
        <p className="text-sm text-[var(--color-on-surface-variant)]">Elige el proveedor y lo aprobado que quieres cotizar: se crea la cotización y la descargas en Excel o PDF formal con el logo para mandársela.</p>
      </header>

      <div className="space-y-3 rounded-2xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-4">
        <FiltroEmpresa valor={empresa} onChange={(v) => { setEmpresa(v ?? "MARTE"); setMarcadas(new Set()); }} />
        {sugeridos.length > 0 ? (
          <div className="space-y-1.5">
            <p className="text-sm font-semibold">Proveedores de lo aprobado que aún no se cotiza</p>
            <div className="flex flex-wrap gap-2">
              {sugeridos.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setProveedor({ id: s.id, nombre: s.nombre })}
                  className={`rounded-xl border px-3 py-2 text-left text-sm ${proveedor?.id === s.id ? "border-[var(--color-primary)] bg-[color-mix(in_srgb,var(--color-primary)_12%,transparent)] font-bold" : "border-[var(--color-outline-variant)] hover:border-[var(--color-primary)]"}`}
                >
                  <span className="block font-semibold leading-snug">{s.nombre}</span>
                  <span className="block text-xs text-[var(--color-on-surface-variant)]">
                    {s.pendientes} {s.pendientes === 1 ? "cosa por cotizar" : "cosas por cotizar"}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <ElegirProveedor valor={proveedor} onChange={setProveedor} />
        <label className="flex items-center gap-2 rounded-xl border border-[var(--color-outline-variant)] bg-[var(--color-surface-container)] px-3 py-2">
          <Search size={17} className="text-[var(--color-on-surface-variant)]" />
          <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar lo aprobado: producto, área, quién pidió o proveedor" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
        </label>

        {porComprar.isLoading ? <p className="text-sm text-[var(--color-on-surface-variant)]">Cargando…</p> : null}
        {porComprar.isError ? <p className="text-sm text-[var(--color-error)]">{mensajeDeError(porComprar.error, "No se pudo cargar lo aprobado.")}</p> : null}
        {!porComprar.isLoading && visibles.length === 0 ? <p className="text-sm text-[var(--color-on-surface-variant)]">No hay cosas aprobadas por comprar.</p> : null}

        {visibles.length > 1 ? (
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-[var(--color-on-surface-variant)]">
              {visibles.length} {visibles.length === 1 ? "cosa" : "cosas"} por cotizar · {marcadas.size} marcadas
            </span>
            <span className="flex gap-3 font-semibold text-[var(--color-primary)]">
              <button type="button" onClick={() => setMarcadas((a) => new Set([...a, ...visibles.map((l) => l.id)]))}>Marcar todo lo que se ve</button>
              <button type="button" onClick={() => setMarcadas(new Set())}>Quitar marcas</button>
            </span>
          </div>
        ) : null}
        <div className="max-h-[32rem] space-y-3 overflow-y-auto pr-1">
          {porPedido.map((g) => {
            const todas = g.lineas.every((l) => marcadas.has(l.id));
            return (
              <section key={g.pedido.id} className="rounded-xl border border-[var(--color-border-soft)]">
                <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 border-b border-[var(--color-border-soft)] bg-[var(--color-surface-container)] px-3 py-1.5 text-xs">
                  <span className="min-w-0 break-words">
                    <b className="text-sm">Pedido {g.pedido.codigo}</b> · {g.pedido.area.nombre} · {g.pedido.solicitante.nombre}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setMarcadas((a) => {
                        const n = new Set(a);
                        for (const l of g.lineas) {
                          if (todas) n.delete(l.id);
                          else n.add(l.id);
                        }
                        return n;
                      })
                    }
                    className="shrink-0 font-semibold text-[var(--color-primary)]"
                  >
                    {todas ? "Quitar todo el pedido" : "Marcar todo el pedido"}
                  </button>
                </header>
                <ul className="grid gap-1.5 p-2 sm:grid-cols-2">
                  {g.lineas.map((l) => (
                    <li key={l.id}>
                      <label className={`flex h-full cursor-pointer items-start gap-2 rounded-lg border px-2 py-1.5 text-sm ${marcadas.has(l.id) ? "border-[var(--color-primary)] bg-[color-mix(in_srgb,var(--color-primary)_8%,transparent)]" : "border-[var(--color-border-soft)]"}`}>
                        <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0" checked={marcadas.has(l.id)} onChange={() => alternar(l.id)} />
                        <span className="min-w-0 flex-1 leading-snug">
                          <span className="block break-words font-semibold">{l.descripcion}</span>
                          <span className="block text-xs text-[var(--color-on-surface-variant)]">
                            <b className="text-[var(--color-on-surface)]">{cantidadTexto(l.libre)}</b> {l.unidad}
                            {l.proveedor ? ` · ${l.proveedor.nombre}` : ""}
                          </span>
                          {(l.proveedorSugerido || l.precioSugerido) ? <span className="block text-xs font-semibold text-[var(--color-tertiary)]">Pidió con: {l.proveedorSugerido ?? "—"}{l.precioSugerido ? ` · Bs ${l.precioSugerido} c/u` : ""}</span> : null}
                          {l.cotizada.length > 0 ? (
                            <span className="mt-0.5 inline-block rounded bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] px-1 text-[11px] font-semibold">
                              Cotizada {l.cotizada.map((c) => `COT-${String(c.numero).padStart(4, "0")}`).join(", ")}
                            </span>
                          ) : null}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={500} placeholder="Nota para el proveedor (opcional)" className="w-full rounded-xl border border-[var(--color-outline-variant)] bg-[var(--color-surface-container)] px-3 py-2 text-sm" />
        <button
          type="button"
          onClick={() => void generar()}
          disabled={generando || marcadas.size === 0 || !proveedor}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--color-primary)] px-6 py-3.5 text-base font-bold text-[var(--color-on-primary)] shadow-lg disabled:opacity-40"
        >
          <FileText size={20} />
          {generando ? "Preparando…" : !proveedor ? "Elige el proveedor" : marcadas.size === 0 ? "Marca lo que quieres cotizar" : `Crear cotización (${marcadas.size})`}
        </button>
      </div>

      <div className="space-y-3">
        <h2 className="flex items-center gap-2 font-bold">
          <FileText size={18} /> Cotizaciones hechas
          {todas.length > 0 ? <span className="text-sm font-normal text-[var(--color-on-surface-variant)]">({todas.length})</span> : null}
        </h2>
        <p className="text-xs text-[var(--color-on-surface-variant)]">
          Puedes mandar la misma cotización a varios proveedores. Cuando decidas cuál conviene, apruébala: solo la aprobada pasa a la solicitud de pago.
        </p>
        {todas.length > 4 ? (
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex min-w-48 flex-1 items-center gap-2 rounded-xl border border-[var(--color-outline-variant)] bg-[var(--color-surface-container)] px-3 py-2">
              <Search size={16} className="text-[var(--color-on-surface-variant)]" />
              <input value={buscarCot} onChange={(e) => { setBuscarCot(e.target.value); setVerHasta(8); }} placeholder="Buscar por número, proveedor o producto" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
            </label>
            {(["TODAS", "POR_APROBAR", "APROBADAS"] as const).map((f) => (
              <button key={f} type="button" onClick={() => { setFiltro(f); setVerHasta(8); }} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${filtro === f ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]" : "border-[var(--color-outline-variant)]"}`}>
                {f === "TODAS" ? "Todas" : f === "POR_APROBAR" ? "Por aprobar" : "Aprobadas"}
              </button>
            ))}
          </div>
        ) : null}
        {historial.isLoading ? <p className="text-sm text-[var(--color-on-surface-variant)]">Cargando…</p> : null}
        {todas.length === 0 && !historial.isLoading ? <p className="text-sm text-[var(--color-on-surface-variant)]">Todavía no hay cotizaciones.</p> : null}
        {todas.length > 0 && cotVisibles.length === 0 ? <p className="text-sm text-[var(--color-on-surface-variant)]">Ninguna cotización coincide.</p> : null}
        <div className="grid items-start gap-2 sm:grid-cols-2">
        {cotVisibles.slice(0, verHasta).map((c: Cotizacion) => {
          const est = estadoDe(c);
          const ocupado = trabajando === c.id;
          return (
            <article key={c.id} className={`space-y-2 rounded-xl border p-3 ${est === "APROBADA" ? "border-[var(--color-success)] bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)]" : "border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)]"}`}>
              <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
                <div className="min-w-0 flex-1">
                  <p className="break-words font-semibold">
                    {codigoCotizacion(c)} · {c.proveedor.nombre}
                  </p>
                  <p className="text-xs text-[var(--color-on-surface-variant)]">
                    {c.lineas.length} {c.lineas.length === 1 ? "cosa" : "cosas"} · {c.creadoPor.nombre} · {cuando(c.creadoEn)}
                  </p>
                  {c.lineas.some((l) => l.precioUnit != null) ? (
                    <p className="text-xs font-semibold">
                      Total Bs {c.lineas.reduce((a, l) => a + (l.precioUnit ?? 0) * l.cantidad, 0).toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      {c.lineas.some((l) => l.precioUnit == null) ? " (faltan precios)" : ""}
                    </p>
                  ) : null}
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${est === "APROBADA" ? "bg-[var(--color-success)] text-white" : est === "DESCARTADA" ? "bg-[var(--color-surface-container-high)] text-[var(--color-on-surface-variant)]" : "bg-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]"}`}
                >
                  {est === "APROBADA" ? "Aprobada" : est === "DESCARTADA" ? "Otra fue aprobada" : "Por aprobar"}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => setPreciosDe(c)} className="flex items-center gap-1.5 rounded-xl border border-[var(--color-primary)] px-3 py-1.5 text-sm font-semibold text-[var(--color-primary)]">
                  <FileUp size={15} /> {c.lineas.some((l) => l.precioUnit != null) ? "Ver precios" : "Cargar precios"}
                </button>
                <button type="button" onClick={() => descargarCotizacionExcel(c)} className="flex items-center gap-1.5 rounded-xl border border-[var(--color-outline-variant)] px-3 py-1.5 text-sm font-semibold hover:border-[var(--color-primary)]">
                  <FileDown size={15} /> Excel
                </button>
                <button type="button" onClick={() => descargarCotizacionPdf(c)} className="flex items-center gap-1.5 rounded-xl border border-[var(--color-outline-variant)] px-3 py-1.5 text-sm font-semibold hover:border-[var(--color-primary)]">
                  <FileDown size={15} /> PDF
                </button>
                {puedeAprobar && est === "PENDIENTE" ? (
                  <button type="button" disabled={ocupado} onClick={() => void accion(c.id, "aprobar", `${codigoCotizacion(c)} aprobada: ya se puede armar la solicitud de pago con ella.`)} className="flex items-center gap-1.5 rounded-xl bg-[var(--color-success)] px-3 py-1.5 text-sm font-bold text-white disabled:opacity-50">
                    <CheckCircle2 size={15} /> Aprobar esta
                  </button>
                ) : null}
                {puedeAprobar && est === "APROBADA" ? (
                  <button type="button" disabled={ocupado} onClick={() => void accion(c.id, "quitar", `Se quitó la aprobación de ${codigoCotizacion(c)}.`)} className="flex items-center gap-1.5 rounded-xl border border-[var(--color-outline-variant)] px-3 py-1.5 text-sm font-semibold disabled:opacity-50">
                    <Undo2 size={15} /> Quitar aprobación
                  </button>
                ) : null}
                {puedeEliminar ? (
                  confirmando === c.id ? (
                    <span className="flex items-center gap-1.5">
                      <button type="button" disabled={ocupado} onClick={() => void accion(c.id, "eliminar", `${codigoCotizacion(c)} eliminada.`)} className="rounded-xl bg-[var(--color-error)] px-3 py-1.5 text-sm font-bold text-white disabled:opacity-50">
                        Sí, eliminar
                      </button>
                      <button type="button" onClick={() => setConfirmando(null)} className="rounded-xl border border-[var(--color-outline-variant)] px-3 py-1.5 text-sm font-semibold">
                        No
                      </button>
                    </span>
                  ) : (
                    <button type="button" onClick={() => setConfirmando(c.id)} className="flex items-center gap-1.5 rounded-xl border border-[var(--color-outline-variant)] px-3 py-1.5 text-sm font-semibold text-[var(--color-error)] hover:border-[var(--color-error)]">
                      <Trash2 size={15} /> Eliminar
                    </button>
                  )
                ) : null}
              </div>
            </article>
          );
        })}
        </div>
        {cotVisibles.length > verHasta ? (
          <button type="button" onClick={() => setVerHasta((n) => n + 10)} className="w-full rounded-xl border border-[var(--color-outline-variant)] py-2 text-sm font-semibold hover:border-[var(--color-primary)]">
            Ver más ({cotVisibles.length - verHasta} restantes)
          </button>
        ) : null}
      </div>
      {preciosDe ? <PreciosCotizacionModal cotizacion={preciosDe} onClose={() => setPreciosDe(null)} onGuardado={() => void qc.invalidateQueries({ queryKey: ["pedidos-locales"] })} /> : null}
    </section>
  );
}
