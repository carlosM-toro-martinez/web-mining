import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, NotebookPen } from "lucide-react";
import { z } from "zod";
import { usePermisos } from "@/features/auth/hooks/usePermisos";
import { ApiError } from "@/shared/api/core/apiError";
import { getRequest, postRequest } from "@/shared/api/core/request";
import { SubrouteBackButton } from "@/shared/ui/SubrouteBackButton";
import { useToast } from "@/shared/ui/toast/ToastProvider";

const URL_BASE = "/api/bitacora-ajustes";

const listaSchema = z.object({
  success: z.boolean(),
  data: z.object({
    items: z.array(
      z.object({
        id: z.string(),
        fecha: z.string(),
        accion: z.string(),
        usuario: z.string().nullable(),
        datos: z.unknown()
      })
    ),
    meta: z.object({ page: z.number(), limit: z.number(), total: z.number(), totalPages: z.number() })
  })
});

const creadoSchema = z.object({ success: z.boolean(), data: z.object({ id: z.string() }) });

const inputClassName =
  "w-full rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-highest)] px-3 py-2.5 text-sm text-[var(--color-on-surface)] outline-none transition focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)]";

const formatFecha = (iso: string) =>
  new Intl.DateTimeFormat("es-BO", { dateStyle: "short", timeStyle: "short", timeZone: "America/La_Paz" }).format(new Date(iso));

function texto(datos: unknown, clave: string) {
  const valor = (datos as Record<string, unknown> | null)?.[clave];
  return typeof valor === "string" || typeof valor === "number" ? String(valor) : "";
}

export function BitacoraAjustesPage() {
  const now = new Date();
  const queryClient = useQueryClient();
  const { can } = usePermisos();
  const { showError, showSuccess } = useToast();
  const [tipo, setTipo] = useState<"registrados" | "todos">("registrados");
  const [page, setPage] = useState(1);
  const [anio, setAnio] = useState(String(now.getFullYear()));
  const [mes, setMes] = useState(String(now.getMonth() + 1));
  const [productoCodigo, setProductoCodigo] = useState("");
  const [motivo, setMotivo] = useState("");
  const [detalle, setDetalle] = useState("");

  const lista = useQuery({
    queryKey: ["bitacora-ajustes", tipo, page],
    queryFn: () => getRequest({ url: URL_BASE, config: { params: { tipo, page, limit: 20 } }, schema: listaSchema })
  });

  const registrar = useMutation({
    // Sin reintento automático: repetir el envío duplicaría el registro.
    retry: false,
    mutationFn: () =>
      postRequest({
        url: URL_BASE,
        body: {
          anio: Number(anio),
          mes: Number(mes),
          motivo,
          ...(productoCodigo.trim() ? { productoCodigo: productoCodigo.trim() } : {}),
          ...(detalle.trim() ? { detalle: detalle.trim() } : {})
        },
        schema: creadoSchema
      }),
    onSuccess: () => {
      showSuccess("Ajuste registrado en la bitácora.");
      setProductoCodigo("");
      setMotivo("");
      setDetalle("");
      setPage(1);
      void queryClient.invalidateQueries({ queryKey: ["bitacora-ajustes"] });
    },
    onError: (error) => showError(error instanceof ApiError ? error.message : "No se pudo registrar.")
  });

  const enviar = (event: FormEvent) => {
    event.preventDefault();
    registrar.mutate();
  };

  const items = lista.data?.data.items ?? [];
  const meta = lista.data?.data.meta;

  return (
    <div className="space-y-6">
      <SubrouteBackButton />
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-[var(--color-on-surface)]">
          <NotebookPen className="h-6 w-6 text-[var(--color-primary)]" /> Bitácora de ajustes
        </h1>
        <p className="mt-1 text-sm text-[var(--color-on-surface-variant)]">
          Qué se ajustó en el inventario, por qué y quién. Anotar aquí no cambia stock, saldos ni precios.
        </p>
      </header>

      {can("inventario.bitacora_ajustes", "registrar") && (
        <form onSubmit={enviar} className="grid gap-3 rounded-2xl border border-[var(--color-border-soft)] p-4 md:grid-cols-3">
          <label className="text-sm">
            Año
            <input className={inputClassName} type="number" min={2025} value={anio} onChange={(e) => setAnio(e.target.value)} required />
          </label>
          <label className="text-sm">
            Mes
            <input className={inputClassName} type="number" min={1} max={12} value={mes} onChange={(e) => setMes(e.target.value)} required />
          </label>
          <label className="text-sm">
            Código de producto (opcional)
            <input className={inputClassName} value={productoCodigo} onChange={(e) => setProductoCodigo(e.target.value)} placeholder="06-01-0002" />
          </label>
          <label className="text-sm md:col-span-3">
            Motivo
            <input className={inputClassName} value={motivo} onChange={(e) => setMotivo(e.target.value)} minLength={3} maxLength={200} required />
          </label>
          <label className="text-sm md:col-span-3">
            Detalle (opcional)
            <textarea className={inputClassName} rows={3} maxLength={2000} value={detalle} onChange={(e) => setDetalle(e.target.value)} />
          </label>
          <button
            type="submit"
            disabled={registrar.isPending}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--color-on-primary)] disabled:opacity-60"
          >
            {registrar.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Registrar
          </button>
        </form>
      )}

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={tipo === "todos"}
          onChange={(e) => {
            setTipo(e.target.checked ? "todos" : "registrados");
            setPage(1);
          }}
        />
        Incluir también las correcciones antiguas del sistema
      </label>

      {lista.isLoading && <p className="text-sm">Cargando...</p>}
      {lista.isError && <p className="text-sm text-[var(--color-error)]">No se pudo cargar la bitácora.</p>}
      {lista.isSuccess && items.length === 0 && <p className="text-sm">Todavía no hay ajustes registrados.</p>}

      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.id} className="rounded-2xl border border-[var(--color-border-soft)] p-4 text-sm">
            <p className="font-semibold text-[var(--color-on-surface)]">{texto(item.datos, "motivo") || item.accion}</p>
            <p className="text-[var(--color-on-surface-variant)]">
              {formatFecha(item.fecha)} · {texto(item.datos, "realizadoPor") || item.usuario || "Sin usuario"}
              {texto(item.datos, "mes") && ` · Período ${texto(item.datos, "mes")}/${texto(item.datos, "anio")}`}
              {texto(item.datos, "productoCodigo") && ` · ${texto(item.datos, "productoCodigo")}`}
            </p>
            {texto(item.datos, "detalle") && <p className="mt-2 whitespace-pre-wrap">{texto(item.datos, "detalle")}</p>}
            <details className="mt-2">
              <summary className="cursor-pointer text-[var(--color-primary)]">Ver datos del registro</summary>
              <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-[var(--color-surface-container-highest)] p-3 text-xs">
                {JSON.stringify(item.datos, null, 2)}
              </pre>
            </details>
          </li>
        ))}
      </ul>

      {meta && meta.totalPages > 1 && (
        <div className="flex items-center gap-3 text-sm">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border px-3 py-1.5 disabled:opacity-50">
            Anterior
          </button>
          <span>
            Página {meta.page} de {meta.totalPages}
          </span>
          <button type="button" disabled={page >= meta.totalPages} onClick={() => setPage(page + 1)} className="rounded-lg border px-3 py-1.5 disabled:opacity-50">
            Siguiente
          </button>
        </div>
      )}
    </div>
  );
}
