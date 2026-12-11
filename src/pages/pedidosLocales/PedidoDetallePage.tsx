import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Ban, Check, CheckCheck, FileDown, PencilLine, StickyNote, X, XCircle } from "lucide-react";
import { useAuth } from "@/features/auth/context/AuthContext";
import { pedidosApi, type LineaPedido } from "@/features/pedidosLocales/api";
import { useAccionPedido, useContextoPedidos, useDetallePedido } from "@/features/pedidosLocales/hooks";
import { MotivoSugerido, recordarMotivo } from "@/features/pedidosLocales/MotivoSugerido";
import { ElegirProveedor, type ProveedorElegido } from "@/features/pedidosLocales/ElegirProveedor";
import { descargarPedidoPdf } from "@/features/pedidosLocales/pdf";
import { CaminoPedido, Chip, InsigniaEmpresa, aspectoLinea, aspectoPedido, cantidadTexto, cuando, dia, fechaHora, numeroPedido } from "@/features/pedidosLocales/ui";
import { mensajeDeError } from "@/shared/api/core/apiError";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { useToast } from "@/shared/ui/toast/ToastProvider";

interface Decision {
  accion: "APROBAR" | "RECHAZAR";
  cantidad: string;
  motivo: string;
  proveedor?: ProveedorElegido | null;
}

export function PedidoDetallePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showError, showSuccess } = useToast();
  const contexto = useContextoPedidos();
  const detalle = useDetallePedido(id);
  const p = detalle.data;
  const puedeAprobar = Boolean(contexto.data?.puedeAprobar);

  const [decisiones, setDecisiones] = useState<Record<string, Decision>>({});
  const [confirmarCancelar, setConfirmarCancelar] = useState(false);
  const [aCerrar, setACerrar] = useState<LineaPedido | null>(null);
  const [motivoCierre, setMotivoCierre] = useState("");
  const [cerrarTodo, setCerrarTodo] = useState(false);

  const revisar = useAccionPedido((v: { id: string; lineas: Parameters<typeof pedidosApi.revisar>[1] }) => pedidosApi.revisar(v.id, v.lineas));
  const cancelar = useAccionPedido((pid: string) => pedidosApi.cancelar(pid));
  const cerrarPedido = useAccionPedido((v: { id: string; motivo: string }) => pedidosApi.cerrarPedido(v.id, v.motivo));
  const cerrar = useAccionPedido((v: { lineaId: string; motivo: string }) => pedidosApi.cerrarLinea(v.lineaId, v.motivo));

  const pendientes = useMemo(() => (p ? p.lineas.filter((l) => l.estado === "PENDIENTE") : []), [p]);
  const revisando = puedeAprobar && pendientes.length > 0 && p?.estado !== "CANCELADO";
  const decididas = Object.keys(decisiones).filter((k) => pendientes.some((l) => l.id === k));

  if (detalle.isLoading) return <p className="p-6 text-[var(--color-on-surface-variant)]">Cargando…</p>;
  if (detalle.isError || !p) {
    return (
      <section className="mx-auto max-w-xl space-y-3 p-4">
        <p className="text-[var(--color-error)]">{mensajeDeError(detalle.error, "No se pudo cargar el pedido.")}</p>
        <Link to="/pedidos-locales" className="font-semibold text-[var(--color-primary)]">
          Volver a los pedidos
        </Link>
      </section>
    );
  }

  const hayPorCerrar = puedeAprobar && p.estado !== "CANCELADO" && p.lineas.some((l) => l.estado === "APROBADA" && (l.seguimiento?.porComprar ?? 1) > 0);
  const aspecto = aspectoPedido(p);
  const esMio = p.solicitante.id === user?.id;

  const decidir = (l: LineaPedido, accion: Decision["accion"]) =>
    setDecisiones((d) => {
      if (d[l.id]?.accion === accion) {
        const { [l.id]: _quitar, ...resto } = d;
        return resto;
      }
      return { ...d, [l.id]: { accion, cantidad: d[l.id]?.cantidad ?? cantidadTexto(l.cantidad), motivo: "", proveedor: d[l.id]?.proveedor ?? null } };
    });

  const aprobarTodo = () =>
    setDecisiones(Object.fromEntries(pendientes.map((l) => [l.id, { accion: "APROBAR" as const, cantidad: cantidadTexto(l.cantidad), motivo: "" }])));

  const guardarRevision = async () => {
    const lineas = [];
    for (const l of pendientes) {
      const d = decisiones[l.id];
      if (!d) continue;
      if (d.accion === "APROBAR") {
        const cant = Number(d.cantidad.replace(",", "."));
        if (!(cant > 0)) return showError(`"${l.descripcion}": la cantidad aprobada debe ser mayor a cero.`);
        if (cant > l.cantidad) return showError(`"${l.descripcion}": no se puede aprobar más de lo pedido (${cantidadTexto(l.cantidad)}).`);
        const menos = cant < l.cantidad;
        lineas.push({ id: l.id, accion: "APROBAR" as const, cantidad: Math.round(cant * 100) / 100, proveedorId: d.proveedor?.id ?? null, ...(menos && d.motivo.trim() ? { motivo: d.motivo.trim() } : {}) });
      } else {
        if (d.motivo.trim().length < 3) return showError(`"${l.descripcion}": escribe por qué se rechaza.`);
        lineas.push({ id: l.id, accion: "RECHAZAR" as const, motivo: d.motivo.trim() });
      }
    }
    if (lineas.length === 0) return showError("Marca al menos una línea: aprobar o rechazar.");
    try {
      await revisar.mutateAsync({ id: p.id, lineas });
      for (const l of lineas) if (l.motivo) recordarMotivo(l.accion === "RECHAZAR" ? "RECHAZO" : "MENOS", l.motivo);
      setDecisiones({});
      showSuccess("Revisión guardada. Se le avisó a quien pidió.");
    } catch (error) {
      showError(mensajeDeError(error, "No se pudo guardar la revisión."));
    }
  };

  return (
    <section className={`mx-auto max-w-3xl space-y-5 ${revisando ? "pb-36" : ""}`}>
      <ConfirmDialog
        open={confirmarCancelar}
        title="¿Cancelar este pedido?"
        tone="danger"
        confirmLabel="Sí, cancelar"
        cancelLabel="No"
        isLoading={cancelar.isPending}
        onCancel={() => setConfirmarCancelar(false)}
        onConfirm={() =>
          cancelar.mutate(p.id, {
            onSuccess: () => {
              setConfirmarCancelar(false);
              showSuccess("Pedido cancelado.");
            },
            onError: (e) => showError(mensajeDeError(e, "No se pudo cancelar."))
          })
        }
      >
        Ya nadie lo revisará. Si después necesitas algo, haz un pedido nuevo.
      </ConfirmDialog>

      <ConfirmDialog
        open={cerrarTodo}
        title="¿Anular lo que falta comprar?"
        tone="danger"
        confirmLabel="Sí, anular"
        cancelLabel="No"
        confirmDisabled={motivoCierre.trim().length < 3}
        isLoading={cerrarPedido.isPending}
        onCancel={() => setCerrarTodo(false)}
        onConfirm={() =>
          cerrarPedido.mutate(
            { id: p.id, motivo: motivoCierre.trim() },
            {
              onSuccess: () => {
                recordarMotivo("CIERRE", motivoCierre);
                setCerrarTodo(false);
                showSuccess("Listo. Se le avisó a quien pidió.");
              },
              onError: (e) => showError(mensajeDeError(e, "No se pudo anular."))
            }
          )
        }
      >
        <p className="mb-2">
          Se anula todo lo aprobado que todavía no se compró. Lo que ya está en una solicitud de pago o ya se compró se queda. Esto no se puede deshacer.
          Escribe el motivo; quien pidió lo verá.
        </p>
        <MotivoSugerido tipo="CIERRE" value={motivoCierre} onChange={setMotivoCierre} autoFocus placeholder="Elige un motivo o escribe el tuyo" />
      </ConfirmDialog>

      <ConfirmDialog
        open={aCerrar != null}
        title="¿No se comprará?"
        tone="danger"
        confirmLabel="Sí, cerrar"
        confirmDisabled={motivoCierre.trim().length < 3}
        isLoading={cerrar.isPending}
        onCancel={() => setACerrar(null)}
        onConfirm={() =>
          aCerrar &&
          cerrar.mutate(
            { lineaId: aCerrar.id, motivo: motivoCierre.trim() },
            {
              onSuccess: () => {
                recordarMotivo("CIERRE", motivoCierre);
                setACerrar(null);
                showSuccess("Listo. Se le avisó a quien pidió.");
              },
              onError: (e) => showError(mensajeDeError(e, "No se pudo cerrar."))
            }
          )
        }
      >
        <p className="mb-2">
          «{aCerrar?.descripcion}» estaba aprobado. Escribe por qué al final no se comprará; quien pidió lo verá.
        </p>
        <MotivoSugerido tipo="CIERRE" value={motivoCierre} onChange={setMotivoCierre} autoFocus placeholder="Elige un motivo o escribe el tuyo" />
      </ConfirmDialog>

      <header className="flex items-start gap-3">
        <button type="button" onClick={() => navigate("/pedidos-locales")} className="rounded-full p-2 hover:bg-[var(--color-surface-container)]" aria-label="Volver">
          <ArrowLeft size={22} />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold">
            Pedido {numeroPedido(p.numero)} <InsigniaEmpresa empresa={p.empresa} />
          </h1>
          <p className="text-sm text-[var(--color-on-surface-variant)]">
            {p.area.nombre} · {p.solicitante.nombre}
          </p>
        </div>
        {hayPorCerrar ? (
          <button
            type="button"
            onClick={() => {
              setMotivoCierre("");
              setCerrarTodo(true);
            }}
            className="flex items-center gap-1.5 rounded-xl border border-[var(--color-error)]/50 px-3 py-2 text-sm font-semibold text-[var(--color-error)] hover:bg-[var(--color-surface-container)]"
          >
            <Ban size={16} /> Anular lo que falta
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => descargarPedidoPdf(p)}
          className="flex items-center gap-1.5 rounded-xl border border-[var(--color-outline-variant)] px-3 py-2 text-sm font-semibold hover:bg-[var(--color-surface-container)]"
        >
          <FileDown size={16} /> PDF
        </button>
      </header>

      <div className={`space-y-4 rounded-2xl p-4 ${aspecto.fondo}`}>
        <div className="flex flex-wrap items-center gap-3">
          <Chip aspecto={aspecto} grande />
          <span className="text-sm">{aspecto.ayuda}</span>
        </div>
        <CaminoPedido estado={p.estado} etapa={p.etapa} />
      </div>

      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <Dato titulo="Se hizo" valor={fechaHora(p.creadoEn)} />
        <Dato titulo="Llegó al sistema" valor={fechaHora(p.recibidoEn)} />
        <Dato titulo="Área" valor={p.area.nombre} />
        <Dato titulo="Pidió" valor={p.solicitante.nombre} />
      </dl>
      {p.nota ? <p className="flex items-start gap-2 rounded-xl bg-[var(--color-surface-container)] p-3 text-sm"><StickyNote size={16} className="mt-0.5 shrink-0" /> {p.nota}</p> : null}

      {esMio && p.editable ? (
        <div className="flex flex-wrap gap-3">
          <Link
            to={`/pedidos-locales/${p.id}/editar`}
            className="flex items-center gap-2 rounded-xl bg-[var(--color-surface-container-high)] px-4 py-2.5 font-semibold"
          >
            <PencilLine size={18} /> Corregir
          </Link>
          <button
            type="button"
            onClick={() => setConfirmarCancelar(true)}
            className="flex items-center gap-2 rounded-xl px-4 py-2.5 font-semibold text-[var(--color-error)] hover:bg-[var(--color-surface-container)]"
          >
            <XCircle size={18} /> Cancelar pedido
          </button>
          <p className="w-full text-xs text-[var(--color-on-surface-variant)]">Puedes corregirlo o cancelarlo hasta que lo empiecen a revisar.</p>
        </div>
      ) : null}

      {revisando ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-warning)] p-3">
          <span className="text-sm font-semibold">
            Revisa cada línea: <span className="text-[var(--color-success)]">✓ aprobar</span> o <span className="text-[var(--color-error)]">✗ rechazar</span>.
          </span>
          <button type="button" onClick={aprobarTodo} className="flex items-center gap-1.5 rounded-lg bg-[var(--color-success)] px-3 py-2 text-sm font-bold text-black">
            <CheckCheck size={16} /> Aprobar todo
          </button>
        </div>
      ) : null}

      <ol className="space-y-3">
        {p.lineas.map((l, i) => {
          const a = aspectoLinea(l);
          const d = decisiones[l.id];
          const enRevision = revisando && l.estado === "PENDIENTE";
          return (
            <li key={l.id} className="rounded-2xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-4">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-container-high)] text-sm font-bold">{i + 1}</span>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-semibold leading-snug">{l.descripcion}{l.esServicio ? <span className="ml-2 rounded bg-[var(--color-surface-container-highest)] px-1.5 py-0.5 align-middle text-[11px] font-bold uppercase tracking-wide text-[var(--color-on-surface-variant)]">Servicio</span> : null}</p>
                  <p className="text-sm">
                    <span className="text-lg font-bold">{cantidadTexto(l.cantidad)}</span> {l.unidad}
                    {l.producto ? <span className="text-xs text-[var(--color-on-surface-variant)]"> · {l.producto.codigo}</span> : null}
                  </p>
                  {!enRevision ? (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Chip aspecto={a} />
                      {l.estado === "APROBADA" && l.cantidadAprobada != null && l.cantidadAprobada < l.cantidad ? (
                        <span className="text-sm font-semibold text-[var(--color-success)]">
                          Se aprobó {cantidadTexto(l.cantidadAprobada)} de {cantidadTexto(l.cantidad)}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                  {l.estado === "APROBADA" && l.proveedor ? (
                    <p className="text-sm">
                      Se comprará a: <span className="font-semibold">{l.proveedor.nombre}</span>
                    </p>
                  ) : null}
                  {l.estado === "APROBADA" && l.seguimiento ? <SeguimientoLinea linea={l} /> : null}
                  {l.motivo ? <p className="text-sm text-[var(--color-on-surface-variant)]">Motivo: {l.motivo}</p> : null}
                  {l.revisadoPor && l.revisadoAt && !enRevision ? (
                    <p className="text-xs text-[var(--color-on-surface-variant)]">
                      {l.revisadoPor.nombre} · {cuando(l.revisadoAt)}
                    </p>
                  ) : null}
                  {puedeAprobar && l.estado === "APROBADA" && (l.seguimiento?.porComprar ?? 1) > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMotivoCierre("");
                        setACerrar(l);
                      }}
                      className="flex items-center gap-1 pt-1 text-xs font-semibold text-[var(--color-on-surface-variant)] hover:text-[var(--color-error)]"
                    >
                      <Ban size={13} /> No se comprará
                    </button>
                  ) : null}
                </div>
              </div>

              {enRevision ? (
                <div className="mt-3 space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => decidir(l, "APROBAR")}
                      className={`flex items-center justify-center gap-2 rounded-xl border-2 py-3 font-bold transition ${
                        d?.accion === "APROBAR"
                          ? "border-[var(--color-success)] bg-[var(--color-success)] text-black"
                          : "border-[var(--color-success)] text-[var(--color-success)]"
                      }`}
                    >
                      <Check size={20} /> Aprobar
                    </button>
                    <button
                      type="button"
                      onClick={() => decidir(l, "RECHAZAR")}
                      className={`flex items-center justify-center gap-2 rounded-xl border-2 py-3 font-bold transition ${
                        d?.accion === "RECHAZAR"
                          ? "border-[var(--color-error)] bg-[var(--color-error)] text-white"
                          : "border-[var(--color-error)] text-[var(--color-error)]"
                      }`}
                    >
                      <X size={20} /> Rechazar
                    </button>
                  </div>
                  {d?.accion === "APROBAR" ? (
                    <label className="flex flex-wrap items-center gap-2 text-sm">
                      Cantidad que apruebas (pidieron {cantidadTexto(l.cantidad)})
                      <input
                        inputMode="decimal"
                        value={d.cantidad}
                        onChange={(e) => setDecisiones((x) => ({ ...x, [l.id]: { ...d, cantidad: e.target.value } }))}
                        className="w-24 rounded-lg border border-[var(--color-outline-variant)] bg-[var(--color-surface-container)] px-2 py-1.5 text-center font-bold"
                      />
                      {l.unidad}
                    </label>
                  ) : null}
                  {d?.accion === "APROBAR" && Number(d.cantidad.replace(",", ".")) > 0 && Number(d.cantidad.replace(",", ".")) < l.cantidad ? (
                    <div className="space-y-1">
                      <span className="text-sm">Aprobarás menos de lo pedido. ¿Por qué? <span className="text-[var(--color-on-surface-variant)]">(opcional, lo verá quien pidió)</span></span>
                      <MotivoSugerido tipo="MENOS" value={d.motivo} onChange={(t) => setDecisiones((x) => ({ ...x, [l.id]: { ...d, motivo: t } }))} />
                    </div>
                  ) : null}
                  {d?.accion === "APROBAR" ? (
                    <div className="space-y-1">
                      <ElegirProveedor
                        key={`${l.id}-${d.proveedor?.id ?? 0}`}
                        valor={d.proveedor ?? null}
                        onChange={(prov) => setDecisiones((x) => ({ ...x, [l.id]: { ...x[l.id]!, proveedor: prov } }))}
                      />
                      {d.proveedor && decisiones && Object.values(decisiones).some((o) => o.accion === "APROBAR" && o.proveedor?.id !== d.proveedor?.id) ? (
                        <button
                          type="button"
                          onClick={() =>
                            setDecisiones((x) =>
                              Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v.accion === "APROBAR" ? { ...v, proveedor: d.proveedor ?? null } : v]))
                            )
                          }
                          className="text-xs font-semibold text-[var(--color-primary)]"
                        >
                          Usar «{d.proveedor.nombre}» para todo lo que apruebo
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                  {d?.accion === "RECHAZAR" ? (
                    <MotivoSugerido
                      tipo="RECHAZO"
                      value={d.motivo}
                      error
                      onChange={(t) => setDecisiones((x) => ({ ...x, [l.id]: { ...d, motivo: t } }))}
                      placeholder="¿Por qué se rechaza? Elige uno o escribe el tuyo (lo verá quien pidió)"
                    />
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>

      {revisando ? (
        <div className="fixed inset-x-0 bottom-0 z-[35] border-t border-[var(--color-border-soft)] bg-[var(--color-surface)] px-4 py-3 lg:left-20">
          <div className="mx-auto max-w-3xl">
            <button
              type="button"
              onClick={() => void guardarRevision()}
              disabled={revisar.isPending || decididas.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--color-primary)] px-6 py-4 text-lg font-bold text-[var(--color-on-primary)] shadow-lg disabled:opacity-40"
            >
              <CheckCheck size={22} />
              {revisar.isPending
                ? "Guardando…"
                : decididas.length === 0
                  ? "Marca aprobar o rechazar"
                  : `Guardar revisión (${decididas.length} de ${pendientes.length})`}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="rounded-xl bg-[var(--color-surface-container-low)] p-3">
      <dt className="text-xs text-[var(--color-on-surface-variant)]">{titulo}</dt>
      <dd className="font-semibold">{valor}</dd>
    </div>
  );
}

// Dónde está lo aprobado de una línea, en frases cortas
function SeguimientoLinea({ linea }: { linea: LineaPedido }) {
  const s = linea.seguimiento;
  if (!s) return null;
  const aprobada = linea.cantidadAprobada ?? 0;
  const u = linea.unidad;
  const frases: { texto: string; fuerte?: boolean }[] = [];
  for (const sol of s.solicitudes) {
    const docs = sol.documentos.length ? ` (factura/cotización ${sol.documentos.join(", ")})` : "";
    frases.push({ texto: `En solicitud de pago N° ${sol.numero}${docs}${sol.estado === "PAGADA" ? " · pagada" : " · falta pagar"}` });
  }
  if (s.enCompra > 0 && s.porComprar > 0) frases.push({ texto: `Falta comprar ${cantidadTexto(s.porComprar)} ${u}` });
  if (s.recibido > 0) {
    const cuandoLlego = s.ultimaLlegada ? ` · ${dia(s.ultimaLlegada)}` : "";
    frases.push({ texto: `Llegó a almacén ${cantidadTexto(s.recibido)} de ${cantidadTexto(aprobada)} ${u}${cuandoLlego}`, fuerte: s.recibido > s.recogido });
  }
  if (s.recogido > 0) frases.push({ texto: `Ya recogido: ${cantidadTexto(s.recogido)} ${u}` });
  if (frases.length === 0) return null;
  return (
    <ul className="space-y-0.5 pt-1 text-sm">
      {frases.map((f) => (
        <li key={f.texto} className={f.fuerte ? "font-semibold text-[var(--color-warning)]" : "text-[var(--color-on-surface-variant)]"}>
          • {f.texto}
        </li>
      ))}
    </ul>
  );
}
