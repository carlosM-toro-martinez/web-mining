import { useEffect, useRef, useState } from "react";
import { Check, CornerUpLeft, MessageSquare, Send, ShieldCheck, Undo2, UserCheck } from "lucide-react";
import { normalizeApiError } from "@/shared/api/core/apiError";
import { Modal } from "@/shared/ui/Modal";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { useToast } from "@/shared/ui/toast/ToastProvider";
import {
  useComentarParteMutation,
  useEntregarParteMutation,
  useRevisarParteMutation
} from "@/features/tareas/hooks/useTareas";
import type { ParteDiario } from "@/features/tareas/model/tareas.schema";
import { PARTE_META, fechaCorta } from "@/features/tareas/lib/tareasUi";
import { pendientesParte, sincronizarParte } from "@/features/tareas/offline/parteOffline";
import { useAuth } from "@/features/auth/context/AuthContext";
import { inputTarea } from "@/features/tareas/components/TareaModal";

const card = "rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)]";

type Comentario = ParteDiario["comentarios"][number];

const TIPO_META: Record<Comentario["tipo"], { etiqueta: string; color: string }> = {
  COMENTARIO: { etiqueta: "", color: "var(--color-primary)" },
  ENTREGA: { etiqueta: "Entregó el parte", color: "var(--color-primary)" },
  DEVOLUCION: { etiqueta: "Devolvió el parte para corregir", color: "var(--color-warning)" },
  REVISION: { etiqueta: "Aprobó el parte", color: "var(--color-success)" }
};

function iniciales(nombre: string) {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

function hora(iso: string) {
  const d = new Date(iso);
  const dia = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
  return `${dia} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

// Zona de revisión del parte: estado, quién lo revisa, conversación y acciones.
export function PanelRevision({ parte, fecha, esPropio }: { parte: ParteDiario; fecha: string; esPropio: boolean }) {
  const { showError, showSuccess } = useToast();
  const comentar = useComentarParteMutation();
  const revisar = useRevisarParteMutation();
  const entregar = useEntregarParteMutation();
  const miId = useAuth().user?.id ?? null;
  const [texto, setTexto] = useState("");
  const [decision, setDecision] = useState<"revisar" | "devolver" | null>(null);
  const [confirmarEntrega, setConfirmarEntrega] = useState(false);
  const finHilo = useRef<HTMLDivElement>(null);

  const estado = parte.parte.estado;
  const meta = PARTE_META[estado];
  // La última decisión del revisor (las respuestas no la tapan)
  const ultimo = [...parte.comentarios].reverse().find((c) => c.tipo !== "COMENTARIO");
  const devuelto = estado === "BORRADOR" && ultimo?.tipo === "DEVOLUCION";

  useEffect(() => {
    finHilo.current?.scrollIntoView({ block: "nearest" });
  }, [parte.comentarios.length]);

  function enviarMensaje() {
    const limpio = texto.trim();
    if (!limpio) return;
    comentar.mutate(
      { fecha, userId: parte.usuario.id, texto: limpio },
      {
        onSuccess: () => setTexto(""),
        onError: (e) => showError(normalizeApiError(e).message || "No se pudo enviar el mensaje.")
      }
    );
  }

  const quien = parte.superiores.map((s) => s.nombre);

  return (
    <article className={`${card} overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border-soft)] px-5 py-4">
        <div>
          <h2 className="flex items-center gap-2 font-headline text-lg font-bold">
            <ShieldCheck size={18} className="text-[var(--color-primary)]" /> Entrega y revisión
          </h2>
          <p className="mt-0.5 text-xs text-[var(--color-on-surface-variant)]">
            {quien.length > 0
              ? `Lo revisa: ${quien.join(", ")}. Cualquiera de sus superiores también puede revisarlo.`
              : "Sin jefe asignado en el organigrama: el parte queda registrado como entregado y no espera revisión."}
          </p>
        </div>
        <Pasos estado={estado} />
      </div>

      {devuelto && ultimo ? (
        <div className="mx-5 mt-4 rounded-xl border border-[var(--color-warning)]/50 bg-[var(--color-warning)]/10 p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-[var(--color-warning)]">
            <Undo2 size={16} /> {parte.permisos.puedeEntregar ? "Tu parte fue devuelto para corregir" : "Parte devuelto para corregir"}
          </p>
          <p className="mt-1 text-sm">
            <strong>{ultimo.autorNombre}:</strong> {ultimo.texto}
          </p>
          {parte.permisos.puedeEntregar ? (
            <p className="mt-2 text-xs text-[var(--color-on-surface-variant)]">Haz las correcciones y vuelve a entregarlo cuando esté listo.</p>
          ) : null}
        </div>
      ) : null}

      {estado === "REVISADO" && parte.parte.revisadoPorNombre ? (
        <div className="mx-5 mt-4 flex items-center gap-2 rounded-xl border border-[var(--color-success)]/40 bg-[var(--color-success)]/10 px-4 py-3 text-sm">
          <UserCheck size={16} className="text-[var(--color-success)]" />
          Revisado por <strong>{parte.parte.revisadoPorNombre}</strong>
          {parte.parte.revisadoAt ? <span className="text-[var(--color-on-surface-variant)]">· {hora(parte.parte.revisadoAt)}</span> : null}
        </div>
      ) : null}

      {/* Conversación */}
      <div className="px-5 py-4">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
          <MessageSquare size={15} /> Mensajes
          <span className="rounded-full bg-[var(--color-surface-container-highest)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-on-surface-variant)]">{parte.comentarios.length}</span>
        </h3>
        {parte.comentarios.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[var(--color-outline-variant)] px-4 py-5 text-center text-xs text-[var(--color-on-surface-variant)]">
            Todavía no hay mensajes. Aquí aparecerán las observaciones de quien revise el parte y tus respuestas.
          </p>
        ) : (
          <ul className="max-h-[360px] space-y-3 overflow-y-auto pr-1">
            {parte.comentarios.map((c) => {
              const m = TIPO_META[c.tipo];
              return (
                <li key={c.id} className={`flex gap-2.5 ${c.esMio ? "flex-row-reverse" : ""}`}>
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
                    style={{ background: `color-mix(in srgb, ${m.color} 20%, transparent)`, color: m.color }}
                    title={c.autorNombre}
                  >
                    {iniciales(c.autorNombre)}
                  </span>
                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm ${c.esMio ? "rounded-tr-sm" : "rounded-tl-sm"}`}
                    style={{
                      background: `color-mix(in srgb, ${m.color} ${c.tipo === "COMENTARIO" ? 10 : 15}%, var(--color-surface-container-high))`,
                      border: c.tipo === "COMENTARIO" ? "1px solid transparent" : `1px solid color-mix(in srgb, ${m.color} 45%, transparent)`
                    }}
                  >
                    <p className="text-[11px] font-bold" style={{ color: m.color }}>
                      {c.esMio ? "Tú" : c.autorNombre}
                      {m.etiqueta ? ` · ${m.etiqueta}` : ""}
                      <span className="ml-2 font-normal text-[var(--color-on-surface-variant)]">{hora(c.createdAt)}</span>
                    </p>
                    <p className="mt-0.5 whitespace-pre-wrap break-words">{c.texto}</p>
                  </div>
                </li>
              );
            })}
            <div ref={finHilo} />
          </ul>
        )}

        {parte.permisos.puedeComentar ? (
          <div className="mt-3 flex items-end gap-2">
            <textarea
              rows={2}
              value={texto}
              maxLength={2000}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) enviarMensaje();
              }}
              placeholder={esPropio ? "Responde o aclara algo a quien revisa tu parte..." : `Escribe un mensaje para ${parte.usuario.nombre}...`}
              className={`${inputTarea} resize-none`}
            />
            <button
              type="button"
              onClick={enviarMensaje}
              disabled={comentar.isPending || !texto.trim()}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-[var(--color-on-primary)] hover:opacity-90 disabled:opacity-50"
            >
              <Send size={15} /> Enviar
            </button>
          </div>
        ) : null}
      </div>

      {/* Acciones */}
      {parte.permisos.puedeEntregar || parte.permisos.puedeRevisar || parte.permisos.puedeDevolver ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border-soft)] bg-[var(--color-surface-container)] px-5 py-4">
          <span className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold" style={{ background: `color-mix(in srgb, ${meta.color} 18%, transparent)`, color: meta.color }}>
            <span className="h-2 w-2 rounded-full" style={{ background: meta.color }} />
            {meta.label}
          </span>
          <div className="flex flex-wrap gap-2">
            {parte.permisos.puedeEntregar ? (
              <button type="button" onClick={() => setConfirmarEntrega(true)} className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-success)] px-4 py-2.5 text-sm font-bold text-white hover:opacity-90">
                <Send size={16} /> {devuelto ? "Volver a entregar" : "Entregar parte"}
              </button>
            ) : null}
            {parte.permisos.puedeDevolver ? (
              <button type="button" onClick={() => setDecision("devolver")} className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-warning)]/60 px-4 py-2.5 text-sm font-semibold text-[var(--color-warning)] hover:bg-[var(--color-warning)]/10">
                <CornerUpLeft size={16} /> Devolver para corregir
              </button>
            ) : null}
            {parte.permisos.puedeRevisar ? (
              <button type="button" onClick={() => setDecision("revisar")} className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-success)] px-4 py-2.5 text-sm font-bold text-white hover:opacity-90">
                <Check size={16} strokeWidth={3} /> Aprobar parte
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {decision ? (
        <DecisionModal
          tipo={decision}
          nombre={parte.usuario.nombre}
          fecha={fecha}
          enviando={revisar.isPending}
          onClose={() => setDecision(null)}
          onConfirmar={(comentario) =>
            revisar.mutate(
              { fecha, userId: parte.usuario.id, accion: decision, ...(comentario ? { comentario } : {}) },
              {
                onSuccess: () => {
                  setDecision(null);
                  showSuccess(decision === "revisar" ? "Parte aprobado. Se avisó a la persona." : "Parte devuelto. Se avisó a la persona con tu mensaje.");
                },
                onError: (e) => showError(normalizeApiError(e).message || "No se pudo completar la acción.")
              }
            )
          }
        />
      ) : null}

      <ConfirmDialog
        open={confirmarEntrega}
        title="Entregar parte"
        confirmLabel="Entregar"
        isLoading={entregar.isPending}
        onCancel={() => setConfirmarEntrega(false)}
        onConfirm={async () => {
          // Primero tiene que haber llegado todo lo anotado sin internet
          await sincronizarParte();
          if ((await pendientesParte(miId)) > 0) {
            setConfirmarEntrega(false);
            showError("Aún hay cambios de tu parte sin enviar (falta internet). Cuando se envíen, vuelve a entregarlo.");
            return;
          }
          entregar.mutate(fecha, {
            onSuccess: () => {
              setConfirmarEntrega(false);
              showSuccess("Parte entregado. Se avisó a quien lo revisa.");
            },
            onError: (e) => {
              setConfirmarEntrega(false);
              showError(normalizeApiError(e).message || "No se pudo entregar el parte.");
            }
          });
        }}
      >
        Al entregar, {quien.length > 0 ? <strong>{quien.join(", ")}</strong> : "tu jefe"} recibirá un aviso y lo verá como <strong>por revisar</strong>.
      </ConfirmDialog>
    </article>
  );
}

function DecisionModal({
  tipo,
  nombre,
  fecha,
  enviando,
  onClose,
  onConfirmar
}: {
  tipo: "revisar" | "devolver";
  nombre: string;
  fecha: string;
  enviando: boolean;
  onClose: () => void;
  onConfirmar: (comentario: string) => void;
}) {
  const [texto, setTexto] = useState("");
  const devolver = tipo === "devolver";
  const falta = devolver && texto.trim().length < 3;
  return (
    <Modal
      titulo={devolver ? "Devolver parte para corregir" : "Aprobar parte"}
      descripcion={`${nombre} · ${fechaCorta(fecha)}`}
      onClose={onClose}
      anchoClassName="max-w-lg"
    >
      <div className="mt-4 space-y-4">
        <label className="block text-sm">
          <span className="mb-1 block font-semibold">
            {devolver ? "¿Qué debe corregir?" : "Comentario"}{" "}
            {devolver ? <span className="text-[var(--color-error)]">*</span> : <span className="font-normal text-[var(--color-on-surface-variant)]">(opcional)</span>}
          </span>
          <textarea
            autoFocus
            rows={4}
            maxLength={2000}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={devolver ? "Ej.: Falta detallar el horario de la tarea de campo y la observación de seguridad." : "Ej.: Buen trabajo, gracias por el detalle."}
            className={inputTarea}
          />
        </label>
        <p className="text-xs text-[var(--color-on-surface-variant)]">
          {devolver
            ? `${nombre} recibirá una notificación con tu mensaje y el parte volverá a borrador para que lo corrija.`
            : `${nombre} recibirá una notificación indicando que su parte fue aprobado.`}
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-[var(--color-border-soft)] px-4 py-2 text-sm font-semibold hover:bg-[var(--color-surface-container-highest)]">
            Cancelar
          </button>
          <button
            type="button"
            disabled={enviando || falta}
            onClick={() => onConfirmar(texto.trim())}
            className={`rounded-lg px-5 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50 ${devolver ? "bg-[var(--color-warning)] !text-black" : "bg-[var(--color-success)]"}`}
          >
            {enviando ? "Enviando..." : devolver ? "Devolver parte" : "Aprobar parte"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function Pasos({ estado }: { estado: ParteDiario["parte"]["estado"] }) {
  const pasos = [
    { id: "BORRADOR", label: "Llenando" },
    { id: "ENTREGADO", label: "Entregado" },
    { id: "REVISADO", label: "Revisado" }
  ] as const;
  const actual = pasos.findIndex((p) => p.id === estado);
  return (
    <ol className="flex items-center gap-2 text-sm">
      {pasos.map((p, i) => (
        <li key={p.id} className="flex items-center gap-2">
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
              i <= actual ? "bg-[var(--color-success)] text-white" : "bg-[var(--color-surface-container-highest)] text-[var(--color-on-surface-variant)]"
            }`}
          >
            {i < actual || (i === actual && i === 2) ? <Check size={14} strokeWidth={3} /> : i + 1}
          </span>
          <span className={i === actual ? "font-bold" : "text-[var(--color-on-surface-variant)]"}>{p.label}</span>
          {i < pasos.length - 1 ? <span className="mx-1 h-px w-8 bg-[var(--color-outline-variant)]" /> : null}
        </li>
      ))}
    </ol>
  );
}
