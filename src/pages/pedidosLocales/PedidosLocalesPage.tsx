import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertTriangle, ChevronRight, ClipboardList, CloudOff, FileText, Filter, Hourglass, PencilLine, Plus, RefreshCw, Search, Trash2, X } from "lucide-react";
import { useAuth } from "@/features/auth/context/AuthContext";
import type { EmpresaPedido, Pedido, Vista } from "@/features/pedidosLocales/api";
import { useCatalogoPedidos, useContextoPedidos, useListaPedidos } from "@/features/pedidosLocales/hooks";
import { leerGuardado, enviarPendientesAhora, quitarDeCola, useColaPedidos, useEnLinea, type PedidoEnCola } from "@/features/pedidosLocales/offline";
import { ASPECTO_PEDIDO, Chip, FiltroEmpresa, InsigniaEmpresa, aspectoLinea, aspectoPedido, cantidadTexto, cuando, type Aspecto } from "@/features/pedidosLocales/ui";
import { mensajeDeError } from "@/shared/api/core/apiError";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { useToast } from "@/shared/ui/toast/ToastProvider";

export function PedidosLocalesPage() {
  const { user } = useAuth();
  const contexto = useContextoPedidos();
  const c = contexto.data;
  const [params, setParams] = useSearchParams();
  const enLinea = useEnLinea();
  const cola = useColaPedidos(user?.id ?? null);
  const navigate = useNavigate();
  const { showError, showSuccess } = useToast();
  const [hayBorrador, setHayBorrador] = useState(false);
  const [aBorrar, setABorrar] = useState<PedidoEnCola | null>(null);

  const vistas = useMemo(() => {
    const v: { clave: Vista; etiqueta: string }[] = [];
    if ((c?.areas.length ?? 0) > 0) v.push({ clave: "mios", etiqueta: "Mis pedidos" });
    if (c?.puedeAprobar) v.push({ clave: "por_aprobar", etiqueta: "Por aprobar" });
    if (c?.puedeVerTodo) v.push({ clave: "todos", etiqueta: "Todos" });
    if (v.length === 0) v.push({ clave: "mios", etiqueta: "Mis pedidos" });
    return v;
  }, [c]);

  const pedida = params.get("vista") as Vista | null;
  const vista: Vista = vistas.some((v) => v.clave === pedida) ? pedida! : vistas[0].clave;

  const [q, setQ] = useState("");
  const [areaId, setAreaId] = useState<number | undefined>();
  const [empresa, setEmpresa] = useState<EmpresaPedido | undefined>();
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [verFiltros, setVerFiltros] = useState(false);
  const [qDiferida, setQDiferida] = useState("");
  useEffect(() => {
    const t = window.setTimeout(() => setQDiferida(q.trim()), 300);
    return () => window.clearTimeout(t);
  }, [q]);

  const lista = useListaPedidos({ vista, q: qDiferida || undefined, areaId, empresa, desde: desde || undefined, hasta: hasta || undefined }, Boolean(c?.puedeUsar));
  const porAprobar = useListaPedidos({ vista: "por_aprobar", empresa }, Boolean(c?.puedeAprobar));
  // Con solo abrir el módulo con internet, el catálogo ya queda en el teléfono para pedir sin señal
  useCatalogoPedidos(Boolean(c?.puedeUsar));

  useEffect(() => {
    void leerGuardado(`borrador:${user?.id ?? 0}`).then((g) => setHayBorrador(Boolean(g)));
  }, [user?.id]);

  const enviarAhora = async () => {
    const r = await enviarPendientesAhora();
    if (r.enviados.length) showSuccess(r.enviados.length === 1 ? "Pedido enviado." : `${r.enviados.length} pedidos enviados.`);
    else if (r.sinSenal) showError("Todavía no hay internet. Se enviará solo cuando vuelva.");
  };


  if (contexto.isLoading) return <p className="p-6 text-[var(--color-on-surface-variant)]">Cargando…</p>;
  if (contexto.isError) return <p className="p-6 text-[var(--color-error)]">{mensajeDeError(contexto.error, "No se pudo cargar.")}</p>;

  const puedePedir = (c?.areas.length ?? 0) > 0;
  const pedidos = lista.data ?? [];
  const filtrosActivos = Boolean(desde || hasta);

  // Áreas para filtrar a la vista: en «Por aprobar» solo las que tienen algo esperando (con su cantidad)
  const pendientesPorArea = new Map<number, number>();
  for (const p of porAprobar.data ?? []) pendientesPorArea.set(p.area.id, (pendientesPorArea.get(p.area.id) ?? 0) + 1);
  const areasFiltro = (c?.areas ?? []).filter((a) => vista !== "por_aprobar" || pendientesPorArea.has(a.id) || a.id === areaId);
  const mostrarAreas = vista !== "mios" && (c?.areas.length ?? 0) > 1;

  return (
    <section className="mx-auto max-w-3xl space-y-5">
      <ConfirmDialog
        open={aBorrar != null}
        title="¿Borrar este pedido?"
        tone="danger"
        confirmLabel="Sí, borrar"
        onCancel={() => setABorrar(null)}
        onConfirm={() => {
          if (aBorrar) void quitarDeCola(aBorrar.clienteId);
          setABorrar(null);
        }}
      >
        Todavía no se envió, así que nadie lo verá. Esto no se puede deshacer.
      </ConfirmDialog>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Pedidos locales</h1>
          <p className="text-sm text-[var(--color-on-surface-variant)]">Pide lo que necesita tu área y sigue en qué está.</p>
        </div>
        {c?.puedeCotizar || c?.puedeAprobar ? (
          <Link
            to="/pedidos-locales/cotizaciones"
            className="flex items-center gap-2 rounded-2xl border-2 border-[var(--color-primary)] px-4 py-3 text-base font-bold text-[var(--color-primary)]"
          >
            <FileText size={20} /> Cotizaciones
          </Link>
        ) : null}
        {puedePedir ? (
          <Link
            to="/pedidos-locales/nuevo"
            className="flex items-center gap-2 rounded-2xl bg-[var(--color-primary)] px-5 py-3 text-base font-bold text-[var(--color-on-primary)] shadow-lg"
          >
            <Plus size={22} /> Nuevo pedido
          </Link>
        ) : null}
      </header>

      {hayBorrador && puedePedir ? (
        <Link
          to="/pedidos-locales/nuevo"
          className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-[var(--color-tertiary)] px-4 py-3 text-[var(--color-tertiary)]"
        >
          <PencilLine size={20} />
          <span className="flex-1 font-semibold">Tienes un pedido a medio hacer. Toca para seguir.</span>
          <ChevronRight size={20} />
        </Link>
      ) : null}

      {vistas.length > 1 ? (
        <nav className="flex gap-2 overflow-x-auto">
          {vistas.map((v) => {
            const activa = v.clave === vista;
            const n = v.clave === "por_aprobar" ? (porAprobar.data?.length ?? 0) : 0;
            return (
              <button
                key={v.clave}
                type="button"
                onClick={() => {
                  setAreaId(undefined);
                  setParams({ vista: v.clave }, { replace: true });
                }}
                className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
                  activa ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]" : "bg-[var(--color-surface-container)] hover:bg-[var(--color-surface-container-high)]"
                }`}
              >
                {v.etiqueta}
                {n > 0 ? <span className="rounded-full bg-[var(--color-warning)] px-2 text-xs text-black">{n}</span> : null}
              </button>
            );
          })}
        </nav>
      ) : null}

      {/* Filtros: empresa y área en una sola fila (el área es una lista, no una fila de botones) */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <FiltroEmpresa valor={empresa} onChange={setEmpresa} conTodas />
        {mostrarAreas ? (
          <label className="flex items-center gap-2 text-sm font-semibold text-[var(--color-on-surface-variant)]">
            Área
            <select
              value={areaId ?? ""}
              onChange={(e) => setAreaId(e.target.value ? Number(e.target.value) : undefined)}
              aria-label="Filtrar por área"
              className={`rounded-xl border px-3 py-2 text-sm font-semibold outline-none focus:border-[var(--color-primary)] ${
                areaId != null
                  ? "border-[var(--color-primary)] bg-[color-mix(in_srgb,var(--color-primary)_10%,transparent)] text-[var(--color-primary)]"
                  : "border-[var(--color-outline-variant)] bg-[var(--color-surface-container-lowest)] text-[var(--color-on-surface)]"
              }`}
            >
              <option value="">Todas las áreas</option>
              {areasFiltro.map((a) => {
                const n = vista === "por_aprobar" ? pendientesPorArea.get(a.id) : undefined;
                return (
                  <option key={a.id} value={a.id}>
                    {a.nombre}
                    {n ? ` (${n} por aprobar)` : ""}
                  </option>
                );
              })}
            </select>
          </label>
        ) : null}
      </div>

      {/* Lo que todavía está en el teléfono */}
      {vista === "mios" && cola.length > 0 ? (
        <div className="space-y-3 rounded-2xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-bold">
              <CloudOff size={18} /> En tu teléfono, sin enviar ({cola.length})
            </h2>
            <button type="button" onClick={() => void enviarAhora()} className="flex items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-[var(--color-on-primary)]">
              <RefreshCw size={16} /> {enLinea ? "Enviar ahora" : "Probar y enviar"}
            </button>
          </div>
          {cola.map((item) => (
            <article key={item.clienteId} className="rounded-xl bg-[var(--color-surface-container)] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <Chip aspecto={ASPECTO_PEDIDO.POR_ENVIAR} />
                  <InsigniaEmpresa empresa={item.payload.empresa ?? "MARTE"} />
                </span>
                <span className="text-xs text-[var(--color-on-surface-variant)]">
                  {item.areaNombre} · {cuando(item.payload.creadoEn)}
                </span>
              </div>
              <p className="mt-2 text-sm">{resumenTexto(item.payload.lineas.map((l) => l.descripcion))}</p>
              {item.error ? (
                <div className="mt-2 flex items-start gap-2 rounded-lg bg-[color-mix(in_srgb,var(--color-error)_14%,transparent)] p-2 text-sm text-[var(--color-error)]">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                  <span>No se pudo enviar: {item.error}</span>
                </div>
              ) : null}
              <div className="mt-2 flex gap-4 text-sm font-semibold">
                <button type="button" onClick={() => navigate(`/pedidos-locales/nuevo?local=${item.clienteId}`)} className="flex items-center gap-1 text-[var(--color-primary)]">
                  <PencilLine size={15} /> Corregir
                </button>
                <button type="button" onClick={() => setABorrar(item)} className="flex items-center gap-1 text-[var(--color-error)]">
                  <Trash2 size={15} /> Borrar
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : null}

      {/* Buscar y filtrar */}
      <div className="space-y-2">
        <div className="flex gap-2">
          <label className="flex flex-1 items-center gap-2 rounded-xl border border-[var(--color-outline-variant)] bg-[var(--color-surface-container-low)] px-3 py-2">
            <Search size={18} className="text-[var(--color-on-surface-variant)]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar: qué se pidió, quién o el número" className="min-w-0 flex-1 bg-transparent outline-none" />
            {q ? (
              <button type="button" onClick={() => setQ("")} aria-label="Borrar">
                <X size={16} />
              </button>
            ) : null}
          </label>
          <button
            type="button"
            onClick={() => setVerFiltros((v) => !v)}
            className={`flex items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold ${
              filtrosActivos ? "border-[var(--color-primary)] text-[var(--color-primary)]" : "border-[var(--color-outline-variant)]"
            }`}
          >
            <Filter size={16} /> Filtros
          </button>
        </div>
        {verFiltros ? (
          <div className="flex flex-wrap items-end gap-3 rounded-xl bg-[var(--color-surface-container-low)] p-3 text-sm">
            <label className="space-y-1">
              <span className="block text-xs text-[var(--color-on-surface-variant)]">Desde</span>
              <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="rounded-lg border border-[var(--color-outline-variant)] bg-[var(--color-surface-container)] px-2 py-1" />
            </label>
            <label className="space-y-1">
              <span className="block text-xs text-[var(--color-on-surface-variant)]">Hasta</span>
              <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="rounded-lg border border-[var(--color-outline-variant)] bg-[var(--color-surface-container)] px-2 py-1" />
            </label>
            {filtrosActivos ? (
              <button type="button" onClick={() => { setDesde(""); setHasta(""); }} className="font-semibold text-[var(--color-primary)]">
                Quitar filtros
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {lista.isLoading ? (
        <p className="text-[var(--color-on-surface-variant)]">Cargando…</p>
      ) : lista.isError ? (
        <div className="flex items-center gap-2 rounded-xl bg-[var(--color-surface-container)] p-4 text-sm">
          <CloudOff size={18} />
          {enLinea ? mensajeDeError(lista.error, "No se pudo cargar la lista.") : "Sin internet: no se puede ver la lista ahora. Lo que guardaste en el teléfono sí está arriba."}
        </div>
      ) : pedidos.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-[var(--color-outline-variant)] px-6 py-10 text-center text-[var(--color-on-surface-variant)]">
          {vista === "por_aprobar" ? <Hourglass size={40} /> : <ClipboardList size={40} />}
          <p className="font-semibold text-[var(--color-on-surface)]">
            {vista === "por_aprobar" ? "No hay nada por aprobar." : qDiferida || filtrosActivos ? "No se encontró nada con esa búsqueda." : "Todavía no hay pedidos."}
          </p>
          {vista === "mios" && puedePedir && !qDiferida && !filtrosActivos ? <p className="text-sm">Toca «Nuevo pedido» para hacer el primero.</p> : null}
        </div>
      ) : (
        <ul className="space-y-3">
          {pedidos.map((p) => (
            <li key={p.id}>
              <TarjetaPedido pedido={p} mostrarQuien={vista !== "mios" || p.solicitante.id !== user?.id} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function resumenTexto(descripciones: string[]) {
  const primeras = descripciones.slice(0, 3).join(" · ");
  return descripciones.length > 3 ? `${primeras} y ${descripciones.length - 3} más` : primeras;
}

function TarjetaPedido({ pedido: p, mostrarQuien }: { pedido: Pedido; mostrarQuien: boolean }) {
  const aspecto = aspectoPedido(p);
  // Cuántas líneas hay en cada situación (aprobado, en camino, para recoger…)
  const grupos = new Map<string, { a: Aspecto; n: number }>();
  for (const l of p.lineas) {
    const a = aspectoLinea(l);
    grupos.set(a.etiqueta, { a, n: (grupos.get(a.etiqueta)?.n ?? 0) + 1 });
  }
  const conteo = [...grupos.values()];
  return (
    <Link
      to={`/pedidos-locales/${p.id}`}
      className="block rounded-2xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-4 shadow-sm transition hover:border-[var(--color-primary)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Chip aspecto={aspecto} />
        <span className="text-xs text-[var(--color-on-surface-variant)]">{cuando(p.creadoEn)}</span>
      </div>
      <p className="mt-2 font-semibold">
        {p.codigo} · {p.area.nombre} <InsigniaEmpresa empresa={p.empresa} />
        {mostrarQuien ? <span className="font-normal text-[var(--color-on-surface-variant)]"> · {p.solicitante.nombre}</span> : null}
      </p>
      <p className="mt-1 text-sm text-[var(--color-on-surface-variant)]">
        {resumenTexto(p.lineas.map((l) => `${cantidadTexto(l.cantidad)} ${l.unidad} ${l.descripcion}`))}
      </p>
      {p.estado !== "CANCELADO" && conteo.length > 1 ? (
        <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold">
          {conteo.map(({ a, n }) => {
            const Icono = a.icono;
            return (
              <span key={a.etiqueta} className={`flex items-center gap-1 ${a.color}`}>
                <Icono size={14} /> {n} {a.etiqueta.toLowerCase()}
              </span>
            );
          })}
        </div>
      ) : null}
    </Link>
  );
}
