import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, FileDown, FileText, Search } from "lucide-react";
import { pedidosApi, type Cotizacion } from "@/features/pedidosLocales/api";
import { ElegirProveedor, type ProveedorElegido } from "@/features/pedidosLocales/ElegirProveedor";
import { codigoCotizacion, descargarCotizacionPdf } from "@/features/pedidosLocales/cotizacionPdf";
import { descargarCotizacionExcel } from "@/features/pedidosLocales/cotizacionExcel";
import { cantidadTexto, cuando, numeroPedido } from "@/features/pedidosLocales/ui";
import { mensajeDeError } from "@/shared/api/core/apiError";
import { useToast } from "@/shared/ui/toast/ToastProvider";

const yaCotizadaA = (l: { cotizada: { proveedorId: number }[] }, proveedorId: number) => l.cotizada.some((c) => c.proveedorId === proveedorId);
const normalizar = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function CotizacionesPage() {
  const qc = useQueryClient();
  const { showError, showSuccess } = useToast();
  const porComprar = useQuery({ queryKey: ["pedidos-locales", "por-comprar", "cotizar"], queryFn: () => pedidosApi.porComprar(), staleTime: 0, retry: false });
  const historial = useQuery({ queryKey: ["pedidos-locales", "cotizaciones"], queryFn: () => pedidosApi.cotizaciones(), retry: false });
  const [proveedor, setProveedor] = useState<ProveedorElegido | null>(null);
  const [nota, setNota] = useState("");
  const [buscar, setBuscar] = useState("");
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const [generando, setGenerando] = useState(false);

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
    const lista = lineas.filter((l) => !q || q.split(/\s+/).every((p) => normalizar(`${l.descripcion} ${l.pedido.area.nombre} ${l.pedido.solicitante.nombre} ${l.proveedor?.nombre ?? ""} ${l.pedido.numero}`).includes(p)));
    return proveedor ? [...lista.filter((l) => l.proveedor?.id === proveedor.id), ...lista.filter((l) => l.proveedor?.id !== proveedor.id)] : lista;
  }, [lineas, buscar, proveedor]);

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
      descargarCotizacionExcel(cot);
      descargarCotizacionPdf(cot);
      showSuccess(`Cotización ${codigoCotizacion(cot)} lista. Se descargaron el Excel y el PDF.`);
      setMarcadas(new Set());
      setNota("");
      await Promise.all([qc.invalidateQueries({ queryKey: ["pedidos-locales"] }), qc.invalidateQueries({ queryKey: ["pedidosLocales"] })]);
    } catch (error) {
      showError(mensajeDeError(error, "No se pudo hacer la cotización."));
    } finally {
      setGenerando(false);
    }
  };

  return (
    <section className="mx-auto max-w-3xl space-y-5">
      <Link to="/pedidos-locales" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-primary)]">
        <ArrowLeft size={16} /> Pedidos locales
      </Link>
      <header>
        <h1 className="text-2xl font-bold">Cotizaciones</h1>
        <p className="text-sm text-[var(--color-on-surface-variant)]">Elige el proveedor y lo aprobado que quieres cotizar: se arma un PDF formal con el logo para mandárselo.</p>
      </header>

      <div className="space-y-3 rounded-2xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-4">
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

        <ul className="space-y-1.5">
          {visibles.map((l) => (
            <li key={l.id}>
              <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${marcadas.has(l.id) ? "border-[var(--color-primary)] bg-[color-mix(in_srgb,var(--color-primary)_8%,transparent)]" : "border-[var(--color-border-soft)]"}`}>
                <input type="checkbox" className="mt-1 h-4 w-4" checked={marcadas.has(l.id)} onChange={() => alternar(l.id)} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold leading-snug">{l.descripcion}</span>
                  <span className="block text-sm">
                    <b>{cantidadTexto(l.libre)}</b> {l.unidad}
                    {l.comprado > 0 ? <span className="text-xs text-[var(--color-on-surface-variant)]"> (ya se compró {cantidadTexto(l.comprado)})</span> : null}
                  </span>
                  <span className="block text-xs text-[var(--color-on-surface-variant)]">
                    Pedido {numeroPedido(l.pedido.numero)} · {l.pedido.area.nombre} · {l.pedido.solicitante.nombre}
                    {l.proveedor ? ` · Comprar a: ${l.proveedor.nombre}` : ""}
                  </span>
                  {l.cotizada.length > 0 ? (
                    <span className="mt-0.5 inline-block rounded-md bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] px-1.5 py-0.5 text-xs font-semibold">
                      Ya cotizada: {l.cotizada.map((c) => `COT-${String(c.numero).padStart(4, "0")}/${c.anio}`).join(", ")}
                    </span>
                  ) : null}
                </span>
              </label>
            </li>
          ))}
        </ul>

        <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={500} placeholder="Nota para el proveedor (opcional)" className="w-full rounded-xl border border-[var(--color-outline-variant)] bg-[var(--color-surface-container)] px-3 py-2 text-sm" />
        <button
          type="button"
          onClick={() => void generar()}
          disabled={generando || marcadas.size === 0 || !proveedor}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--color-primary)] px-6 py-3.5 text-base font-bold text-[var(--color-on-primary)] shadow-lg disabled:opacity-40"
        >
          <FileDown size={20} />
          {generando ? "Preparando…" : !proveedor ? "Elige el proveedor" : marcadas.size === 0 ? "Marca lo que quieres cotizar" : `Hacer cotización en Excel y PDF (${marcadas.size})`}
        </button>
      </div>

      <div className="space-y-2">
        <h2 className="flex items-center gap-2 font-bold">
          <FileText size={18} /> Cotizaciones hechas
        </h2>
        {historial.isLoading ? <p className="text-sm text-[var(--color-on-surface-variant)]">Cargando…</p> : null}
        {(historial.data ?? []).length === 0 && !historial.isLoading ? <p className="text-sm text-[var(--color-on-surface-variant)]">Todavía no hay cotizaciones.</p> : null}
        {(historial.data ?? []).map((c: Cotizacion) => (
          <article key={c.id} className="flex items-center gap-3 rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {codigoCotizacion(c)} · {c.proveedor.nombre}
              </p>
              <p className="text-xs text-[var(--color-on-surface-variant)]">
                {c.lineas.length} {c.lineas.length === 1 ? "cosa" : "cosas"} · {c.creadoPor.nombre} · {cuando(c.creadoEn)}
              </p>
            </div>
            <div className="flex shrink-0 gap-1.5">
              <button type="button" onClick={() => descargarCotizacionExcel(c)} className="flex items-center gap-1.5 rounded-xl border border-[var(--color-outline-variant)] px-3 py-2 text-sm font-semibold hover:border-[var(--color-primary)]">
                <FileDown size={16} /> Excel
              </button>
              <button type="button" onClick={() => descargarCotizacionPdf(c)} className="flex items-center gap-1.5 rounded-xl border border-[var(--color-outline-variant)] px-3 py-2 text-sm font-semibold hover:border-[var(--color-primary)]">
                <FileDown size={16} /> PDF
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
