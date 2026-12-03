import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Search, Link2 } from "lucide-react";
import { usePermisos } from "@/features/auth/hooks/usePermisos";
import {
  useAplicarObviosMutation,
  useConciliacionQuery,
  useCrearProveedorMutation,
  useCrearSinParecidoMutation,
  useVincularProveedorMutation
} from "@/features/facturasElectronicas/hooks/useFacturasElectronicas";
import type { FilaConciliacion, ProveedorLite } from "@/features/facturasElectronicas/model/facturasElectronicas.schema";
import { ProveedorFormModal } from "@/features/proveedores/ui/ProveedorFormModal";
import { formatBs } from "@/features/solicitudesPago/lib/etiquetas";
import { mensajeDeError } from "@/shared/api/core/apiError";
import { queryKeys } from "@/shared/lib/queryKeys";
import { useToast } from "@/shared/ui/toast/ToastProvider";

const inputClassName =
  "rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-highest)] px-3 py-2 text-sm text-[var(--color-on-surface)] outline-none focus:border-[var(--color-primary)]";
const botonSecundario =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--color-outline-variant)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-on-surface-variant)] transition hover:border-[var(--color-primary)] hover:text-[var(--color-on-surface)] disabled:opacity-50";
const botonPrimario =
  "inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--color-on-primary)] hover:opacity-90 disabled:opacity-50";

type Filtro = "TODOS" | "LIGADO" | "REVISAR" | "SIN_PROVEEDOR" | "SIN_FACTURAS";

const ETIQUETA: Record<FilaConciliacion["estado"], { texto: string; clase: string }> = {
  LIGADO: { texto: "Ligado", clase: "bg-emerald-500/15 text-emerald-600" },
  POR_CONFIRMAR: { texto: "Por confirmar", clase: "bg-amber-500/15 text-amber-600" },
  CONFLICTO: { texto: "Revisar: otro NIT", clase: "bg-red-500/15 text-red-500" },
  SIN_PROVEEDOR: { texto: "Sin proveedor", clase: "bg-slate-500/15 text-[var(--color-on-surface-variant)]" }
};

const MOTIVO: Record<string, string> = { MISMO_NIT: "mismo NIT", MISMO_NOMBRE: "mismo nombre", PARECIDO: "nombres parecidos" };

export function ProveedoresPanel() {
  const { can } = usePermisos();
  const { showError, showSuccess } = useToast();
  const queryClient = useQueryClient();
  const consulta = useConciliacionQuery();
  const vincular = useVincularProveedorMutation();
  const crear = useCrearProveedorMutation();
  const crearTodos = useCrearSinParecidoMutation();
  const aplicar = useAplicarObviosMutation();
  const [filtro, setFiltro] = useState<Filtro>("TODOS");
  const [busqueda, setBusqueda] = useState("");
  const [editando, setEditando] = useState<ProveedorLite | null>(null);
  const [confirmarTodos, setConfirmarTodos] = useState(false);
  // "Es este" pide confirmar y decidir si el nombre pasa a ser el de la factura
  const [confirmando, setConfirmando] = useState<{ nit: string; proveedorId: number } | null>(null);
  const [cambiarNombre, setCambiarNombre] = useState(true);

  const datos = consulta.data?.data;
  const puedeLigar = can("pagos.facturas", "proveedores");
  const puedeEditar = can("inventario.proveedores", "editar");

  const filas = useMemo(() => {
    const t = busqueda.trim().toLowerCase();
    if (filtro === "SIN_FACTURAS") return [];
    return (datos?.filas ?? []).filter((f) => {
      if (filtro === "LIGADO" && f.estado !== "LIGADO") return false;
      if (filtro === "REVISAR" && f.estado !== "POR_CONFIRMAR" && f.estado !== "CONFLICTO") return false;
      if (filtro === "SIN_PROVEEDOR" && f.estado !== "SIN_PROVEEDOR") return false;
      if (!t) return true;
      return (
        f.nit.includes(t) ||
        f.nombresSiat.some((n) => n.toLowerCase().includes(t)) ||
        (f.proveedor?.nombre ?? "").toLowerCase().includes(t) ||
        f.candidatos.some((c) => c.nombre.toLowerCase().includes(t))
      );
    });
  }, [datos, filtro, busqueda]);

  const soloSistema = useMemo(() => {
    if (filtro === "LIGADO" || filtro === "REVISAR" || filtro === "SIN_PROVEEDOR") return [];
    const t = busqueda.trim().toLowerCase();
    return (datos?.soloSistema ?? []).filter((p) => !t || p.nombre.toLowerCase().includes(t) || (p.nit ?? "").includes(t));
  }, [datos, filtro, busqueda]);

  async function ejecutar(accion: () => Promise<unknown>, exito: string) {
    try {
      await accion();
      showSuccess(exito);
    } catch (error) {
      showError(mensajeDeError(error, "No se pudo completar la acción."));
    }
  }

  const editarProveedor = (p: ProveedorLite) => (puedeEditar ? (
    <button type="button" className={botonSecundario} onClick={() => setEditando(p)}>
      <Pencil size={12} /> Editar
    </button>
  ) : null);

  if (consulta.isLoading) return <p className="py-8 text-center text-sm text-[var(--color-on-surface-variant)]">Cargando...</p>;
  if (consulta.isError || !datos) {
    return (
      <div className="space-y-3 py-8 text-center">
        <p className="text-sm font-semibold text-red-500">No se pudo cargar la comparación de proveedores.</p>
        <p className="text-xs text-[var(--color-on-surface-variant)]">{mensajeDeError(consulta.error, "No hay conexión con el servidor.")}</p>
        <button type="button" className={botonSecundario} onClick={() => void consulta.refetch()}>Reintentar</button>
      </div>
    );
  }
  const r = datos.resumen;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          { t: "NIT en las facturas", v: r.emisores },
          { t: "Ligados a un proveedor", v: r.ligados },
          { t: "Por confirmar", v: r.porConfirmar, alerta: r.porConfirmar > 0 },
          { t: "Sin proveedor", v: r.sinProveedor, alerta: r.sinProveedor > 0 },
          { t: "Proveedores sin facturas", v: `${r.soloSistema} de ${r.proveedores}` }
        ].map((c) => (
          <div key={c.t} className="rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container)] p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-on-surface-variant)]">{c.t}</p>
            <p className={`mt-1 text-xl font-extrabold tabular-nums ${c.alerta ? "text-amber-600" : ""}`}>{c.v}</p>
          </div>
        ))}
      </div>

      {puedeLigar && (r.obvios > 0 || r.sinProveedor > 0) ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--color-border-soft)] p-3 text-sm">
          {r.obvios > 0 ? (
            <button type="button" className={botonPrimario} disabled={aplicar.isPending} onClick={() => void ejecutar(() => aplicar.mutateAsync(), "Se completó el NIT de los proveedores evidentes.")}>
              Completar los {r.obvios} evidentes (mismo nombre exacto)
            </button>
          ) : null}
          {r.sinProveedor > 0 ? (
            confirmarTodos ? (
              <span className="flex items-center gap-2">
                Se crearán {r.sinProveedor} proveedores nuevos con los datos de la factura.
                <button type="button" className={botonPrimario} disabled={crearTodos.isPending} onClick={() => void ejecutar(async () => { await crearTodos.mutateAsync(); setConfirmarTodos(false); }, "Proveedores creados.")}>Sí, crearlos</button>
                <button type="button" className={botonSecundario} onClick={() => setConfirmarTodos(false)}>Cancelar</button>
              </span>
            ) : (
              <button type="button" className={botonSecundario} onClick={() => setConfirmarTodos(true)}>
                <Plus size={13} /> Crear los {r.sinProveedor} que no se parecen a ninguno
              </button>
            )
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-on-surface-variant)]" />
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar NIT o nombre" className={`${inputClassName} w-full pl-9`} />
        </div>
        {([["TODOS", "Todos"], ["LIGADO", "Ligados"], ["REVISAR", "Por confirmar"], ["SIN_PROVEEDOR", "Sin proveedor"], ["SIN_FACTURAS", "Sin facturas"]] as const).map(([clave, texto]) => (
          <button
            key={clave}
            type="button"
            onClick={() => setFiltro(clave)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${filtro === clave ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10" : "border-[var(--color-outline-variant)] text-[var(--color-on-surface-variant)]"}`}
          >
            {texto}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider text-[var(--color-on-surface-variant)]">
              <th className="pb-2 pr-3">NIT</th>
              <th className="pb-2 pr-3">Según las facturas (SIAT)</th>
              <th className="pb-2 pr-3">En el sistema</th>
              <th className="pb-2">Acción</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.nit} className="border-t border-[var(--color-border-soft)] align-top">
                <td className="py-3 pr-3 font-semibold tabular-nums">{f.nit}</td>
                <td className="py-3 pr-3">
                  <p className="font-semibold">{f.razonSocial}</p>
                  {f.nombresSiat.length > 1 ? <p className="text-xs text-amber-600">También figura como: {f.nombresSiat.filter((n) => n !== f.razonSocial).join(" · ")}</p> : null}
                  <p className="text-xs text-[var(--color-on-surface-variant)]">{f.facturas} {f.facturas === 1 ? "factura" : "facturas"} · {formatBs(f.montoVigente)}</p>
                </td>
                <td className="py-3 pr-3">
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${ETIQUETA[f.estado].clase}`}>{ETIQUETA[f.estado].texto}</span>
                  {f.proveedor ? (
                    <p className="mt-1">
                      <span className="font-semibold">{f.proveedor.nombre}</span>
                      {f.proveedor.nombre.toLowerCase() !== f.razonSocial.toLowerCase() ? <span className="ml-2 text-xs text-[var(--color-on-surface-variant)]">(nombre distinto al de la factura)</span> : null}
                    </p>
                  ) : null}
                  {f.candidatos.map((c) => (
                    <div key={c.id} className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                      <span>
                        <b>{c.nombre}</b> <span className="text-[var(--color-on-surface-variant)]">· {c.motivo === "MISMO_NOMBRE" ? "mismo nombre" : "nombre parecido"}{c.nit ? ` · ya tiene NIT ${c.nit}` : " · sin NIT"}</span>
                      </span>
                      {puedeLigar && !c.nit ? (
                        <button type="button" className={botonSecundario} disabled={vincular.isPending} onClick={() => { setConfirmando({ nit: f.nit, proveedorId: c.id }); setCambiarNombre(true); }}>
                          <Link2 size={12} /> Es este
                        </button>
                      ) : null}
                      {confirmando?.nit === f.nit && confirmando.proveedorId === c.id ? (
                        <div className="mt-1 flex w-full flex-wrap items-center gap-3 rounded-lg border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/5 p-2">
                          <span>Se le asignará el NIT <b>{f.nit}</b> a «{c.nombre}».</span>
                          <label className="flex items-center gap-1.5">
                            <input type="checkbox" checked={cambiarNombre} onChange={(e) => setCambiarNombre(e.target.checked)} />
                            Cambiar también su nombre a «{f.razonSocial}»
                          </label>
                          <button type="button" className={botonPrimario} disabled={vincular.isPending} onClick={() => void ejecutar(async () => { await vincular.mutateAsync({ nit: f.nit, proveedorId: c.id, actualizarNombre: cambiarNombre }); setConfirmando(null); }, `Listo: ${f.razonSocial} ligado.`)}>Confirmar</button>
                          <button type="button" className={botonSecundario} onClick={() => setConfirmando(null)}>Cancelar</button>
                        </div>
                      ) : null}
                      {editarProveedor(c)}
                    </div>
                  ))}
                </td>
                <td className="py-3">
                  <div className="flex flex-wrap gap-2">
                    {f.proveedor ? editarProveedor(f.proveedor) : null}
                    {f.proveedor && puedeLigar && f.proveedor.nombre !== f.razonSocial ? (
                      <button type="button" className={botonSecundario} disabled={vincular.isPending} onClick={() => void ejecutar(() => vincular.mutateAsync({ nit: f.nit, proveedorId: f.proveedor!.id, actualizarNombre: true }), `Nombre actualizado: ${f.razonSocial}.`)}>
                        Usar nombre de la factura
                      </button>
                    ) : null}
                    {!f.proveedor && puedeLigar ? (
                      <button type="button" className={botonSecundario} disabled={crear.isPending} onClick={() => void ejecutar(() => crear.mutateAsync(f.nit), `Proveedor creado: ${f.razonSocial}.`)}>
                        <Plus size={12} /> Crear proveedor
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
            {soloSistema.map((p) => (
              <tr key={`p${p.id}`} className="border-t border-[var(--color-border-soft)] align-top">
                <td className="py-3 pr-3 tabular-nums text-[var(--color-on-surface-variant)]">{p.nit || "sin NIT"}</td>
                <td className="py-3 pr-3 text-xs text-[var(--color-on-surface-variant)]">Sin facturas en el correo</td>
                <td className="py-3 pr-3">
                  <span className="rounded-full bg-slate-500/15 px-2 py-0.5 text-[11px] font-semibold text-[var(--color-on-surface-variant)]">Solo en el sistema</span>
                  <p className="mt-1 font-semibold">{p.nombre}</p>
                </td>
                <td className="py-3">{editarProveedor(p)}</td>
              </tr>
            ))}
            {filas.length === 0 && soloSistema.length === 0 ? (
              <tr><td colSpan={4} className="py-8 text-center text-sm text-[var(--color-on-surface-variant)]">Ningún proveedor coincide con el filtro.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <section className="space-y-2">
        <h3 className="text-sm font-bold">Proveedores repetidos en el sistema ({datos.repetidos.length})</h3>
        {datos.repetidos.length === 0 ? (
          <p className="text-xs text-[var(--color-on-surface-variant)]">No se encontraron repetidos.</p>
        ) : (
          datos.repetidos.map((g, i) => (
            <div key={i} className="rounded-lg border border-[var(--color-border-soft)] p-3 text-sm">
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-amber-600">{g.motivos.map((m) => MOTIVO[m]).join(" + ")}</p>
              {g.proveedores.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-1">
                  <span><b>{p.nombre}</b> <span className="text-xs text-[var(--color-on-surface-variant)]">#{p.id}{p.nit ? ` · NIT ${p.nit}` : " · sin NIT"}</span></span>
                  {editarProveedor(p)}
                </div>
              ))}
            </div>
          ))
        )}
        <p className="text-xs text-[var(--color-on-surface-variant)]">Corrígelos con Editar (nombre, NIT, razón social). Unir dos proveedores en uno todavía no está disponible.</p>
      </section>

      <ProveedorFormModal
        isOpen={editando !== null}
        proveedor={editando}
        onClose={() => {
          setEditando(null);
          void queryClient.invalidateQueries({ queryKey: queryKeys.facturasElectronicas.all });
        }}
      />
    </div>
  );
}
