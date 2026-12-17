// Envíos al campamento (en prueba): quien manda los pedidos confirma qué sale,
// almacén confirma lo que llegó y se ve en qué va cada pedido. Sin precios.
import { useState } from "react";
import { FileDown, PackageCheck, Plus, Search, Truck } from "lucide-react";
import { usePermisos } from "@/features/auth/hooks/usePermisos";
import { useAccionEnvio, useResumenEnvios, type Envio, type LineaPedidoEnvio, type PedidoEnvio } from "@/features/envios/api";
import { ConfirmarEnvio, type Marcada } from "@/features/envios/ConfirmarEnvio";
import { campo, numeroDe } from "@/features/envios/comun";
import { descargarNotaRemision } from "@/features/envios/notaRemision";
import { mensajeDeError } from "@/shared/api/core/apiError";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { Modal } from "@/shared/ui/Modal";
import { useToast } from "@/shared/ui/toast/ToastProvider";

type Pestana = "porEnviar" | "enCamino" | "llego" | "todos";

const fechaCorta = (f: string) => f.slice(0, 10).split("-").reverse().join("/");
const tarjeta = "rounded-2xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-4";
const suave = "text-[var(--color-on-surface-variant)]";
const principal = "flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--color-primary)] px-5 py-3 font-bold text-[var(--color-on-primary)]";

const PASOS: Record<LineaPedidoEnvio["paso"], { texto: string; color: string }> = {
  ESPERA_APROBACION: { texto: "Esperando aprobación", color: "var(--color-on-surface-variant)" },
  RECHAZADO: { texto: "Rechazado", color: "var(--color-error)" },
  NO_SE_COMPRA: { texto: "No se comprará", color: "var(--color-error)" },
  SERVICIO: { texto: "Servicio (no se envía)", color: "var(--color-on-surface-variant)" },
  POR_ENVIAR: { texto: "Falta enviar", color: "var(--color-warning)" },
  EN_CAMINO: { texto: "En camino", color: "var(--color-primary)" },
  LLEGO: { texto: "En almacén", color: "var(--color-success)" },
  RECOGIDO: { texto: "Recogido", color: "var(--color-success)" }
};

function detalle(l: LineaPedidoEnvio) {
  const partes = [
    l.proveedor,
    l.cotizacion ? `${l.cotizacion.codigo}${l.cotizacion.aprobada ? " (elegida)" : ""}` : null,
    ...l.pago.map((p) => `Solicitud de pago N° ${p.numero} ${p.pagada ? "pagada" : "sin pagar"}`)
  ];
  return partes.filter(Boolean).join(" · ");
}

export function EnviosPage() {
  const { can } = usePermisos();
  const resumen = useResumenEnvios();
  const puedeEnviar = can("pedidosLocales.envios", "enviar");
  const puedeRecibir = can("pedidosLocales.envios", "recibir");
  const [elegidaPestana, setPestana] = useState<Pestana | null>(null);
  // Quien solo recibe entra directo a lo que viene en camino
  const pestana = elegidaPestana ?? (puedeEnviar || !puedeRecibir ? "porEnviar" : "enCamino");
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [formulario, setFormulario] = useState<{ marcadas: Marcada[]; conOtra: boolean } | null>(null);
  const [q, setQ] = useState("");

  const pedidos = resumen.data?.pedidos ?? [];
  const envios = (resumen.data?.envios ?? []).filter((e) => !e.anulado);
  const enCamino = envios.filter((e) => !e.llegada);
  const llegados = envios.filter((e) => e.llegada);
  const porEnviar = pedidos
    .map((p) => ({ ...p, lineas: p.lineas.filter((l) => l.porEnviar > 0) }))
    .filter((p) => p.lineas.length > 0)
    .reverse();
  const disponibles = porEnviar.flatMap((p) => p.lineas.map((l) => ({ pedido: p.codigo, linea: l })));
  const elegidas = disponibles.filter((d) => marcadas.includes(d.linea.id));

  const abrir = (conOtra: boolean) =>
    setFormulario({
      conOtra,
      marcadas: elegidas.map(({ pedido, linea }) => ({
        pedidoLineaId: linea.id,
        descripcion: linea.descripcion,
        unidad: linea.unidad,
        pedido,
        falta: linea.porEnviar,
        cantidad: String(linea.porEnviar)
      }))
    });

  const pestanas: { clave: Pestana; texto: string; n?: number }[] = [
    { clave: "porEnviar", texto: "Por enviar", n: disponibles.length },
    { clave: "enCamino", texto: "En camino", n: enCamino.length },
    { clave: "llego", texto: "Llegó" },
    { clave: "todos", texto: "Todos los pedidos" }
  ];

  const texto = q.trim().toLowerCase();
  const filtrados = pedidos.filter(
    (p) => !texto || [p.codigo, p.area, p.solicitante, ...p.lineas.map((l) => `${l.descripcion} ${detalle(l)}`)].join(" ").toLowerCase().includes(texto)
  );

  const marcar = (ids: string[], si: boolean) => setMarcadas(si ? [...new Set([...marcadas, ...ids])] : marcadas.filter((x) => !ids.includes(x)));

  return (
    <section className="mx-auto max-w-3xl space-y-4">
      <header>
        <h1 className="text-2xl font-bold">Envíos al campamento</h1>
        <p className={`text-sm ${suave}`}>En prueba. No mueve el inventario.</p>
      </header>

      <nav className="flex flex-wrap gap-2">
        {pestanas.map((p) => (
          <button
            key={p.clave}
            type="button"
            onClick={() => setPestana(p.clave)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              pestana === p.clave ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]" : "bg-[var(--color-surface-container-high)]"
            }`}
          >
            {p.texto}
            {p.n ? ` (${p.n})` : ""}
          </button>
        ))}
      </nav>

      {resumen.isLoading ? <p className={suave}>Cargando…</p> : null}
      {resumen.isError ? <p className="text-[var(--color-error)]">{mensajeDeError(resumen.error, "No se pudo cargar.")}</p> : null}

      {pestana === "porEnviar" && resumen.data ? (
        <div className="space-y-3">
          {porEnviar.length === 0 ? (
            <p className={tarjeta}>No hay nada pendiente de enviar.</p>
          ) : puedeEnviar ? (
            <p className={`text-sm ${suave}`}>Marca lo que vas a mandar.</p>
          ) : null}
          {porEnviar.map((p) => (
            <article key={p.id} className={tarjeta}>
              <Cabecera pedido={p} />
              {puedeEnviar && p.lineas.length > 1 ? (
                <button
                  type="button"
                  onClick={() => marcar(p.lineas.map((l) => l.id), !p.lineas.every((l) => marcadas.includes(l.id)))}
                  className="mt-1 text-xs font-semibold text-[var(--color-primary)]"
                >
                  {p.lineas.every((l) => marcadas.includes(l.id)) ? "Quitar todo" : "Marcar todo"}
                </button>
              ) : null}
              {p.lineas.map((l) => (
                <label key={l.id} className="mt-3 flex items-start gap-3">
                  {puedeEnviar ? <input type="checkbox" className="mt-0.5 h-6 w-6 shrink-0" checked={marcadas.includes(l.id)} onChange={(e) => marcar([l.id], e.target.checked)} /> : null}
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">
                      {l.porEnviar} {l.unidad} · {l.descripcion}
                    </span>
                    {l.porEnviar < l.aprobada ? <span className="block text-xs text-[var(--color-warning)]">De {l.aprobada} aprobados</span> : null}
                    {detalle(l) ? <span className={`block text-xs ${suave}`}>{detalle(l)}</span> : null}
                  </span>
                </label>
              ))}
            </article>
          ))}
          {puedeEnviar ? (
            <div className="sticky bottom-3">
              {elegidas.length > 0 ? (
                <button type="button" onClick={() => abrir(false)} className={`${principal} shadow-lg`}>
                  <Truck size={20} /> Enviar lo marcado ({elegidas.length})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => abrir(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[var(--color-primary)] bg-[var(--color-surface-container-low)] px-5 py-3 font-bold text-[var(--color-primary)]"
                >
                  <Plus size={20} /> Enviar algo que no está aquí
                </button>
              )}
            </div>
          ) : null}
        </div>
      ) : null}

      {pestana === "enCamino" && resumen.data ? (
        <div className="space-y-3">
          {enCamino.length === 0 ? <p className={tarjeta}>No hay nada en camino.</p> : null}
          {enCamino.map((e) => (
            <TarjetaEnvio key={e.id} envio={e} puedeAnular={puedeEnviar} puedeRecibir={puedeRecibir} />
          ))}
        </div>
      ) : null}

      {pestana === "llego" && resumen.data ? (
        <div className="space-y-3">
          {llegados.length === 0 ? <p className={tarjeta}>Todavía no se confirmó ninguna llegada.</p> : null}
          {llegados.map((e) => (
            <TarjetaEnvio key={e.id} envio={e} puedeAnular={false} puedeRecibir={false} />
          ))}
        </div>
      ) : null}

      {pestana === "todos" && resumen.data ? (
        <div className="space-y-3">
          <div className="relative">
            <Search size={18} className={`pointer-events-none absolute left-3 top-3.5 ${suave}`} />
            <input className={`${campo} pl-10`} placeholder="Buscar producto, área, proveedor…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {filtrados.length === 0 ? <p className={tarjeta}>No se encontró ningún pedido.</p> : null}
          {filtrados.map((p) => (
            <article key={p.id} className={tarjeta}>
              <Cabecera pedido={p} />
              {p.lineas.map((l) => (
                <div key={l.id} className="mt-3 flex flex-wrap items-start justify-between gap-x-3 gap-y-1 border-t border-[var(--color-border-soft)] pt-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">
                      {l.aprobada || l.pedida} {l.unidad} · {l.descripcion}
                    </p>
                    {detalle(l) ? <p className={`text-xs ${suave}`}>{detalle(l)}</p> : null}
                    {l.enCamino > 0 || (l.llego > 0 && l.llego < l.aprobada) ? (
                      <p className={`text-xs ${suave}`}>
                        En camino {l.enCamino} · llegó {l.llego} · falta enviar {l.porEnviar}
                      </p>
                    ) : null}
                    {l.motivo ? <p className="text-xs text-[var(--color-error)]">{l.motivo}</p> : null}
                  </div>
                  <span className="shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-bold" style={{ color: PASOS[l.paso].color, borderColor: PASOS[l.paso].color }}>
                    {PASOS[l.paso].texto}
                  </span>
                </div>
              ))}
            </article>
          ))}
        </div>
      ) : null}

      {formulario ? (
        <ConfirmarEnvio
          marcadas={formulario.marcadas}
          conOtra={formulario.conOtra}
          onClose={() => setFormulario(null)}
          onEnviado={() => {
            setFormulario(null);
            setMarcadas([]);
            setPestana("enCamino");
          }}
        />
      ) : null}
    </section>
  );
}

function Cabecera({ pedido }: { pedido: PedidoEnvio }) {
  return (
    <header>
      <p className="font-bold">
        {pedido.area} · {pedido.solicitante}
      </p>
      <p className={`text-xs ${suave}`}>
        Pedido {pedido.codigo} · {fechaCorta(pedido.fecha)}
      </p>
      {pedido.paraQue ? <p className={`text-xs ${suave}`}>Para: {pedido.paraQue}</p> : null}
    </header>
  );
}

function TarjetaEnvio({ envio, puedeAnular, puedeRecibir }: { envio: Envio; puedeAnular: boolean; puedeRecibir: boolean }) {
  const { showError, showSuccess } = useToast();
  const accion = useAccionEnvio();
  const [anulando, setAnulando] = useState(false);
  const [recibiendo, setRecibiendo] = useState(false);
  const [cantidades, setCantidades] = useState<Record<string, string>>({});
  const [nota, setNota] = useState("");
  const valor = (id: string, mandado: number) => cantidades[id] ?? String(mandado);
  const validas = envio.lineas.every((l) => valor(l.id, l.cantidad).trim() !== "" && numeroDe(valor(l.id, l.cantidad)) >= 0);
  const conDiferencia = envio.lineas.some((l) => l.recibida != null && l.recibida !== l.cantidad);

  const ejecutar = async (cual: "llegada" | "anular", body: unknown, mensaje: string) => {
    try {
      await accion.mutateAsync({ accion: `/${envio.id}/${cual}`, body });
      showSuccess(mensaje);
      setRecibiendo(false);
    } catch (e) {
      showError(mensajeDeError(e, "No se pudo guardar."));
    }
  };

  return (
    <article className={tarjeta}>
      <p className="font-bold">
        Envío {envio.numero} · {envio.chofer}
        {envio.placa ? ` · ${envio.placa}` : ""}
      </p>
      <p className={`text-xs ${suave}`}>
        Salió el {fechaCorta(envio.fecha)} · lo registró {envio.enviadoPor}
        {envio.nota ? ` · ${envio.nota}` : ""}
      </p>
      {envio.llegada ? (
        <p className={`text-xs font-semibold ${conDiferencia ? "text-[var(--color-warning)]" : "text-[var(--color-success)]"}`}>
          {conDiferencia ? "Llegó con diferencias" : "Llegó completo"} · confirmó {envio.llegada.por}
          {envio.llegada.nota ? ` · ${envio.llegada.nota}` : ""}
        </p>
      ) : null}
      <ul className="mt-2 space-y-1">
        {envio.lineas.map((l) => (
          <li key={l.id} className="text-sm">
            <span className="font-semibold">
              {l.cantidad} {l.unidad}
            </span>{" "}
            · {l.descripcion} <span className={`text-xs ${suave}`}>({l.pedido ? `pedido ${l.pedido}` : "no estaba pedido"})</span>
            {l.recibida != null && l.recibida !== l.cantidad ? <span className="block text-xs text-[var(--color-warning)]">Llegaron {l.recibida}</span> : null}
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => descargarNotaRemision(envio)}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-[var(--color-primary)]"
      >
        <FileDown size={18} /> Nota de remisión (PDF)
      </button>
      {puedeRecibir ? (
        <button type="button" onClick={() => setRecibiendo(true)} className={`${principal} mt-3`}>
          <PackageCheck size={20} /> Confirmar llegada
        </button>
      ) : null}
      {puedeAnular ? (
        <button type="button" onClick={() => setAnulando(true)} className="mt-2 text-sm font-semibold text-[var(--color-error)]">
          Me equivoqué: anular envío
        </button>
      ) : null}

      {recibiendo ? (
        <Modal titulo={`Llegó el envío ${envio.numero}`} descripcion="Corrige solo lo que no coincida." onClose={() => setRecibiendo(false)} anchoClassName="max-w-md">
          <div className="space-y-3">
            {envio.lineas.map((l) => (
              <label key={l.id} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{l.descripcion}</span>
                  <span className={`text-xs ${suave}`}>
                    Se mandó {l.cantidad} {l.unidad}
                  </span>
                </span>
                <input
                  inputMode="decimal"
                  className={`${campo} !w-20 text-center font-bold`}
                  value={valor(l.id, l.cantidad)}
                  onChange={(e) => setCantidades({ ...cantidades, [l.id]: e.target.value })}
                />
              </label>
            ))}
            <input className={campo} placeholder="Nota (opcional): faltó, llegó roto…" value={nota} onChange={(e) => setNota(e.target.value)} />
            <button
              type="button"
              disabled={!validas || accion.isPending}
              onClick={() =>
                void ejecutar("llegada", { nota: nota.trim() || null, lineas: envio.lineas.map((l) => ({ id: l.id, cantidad: numeroDe(valor(l.id, l.cantidad)) })) }, "Llegada confirmada.")
              }
              className={`${principal} disabled:opacity-40`}
            >
              Confirmar lo que llegó
            </button>
          </div>
        </Modal>
      ) : null}
      <ConfirmDialog
        open={anulando}
        title={`¿Anular el envío ${envio.numero}?`}
        tone="danger"
        confirmLabel="Sí, anular"
        onCancel={() => setAnulando(false)}
        onConfirm={() => {
          setAnulando(false);
          void ejecutar("anular", {}, "Envío anulado.");
        }}
      >
        Lo que iba en este envío vuelve a «Por enviar».
      </ConfirmDialog>
    </article>
  );
}
