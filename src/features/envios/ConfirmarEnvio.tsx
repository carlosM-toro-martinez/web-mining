// Ventana para confirmar un envío: cantidades, otras cosas y quién lo lleva.
import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useAccionEnvio, useSugerirProductos } from "@/features/envios/api";
import { campo, hoy, numeroDe } from "@/features/envios/comun";
import { mensajeDeError } from "@/shared/api/core/apiError";
import { Modal } from "@/shared/ui/Modal";
import { useToast } from "@/shared/ui/toast/ToastProvider";

export interface Marcada {
  pedidoLineaId: string;
  descripcion: string;
  unidad: string;
  pedido: string;
  falta: number;
  cantidad: string;
}

interface Otra {
  clave: number;
  productoId: number | null;
  descripcion: string;
  unidad: string;
  cantidad: string;
}

const nuevaOtra = (): Otra => ({ clave: Date.now() + Math.random(), productoId: null, descripcion: "", unidad: "UNIDAD", cantidad: "" });

export function ConfirmarEnvio({ marcadas, conOtra, onClose, onEnviado }: { marcadas: Marcada[]; conOtra: boolean; onClose: () => void; onEnviado: () => void }) {
  const { showError, showSuccess } = useToast();
  const accion = useAccionEnvio();
  const [clienteId] = useState(() => crypto.randomUUID?.() ?? `envio-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  const [filas, setFilas] = useState(marcadas);
  const [otras, setOtras] = useState<Otra[]>(() => (conOtra ? [nuevaOtra()] : []));
  const [fecha, setFecha] = useState(hoy());
  const [chofer, setChofer] = useState("");
  const [placa, setPlaca] = useState("");
  const [nota, setNota] = useState("");

  const cambiarOtra = (clave: number, datos: Partial<Otra>) => setOtras((antes) => antes.map((o) => (o.clave === clave ? { ...o, ...datos } : o)));

  const problema =
    filas.length + otras.length === 0
      ? "No hay nada para enviar."
      : filas.some((f) => !(numeroDe(f.cantidad) > 0))
        ? "Revisa las cantidades."
        : filas.some((f) => numeroDe(f.cantidad) > f.falta)
          ? "Hay más de lo que se pidió: lo que sobra agrégalo como otra cosa."
          : otras.some((o) => !o.descripcion.trim() || !(numeroDe(o.cantidad) > 0))
            ? "Completa las otras cosas (qué es y cuánto)."
            : chofer.trim().length < 2
              ? "Escribe quién lo lleva."
              : null;

  const guardar = async () => {
    try {
      await accion.mutateAsync({
        accion: "",
        body: {
          clienteId,
          fecha,
          chofer: chofer.trim(),
          placa: placa.trim() || null,
          nota: nota.trim() || null,
          lineas: [
            ...filas.map((f) => ({ pedidoLineaId: f.pedidoLineaId, cantidad: numeroDe(f.cantidad) })),
            ...otras.map((o) => ({ productoId: o.productoId, descripcion: o.descripcion.trim(), unidad: o.unidad.trim() || "UNIDAD", cantidad: numeroDe(o.cantidad) }))
          ]
        }
      });
      showSuccess("Envío confirmado.");
      onEnviado();
    } catch (e) {
      showError(mensajeDeError(e, "No se pudo guardar el envío."));
    }
  };

  return (
    <Modal titulo="Confirmar envío" descripcion="Revisa lo que sale y quién lo lleva." onClose={onClose} anchoClassName="max-w-lg">
      <div className="space-y-4">
        {filas.map((f) => (
          <div key={f.pedidoLineaId} className="flex items-center gap-2">
            <p className="min-w-0 flex-1 text-sm">
              <span className="block font-semibold">{f.descripcion}</span>
              <span className="text-xs text-[var(--color-on-surface-variant)]">
                Pedido {f.pedido} · falta mandar {f.falta} {f.unidad}
              </span>
            </p>
            <input
              inputMode="decimal"
              aria-label={`Cantidad de ${f.descripcion}`}
              className={`${campo} !w-20 text-center font-bold`}
              value={f.cantidad}
              onChange={(e) => setFilas(filas.map((x) => (x.pedidoLineaId === f.pedidoLineaId ? { ...x, cantidad: e.target.value } : x)))}
            />
            <button type="button" aria-label={`Quitar ${f.descripcion}`} onClick={() => setFilas(filas.filter((x) => x.pedidoLineaId !== f.pedidoLineaId))} className="p-1 text-[var(--color-error)]">
              <Trash2 size={18} />
            </button>
          </div>
        ))}

        {otras.map((o) => (
          <OtraCosa key={o.clave} otra={o} onCambiar={(d) => cambiarOtra(o.clave, d)} onQuitar={() => setOtras(otras.filter((x) => x.clave !== o.clave))} />
        ))}
        <button type="button" onClick={() => setOtras([...otras, nuevaOtra()])} className="flex items-center gap-1.5 text-sm font-semibold text-[var(--color-primary)]">
          <Plus size={16} /> Agregar otra cosa que no está en los pedidos
        </button>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs">
            ¿Qué día sale?
            <input type="date" className={campo} max={hoy()} value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </label>
          <label className="block text-xs">
            ¿Quién lo lleva?
            <input className={campo} placeholder="Nombre del chofer" value={chofer} onChange={(e) => setChofer(e.target.value)} />
          </label>
          <label className="block text-xs">
            Placa (opcional)
            <input className={campo} value={placa} onChange={(e) => setPlaca(e.target.value)} />
          </label>
          <label className="block text-xs">
            Nota (opcional)
            <input className={campo} value={nota} onChange={(e) => setNota(e.target.value)} />
          </label>
        </div>

        {problema ? <p className="text-sm text-[var(--color-warning)]">{problema}</p> : null}
        <button
          type="button"
          disabled={!!problema || accion.isPending}
          onClick={() => void guardar()}
          className="w-full rounded-2xl bg-[var(--color-primary)] px-5 py-3 text-lg font-bold text-[var(--color-on-primary)] disabled:opacity-40"
        >
          {accion.isPending ? "Guardando…" : "Confirmar envío"}
        </button>
      </div>
    </Modal>
  );
}

function OtraCosa({ otra, onCambiar, onQuitar }: { otra: Otra; onCambiar: (d: Partial<Otra>) => void; onQuitar: () => void }) {
  const [q, setQ] = useState("");
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setQ(otra.descripcion.trim()), 250);
    return () => window.clearTimeout(t);
  }, [otra.descripcion]);
  const sugeridos = useSugerirProductos(abierto ? q : "");

  return (
    <div className="space-y-2 rounded-xl border border-dashed border-[var(--color-border-soft)] p-3">
      <div className="flex items-center gap-2">
        <input
          className={campo}
          placeholder="¿Qué otra cosa mandas?"
          value={otra.descripcion}
          onChange={(e) => {
            setAbierto(true);
            onCambiar({ descripcion: e.target.value, productoId: null });
          }}
        />
        <button type="button" aria-label="Quitar" onClick={onQuitar} className="p-1 text-[var(--color-error)]">
          <Trash2 size={18} />
        </button>
      </div>
      {abierto && q.length >= 2 && (sugeridos.data?.length ?? 0) > 0 ? (
        <ul className="max-h-40 overflow-y-auto rounded-lg border border-[var(--color-border-soft)]">
          {sugeridos.data!.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="block w-full px-3 py-2 text-left text-sm hover:bg-[var(--color-surface-container-high)]"
                onClick={() => {
                  onCambiar({ productoId: p.id, descripcion: p.nombre, unidad: p.unidad });
                  setAbierto(false);
                }}
              >
                {p.nombre}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <input inputMode="decimal" className={campo} placeholder="Cantidad" aria-label="Cantidad de la otra cosa" value={otra.cantidad} onChange={(e) => onCambiar({ cantidad: e.target.value })} />
        <input className={campo} placeholder="Unidad" aria-label="Unidad" value={otra.unidad} onChange={(e) => onCambiar({ unidad: e.target.value })} />
      </div>
    </div>
  );
}
