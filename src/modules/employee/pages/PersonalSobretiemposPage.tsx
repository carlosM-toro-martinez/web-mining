import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Moon, Pencil, Search, Timer, Trash2 } from "lucide-react";
import { usePermisos } from "@/features/auth/hooks/usePermisos";
import { mensajeDeError } from "@/shared/api/core/apiError";
import { httpClient } from "@/shared/api/core/httpClient";
import { AutocompleteSelect } from "@/shared/ui/AutocompleteSelect";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { SubrouteBackButton } from "@/shared/ui/SubrouteBackButton";
import { useToast } from "@/shared/ui/toast/ToastProvider";
import type { EmployeeTipoPersonal } from "@/modules/employee/db/employee.db";
import {
  getTipoPersonalLabel,
  tipoPersonalOptions,
  useEmployees
} from "@/modules/employee/hooks/useEmployees";
import {
  formatDateInputValue,
  formatFechaCorta,
  formatHoras,
  getCurrentMonthRange,
  nombreDiaLargo
} from "@/modules/employee/lib/asistenciaReport";

type TipoSobre = "NORMAL" | "NOCTURNO";

const TIPOS: Array<{ value: TipoSobre; label: string; hint: string }> = [
  { value: "NORMAL", label: "Sobretiempo", hint: "Horas extra normales (columna Sobr. del Rayador)" },
  { value: "NOCTURNO", label: "Nocturno", hint: "Recargo nocturno (columna Noct. del Rayador)" }
];

const tipoLabel = (tipo: TipoSobre) => TIPOS.find((t) => t.value === tipo)?.label ?? tipo;

interface SobreFila {
  id: number;
  fecha: string;
  tipo: TipoSobre;
  horas: number;
  motivo: string | null;
  creadoPor: string | null;
  employee: { id: number; nombre: string; cargo?: string | null; tipoPersonal?: EmployeeTipoPersonal | null };
}

interface ListaSobre {
  data: SobreFila[];
  meta: { total: number; page: number; limit: number; totalPages: number };
  totales: { normal: number; nocturno: number };
}

interface ResultadoRegistro {
  creados: number;
  actualizados: number;
  omitidos: Array<{ employeeId: number; motivo: string }>;
}

const PAGE_SIZE = 100;
const SIN_FILAS: SobreFila[] = [];
const VACIO_TOTALES = { normal: 0, nocturno: 0 };

const inputClass =
  "w-full rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-highest)] px-3 py-2 text-sm outline-none transition focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)]";
const labelClass = "mb-1 block text-[10px] font-bold uppercase tracking-widest text-[var(--color-on-surface-variant)]";
const thClass = "px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-[var(--color-on-surface-variant)]";

// "2,5" o "2.5" -> 2.5; null si no es un número válido de horas (0 < h <= 24)
function parseHoras(texto: string | undefined): number | null {
  if (texto === undefined || texto.trim() === "") return null;
  const n = Number(texto.trim().replace(",", "."));
  if (!Number.isFinite(n) || n <= 0 || n > 24) return null;
  return Math.round(n * 100) / 100;
}

export function PersonalSobretiemposPage() {
  const { showError, showSuccess } = useToast();
  const queryClient = useQueryClient();
  const employees = useEmployees();
  const { can } = usePermisos();
  const puedeCrear = can("personal.sobretiempos", "crear");
  const puedeEditar = can("personal.sobretiempos", "editar");
  const puedeEliminar = can("personal.sobretiempos", "eliminar");

  // ── Formulario de registro ──────────────────────────────────────────────────
  const [fecha, setFecha] = useState(() => formatDateInputValue(new Date()));
  const [tipo, setTipo] = useState<TipoSobre>("NORMAL");
  const [horasComunes, setHorasComunes] = useState("2");
  const [motivo, setMotivo] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [tipoPersonalFiltro, setTipoPersonalFiltro] = useState<"" | EmployeeTipoPersonal>("");
  const [seleccion, setSeleccion] = useState<Set<number>>(new Set());
  // Horas propias de un trabajador (si no hay, usa las comunes)
  const [propias, setPropias] = useState<Record<number, string>>({});

  // ── Lista de registrados ────────────────────────────────────────────────────
  const rangoMes = useMemo(() => getCurrentMonthRange(), []);
  const [desde, setDesde] = useState(rangoMes.desde);
  const [hasta, setHasta] = useState(rangoMes.hasta);
  const [tipoLista, setTipoLista] = useState<"" | TipoSobre>("");
  const [empleadoLista, setEmpleadoLista] = useState("");
  const [pagina, setPagina] = useState(1);
  const [marcados, setMarcados] = useState<Set<number>>(new Set());
  const [aEliminar, setAEliminar] = useState<SobreFila[] | null>(null);
  const [editando, setEditando] = useState<SobreFila | null>(null);
  const [horasEdit, setHorasEdit] = useState("");
  const [motivoEdit, setMotivoEdit] = useState("");

  // Trabajadores activos, ordenados por nombre. El id que usa la API es remoteId.
  const trabajadores = useMemo(
    () =>
      employees.getAll.data
        .filter((e) => e.activo)
        .map((e) => ({
          id: Number(e.remoteId ?? e.id),
          nombre: e.nombre,
          cargo: e.cargo ?? "",
          documento: e.documento ?? "",
          tipoPersonal: e.tipoPersonal
        }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
    [employees.getAll.data]
  );

  const visibles = useMemo(() => {
    const query = busqueda.trim().toLowerCase();
    return trabajadores.filter((t) => {
      if (tipoPersonalFiltro && t.tipoPersonal !== tipoPersonalFiltro) return false;
      if (!query) return true;
      return `${t.nombre} ${t.cargo} ${t.documento}`.toLowerCase().includes(query);
    });
  }, [trabajadores, busqueda, tipoPersonalFiltro]);

  // Lo marcado siempre es lo que se ve: al filtrar se desmarca lo que queda oculto
  useEffect(() => {
    const ids = new Set(visibles.map((t) => t.id));
    setSeleccion((prev) => {
      const next = new Set([...prev].filter((id) => ids.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [visibles]);

  const todosMarcados = visibles.length > 0 && visibles.every((t) => seleccion.has(t.id));
  const seleccionados = useMemo(() => visibles.filter((t) => seleccion.has(t.id)), [visibles, seleccion]);

  const horasDe = (id: number) => parseHoras(propias[id] ?? horasComunes);
  const conHorasInvalidas = seleccionados.filter((t) => horasDe(t.id) === null);
  const totalHoras = seleccionados.reduce((suma, t) => suma + (horasDe(t.id) ?? 0), 0);
  const fechaValida = /^\d{4}-\d{2}-\d{2}$/.test(fecha);

  function toggleTrabajador(id: number) {
    setSeleccion((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const registrarMutation = useMutation({
    mutationFn: async () => {
      const response = await httpClient.post("/api/personal/sobretiempos", {
        fecha,
        tipo,
        motivo: motivo.trim() || undefined,
        registros: seleccionados.map((t) => ({ employeeId: t.id, horas: horasDe(t.id) }))
      });
      return (response.data as { data: ResultadoRegistro }).data;
    },
    onSuccess: async (res) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["personal-sobretiempos"] }),
        queryClient.invalidateQueries({ queryKey: ["personal-reporte"] })
      ]);
      const total = res.creados + res.actualizados;
      const detalle =
        res.actualizados > 0 ? ` (${res.creados} nuevos, ${res.actualizados} ya tenían ese día y se reemplazaron sus horas)` : "";
      showSuccess(`Sobretiempo registrado a ${total} trabajador(es)${detalle}.`);
      if (res.omitidos.length > 0) showError(`${res.omitidos.length} trabajador(es) no se registraron: no existen o están inactivos.`);
      setSeleccion(new Set());
      setPropias({});
    },
    onError: (error) => showError(mensajeDeError(error, "No se pudo registrar el sobretiempo."))
  });

  const listaQuery = useQuery({
    queryKey: ["personal-sobretiempos", desde, hasta, tipoLista, empleadoLista, pagina],
    queryFn: async () => {
      const response = await httpClient.get("/api/personal/sobretiempos", {
        params: {
          desde: desde || undefined,
          hasta: hasta || undefined,
          tipo: tipoLista || undefined,
          empleadoId: empleadoLista || undefined,
          page: pagina,
          limit: PAGE_SIZE
        }
      });
      const body = response.data as ListaSobre;
      return { data: body.data ?? [], meta: body.meta, totales: body.totales ?? VACIO_TOTALES };
    }
  });

  const filas = listaQuery.data?.data ?? SIN_FILAS;
  const totales = listaQuery.data?.totales ?? VACIO_TOTALES;
  const totalPaginas = Math.max(1, listaQuery.data?.meta.totalPages ?? 1);

  // La selección de la lista solo vale para lo que se está viendo
  useEffect(() => {
    const ids = new Set(filas.map((f) => f.id));
    setMarcados((prev) => {
      const next = new Set([...prev].filter((id) => ids.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [filas]);

  const opcionesEmpleado = useMemo(
    () =>
      trabajadores.map((t) => ({
        id: String(t.id),
        label: `${t.nombre} - ${getTipoPersonalLabel(t.tipoPersonal)}`,
        searchText: `${t.documento} ${t.cargo}`
      })),
    [trabajadores]
  );

  const eliminarMutation = useMutation({
    mutationFn: async (ids: number[]) => {
      await httpClient.post("/api/personal/sobretiempos/bulk-delete", { ids });
    },
    onSuccess: async (_r, ids) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["personal-sobretiempos"] }),
        queryClient.invalidateQueries({ queryKey: ["personal-reporte"] })
      ]);
      setAEliminar(null);
      setMarcados(new Set());
      showSuccess(`Se eliminaron ${ids.length} registro(s) de sobretiempo.`);
    },
    onError: (error) => showError(mensajeDeError(error, "No se pudo eliminar."))
  });

  const editarMutation = useMutation({
    mutationFn: async () => {
      if (!editando) return;
      const horas = parseHoras(horasEdit);
      if (horas === null) throw new Error("Las horas deben ser un número mayor a 0 y hasta 24.");
      await httpClient.put(`/api/personal/sobretiempos/${editando.id}`, { horas, motivo: motivoEdit.trim() || null });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["personal-sobretiempos"] }),
        queryClient.invalidateQueries({ queryKey: ["personal-reporte"] })
      ]);
      setEditando(null);
      showSuccess("Sobretiempo actualizado.");
    },
    onError: (error) => showError(mensajeDeError(error, "No se pudo guardar el cambio."))
  });

  function abrirEdicion(fila: SobreFila) {
    setEditando(fila);
    setHorasEdit(String(fila.horas));
    setMotivoEdit(fila.motivo ?? "");
  }

  const todasLasFilasMarcadas = filas.length > 0 && filas.every((f) => marcados.has(f.id));
  const puedeRegistrar =
    puedeCrear && fechaValida && seleccionados.length > 0 && conHorasInvalidas.length === 0 && !registrarMutation.isPending;

  return (
    <section className="space-y-6 text-[var(--color-on-surface)]">
      <header className="rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-6">
        <div className="mb-4"><SubrouteBackButton to="/personal" label="Volver a Personal" /></div>
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-[var(--color-primary)]/16 p-2.5 text-[var(--color-primary)]"><Timer size={18} /></div>
          <div>
            <h1 className="page-title font-headline text-3xl font-extrabold">Sobretiempos</h1>
            <p className="mt-2 max-w-3xl text-sm text-[var(--color-on-surface-variant)]">
              Registra las horas extra de un trabajador o de varios a la vez. Se ven en el Rayador de mitas, en las
              columnas Sobr. y Noct. y debajo de cada día.
            </p>
          </div>
        </div>
      </header>

      {puedeCrear ? (
        <div className="grid items-start gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
          {/* ── Datos del registro ───────────────────────────────────────── */}
          <article className="space-y-4 rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)] p-5 xl:sticky xl:top-4">
            <h2 className="text-base font-bold">Registrar sobretiempo</h2>

            <label className="block">
              <span className={labelClass}>Fecha</span>
              <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={inputClass} />
              {fechaValida ? (
                <span className="mt-1 block text-[11px] text-[var(--color-on-surface-variant)]">
                  <span className="capitalize">{nombreDiaLargo(fecha)}</span> {formatFechaCorta(fecha)} · puede ser también un domingo o feriado
                </span>
              ) : null}
            </label>

            <div>
              <span className={labelClass}>Tipo</span>
              <div className="grid grid-cols-2 gap-2">
                {TIPOS.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    aria-pressed={tipo === t.value}
                    onClick={() => setTipo(t.value)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                      tipo === t.value
                        ? "border-[var(--color-primary)] bg-[var(--color-primary)]/14 text-[var(--color-primary)]"
                        : "border-[var(--color-border-soft)] text-[var(--color-on-surface-variant)] hover:border-[var(--color-primary)]"
                    }`}
                  >
                    {t.value === "NOCTURNO" ? <Moon size={14} /> : <Timer size={14} />}
                    {t.label}
                  </button>
                ))}
              </div>
              <span className="mt-1 block text-[11px] text-[var(--color-on-surface-variant)]">{TIPOS.find((t) => t.value === tipo)?.hint}</span>
            </div>

            <label className="block">
              <span className={labelClass}>Horas (para todos los marcados)</span>
              <input
                inputMode="decimal"
                value={horasComunes}
                onChange={(e) => setHorasComunes(e.target.value)}
                className={inputClass}
                placeholder="Ej. 2 o 2,5"
              />
              <span className="mt-1 block text-[11px] text-[var(--color-on-surface-variant)]">
                A un trabajador le puedes poner otras horas en su fila de la derecha.
              </span>
            </label>

            <label className="block">
              <span className={labelClass}>Motivo (opcional)</span>
              <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} className={inputClass} placeholder="Ej. Reparación de la chancadora" />
            </label>

            <div className="rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] px-3 py-2.5 text-sm">
              <b>{seleccionados.length}</b> trabajador(es) marcado(s)
              {seleccionados.length > 0 && conHorasInvalidas.length === 0 ? <> · <b>{formatHoras(totalHoras)}</b> h en total</> : null}
              {conHorasInvalidas.length > 0 ? (
                <p className="mt-1 text-xs font-semibold text-red-600">
                  Horas inválidas en {conHorasInvalidas.length} trabajador(es): deben ser mayores a 0 y hasta 24.
                </p>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => void registrarMutation.mutateAsync()}
              disabled={!puedeRegistrar}
              className="w-full rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--color-on-primary)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {registrarMutation.isPending ? "Registrando..." : `Registrar sobretiempo${seleccionados.length > 0 ? ` (${seleccionados.length})` : ""}`}
            </button>
            <p className="text-[11px] text-[var(--color-on-surface-variant)]">
              Si un trabajador ya tiene sobretiempo de ese tipo ese día, se reemplazan sus horas (no se suman ni se duplican).
            </p>
          </article>

          {/* ── Trabajadores ─────────────────────────────────────────────── */}
          <article className="overflow-hidden rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)]">
            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-border-soft)] px-5 py-3">
              <h2 className="mr-auto text-base font-bold">¿A quién?</h2>
              <div className="relative min-w-[200px]">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-on-surface-variant)]" />
                <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar nombre, cargo o documento" className={`${inputClass} pl-9 text-xs`} />
              </div>
              <select value={tipoPersonalFiltro} onChange={(e) => setTipoPersonalFiltro(e.target.value as "" | EmployeeTipoPersonal)} className={`${inputClass} !w-auto text-xs`} aria-label="Tipo de trabajador">
                <option value="">Todo tipo</option>
                {tipoPersonalOptions.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>

            <div className="max-h-[480px] overflow-auto">
              <table className="w-full border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-[var(--color-surface-container-high)]">
                  <tr>
                    <th className="w-10 px-3 py-2">
                      <input
                        type="checkbox"
                        checked={todosMarcados}
                        disabled={visibles.length === 0}
                        onChange={() => setSeleccion(todosMarcados ? new Set() : new Set(visibles.map((t) => t.id)))}
                        aria-label="Marcar todos los visibles"
                      />
                    </th>
                    <th className={thClass}>Trabajador</th>
                    <th className={thClass}>Cargo</th>
                    <th className={thClass}>Tipo</th>
                    <th className={`${thClass} w-28`}>Horas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border-soft)]">
                  {employees.getAll.isLoading ? (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-[var(--color-on-surface-variant)]">Cargando trabajadores...</td></tr>
                  ) : null}
                  {!employees.getAll.isLoading && visibles.length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-[var(--color-on-surface-variant)]">Ningún trabajador coincide con la búsqueda.</td></tr>
                  ) : null}
                  {visibles.map((t) => {
                    const marcado = seleccion.has(t.id);
                    const invalida = marcado && horasDe(t.id) === null;
                    return (
                      <tr
                        key={t.id}
                        onClick={() => toggleTrabajador(t.id)}
                        className={`cursor-pointer transition hover:bg-[var(--color-surface-container-high)]/60 ${marcado ? "bg-[var(--color-primary)]/8" : ""}`}
                      >
                        <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                          <input type="checkbox" checked={marcado} onChange={() => toggleTrabajador(t.id)} aria-label={`Marcar a ${t.nombre}`} />
                        </td>
                        <td className="px-3 py-2 text-sm font-semibold">{t.nombre}</td>
                        <td className="px-3 py-2 text-xs">{t.cargo || "-"}</td>
                        <td className="px-3 py-2 text-xs">{getTipoPersonalLabel(t.tipoPersonal)}</td>
                        <td className="px-3 py-1.5" onClick={(e) => e.stopPropagation()}>
                          {marcado ? (
                            <input
                              inputMode="decimal"
                              value={propias[t.id] ?? ""}
                              onChange={(e) => setPropias((prev) => ({ ...prev, [t.id]: e.target.value }))}
                              placeholder={horasComunes || "horas"}
                              aria-label={`Horas de ${t.nombre}`}
                              className={`${inputClass} !py-1 text-xs ${invalida ? "!border-red-500" : ""}`}
                            />
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="border-t border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)]/55 px-5 py-2 text-xs text-[var(--color-on-surface-variant)]">
              Mostrando {visibles.length} de {trabajadores.length} trabajadores activos ·{" "}
              {seleccionados.length > 0 ? (
                <button type="button" onClick={() => setSeleccion(new Set())} className="text-[var(--color-primary)] underline">limpiar selección</button>
              ) : (
                "marca uno o varios para registrar"
              )}
            </div>
          </article>
        </div>
      ) : null}

      {/* ── Registrados ─────────────────────────────────────────────────── */}
      <article className="overflow-hidden rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)]">
        <div className="space-y-3 border-b border-[var(--color-border-soft)] px-5 py-4">
          <div className="flex flex-wrap items-end gap-3">
            <h2 className="mr-auto text-base font-bold">Sobretiempos registrados</h2>
            <label className="text-xs">
              <span className={labelClass}>Desde</span>
              <input type="date" value={desde} onChange={(e) => { setDesde(e.target.value); setPagina(1); }} className={inputClass} />
            </label>
            <label className="text-xs">
              <span className={labelClass}>Hasta</span>
              <input type="date" value={hasta} onChange={(e) => { setHasta(e.target.value); setPagina(1); }} className={inputClass} />
            </label>
            <label className="text-xs">
              <span className={labelClass}>Tipo</span>
              <select value={tipoLista} onChange={(e) => { setTipoLista(e.target.value as "" | TipoSobre); setPagina(1); }} className={inputClass}>
                <option value="">Todos</option>
                {TIPOS.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </label>
            <div className="min-w-[220px] text-xs">
              <span className={labelClass}>Trabajador</span>
              <AutocompleteSelect
                value={empleadoLista}
                onChange={(v) => { setEmpleadoLista(v); setPagina(1); }}
                options={opcionesEmpleado}
                placeholder="Todos"
                className={inputClass}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="rounded-full bg-amber-500/14 px-3 py-1 text-xs font-semibold text-amber-700">
              Sobretiempo: {formatHoras(totales.normal)} h
            </span>
            <span className="rounded-full bg-indigo-500/14 px-3 py-1 text-xs font-semibold text-indigo-700">
              Nocturno: {formatHoras(totales.nocturno)} h
            </span>
            <span className="text-xs text-[var(--color-on-surface-variant)]">
              {listaQuery.data?.meta.total ?? 0} registro(s) en el período
            </span>
            {puedeEliminar && marcados.size > 0 ? (
              <button
                type="button"
                onClick={() => setAEliminar(filas.filter((f) => marcados.has(f.id)))}
                className="ml-auto inline-flex items-center gap-2 rounded-lg border border-red-500/50 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-500/10"
              >
                <Trash2 size={13} />
                Eliminar seleccionados ({marcados.size})
              </button>
            ) : null}
          </div>
        </div>

        <div className="table-scroll overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="bg-[var(--color-surface-container-high)]">
              <tr>
                {puedeEliminar ? (
                  <th className="w-10 px-3 py-2">
                    <input
                      type="checkbox"
                      checked={todasLasFilasMarcadas}
                      disabled={filas.length === 0}
                      onChange={() => setMarcados(todasLasFilasMarcadas ? new Set() : new Set(filas.map((f) => f.id)))}
                      aria-label="Marcar todos los registros"
                    />
                  </th>
                ) : null}
                <th className={thClass}>Fecha</th>
                <th className={thClass}>Trabajador</th>
                <th className={thClass}>Tipo</th>
                <th className={`${thClass} text-right`}>Horas</th>
                <th className={thClass}>Motivo</th>
                <th className={thClass}>Registró</th>
                <th className={`${thClass} text-right`}>Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border-soft)]">
              {listaQuery.isLoading ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-sm text-[var(--color-on-surface-variant)]">Cargando sobretiempos...</td></tr>
              ) : null}
              {listaQuery.isError ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-sm text-red-600">No se pudo cargar la lista.</td></tr>
              ) : null}
              {!listaQuery.isLoading && !listaQuery.isError && filas.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-sm text-[var(--color-on-surface-variant)]">No hay sobretiempos registrados con esos filtros.</td></tr>
              ) : null}
              {filas.map((f) => (
                <tr key={f.id} className={`transition hover:bg-[var(--color-surface-container-high)]/60 ${marcados.has(f.id) ? "bg-[var(--color-primary)]/8" : ""}`}>
                  {puedeEliminar ? (
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        checked={marcados.has(f.id)}
                        onChange={() => setMarcados((prev) => { const n = new Set(prev); if (n.has(f.id)) n.delete(f.id); else n.add(f.id); return n; })}
                        aria-label={`Marcar el registro de ${f.employee.nombre}`}
                      />
                    </td>
                  ) : null}
                  <td className="px-3 py-2 text-xs">
                    <span className="font-mono">{formatFechaCorta(f.fecha.slice(0, 10))}</span>
                    <span className="ml-1.5 capitalize text-[var(--color-on-surface-variant)]">{nombreDiaLargo(f.fecha.slice(0, 10))}</span>
                  </td>
                  <td className="px-3 py-2">
                    <p className="text-sm font-semibold">{f.employee.nombre}</p>
                    {f.employee.cargo ? <p className="text-[11px] text-[var(--color-on-surface-variant)]">{f.employee.cargo}</p> : null}
                  </td>
                  <td className="px-3 py-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${f.tipo === "NOCTURNO" ? "bg-indigo-500/14 text-indigo-700" : "bg-amber-500/14 text-amber-700"}`}>
                      {tipoLabel(f.tipo)}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-sm font-semibold">{formatHoras(f.horas)}</td>
                  <td className="px-3 py-2 text-xs">{f.motivo ?? "-"}</td>
                  <td className="px-3 py-2 text-xs text-[var(--color-on-surface-variant)]">{f.creadoPor ?? "-"}</td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-1.5">
                      {puedeEditar ? (
                        <button type="button" onClick={() => abrirEdicion(f)} title="Editar" className="rounded-md border border-[var(--color-border-soft)] p-1.5 text-[var(--color-on-surface-variant)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]">
                          <Pencil size={13} />
                        </button>
                      ) : null}
                      {puedeEliminar ? (
                        <button type="button" onClick={() => setAEliminar([f])} title="Eliminar" className="rounded-md border border-red-500/40 p-1.5 text-red-600 hover:bg-red-500/10">
                          <Trash2 size={13} />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)]/55 px-5 py-3">
          <span className="text-xs text-[var(--color-on-surface-variant)]">Página {pagina} de {totalPaginas}</span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setPagina((p) => Math.max(1, p - 1))} disabled={pagina <= 1} className="rounded-md bg-[var(--color-surface-container-highest)] p-1.5 disabled:opacity-40" aria-label="Página anterior"><ChevronLeft size={16} /></button>
            <button type="button" onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))} disabled={pagina >= totalPaginas} className="rounded-md bg-[var(--color-surface-container-highest)] p-1.5 disabled:opacity-40" aria-label="Página siguiente"><ChevronRight size={16} /></button>
          </div>
        </div>
      </article>

      {/* Confirmar eliminación */}
      <ConfirmDialog
        open={aEliminar !== null}
        title={`¿Eliminar ${aEliminar?.length ?? 0} registro(s) de sobretiempo?`}
        tone="danger"
        confirmLabel="Sí, eliminar"
        isLoading={eliminarMutation.isPending}
        onCancel={() => setAEliminar(null)}
        onConfirm={() => aEliminar && void eliminarMutation.mutateAsync(aEliminar.map((f) => f.id))}
      >
        <ul className="space-y-1 text-sm">
          {(aEliminar ?? []).slice(0, 8).map((f) => (
            <li key={f.id}>
              <b>{f.employee.nombre}</b> · {formatFechaCorta(f.fecha.slice(0, 10))} · {tipoLabel(f.tipo)} · {formatHoras(f.horas)} h
            </li>
          ))}
          {(aEliminar?.length ?? 0) > 8 ? <li className="text-xs text-[var(--color-on-surface-variant)]">y {(aEliminar?.length ?? 0) - 8} más</li> : null}
        </ul>
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-700">
          Esas horas dejarán de verse en el Rayador de mitas. Esta acción no se puede deshacer.
        </div>
      </ConfirmDialog>

      {/* Editar */}
      <ConfirmDialog
        open={editando !== null}
        title="Editar sobretiempo"
        confirmLabel="Guardar cambios"
        confirmDisabled={parseHoras(horasEdit) === null}
        isLoading={editarMutation.isPending}
        onCancel={() => setEditando(null)}
        onConfirm={() => void editarMutation.mutateAsync()}
      >
        {editando ? (
          <>
            <p>
              <b>{editando.employee.nombre}</b> · {formatFechaCorta(editando.fecha.slice(0, 10))} · {tipoLabel(editando.tipo)}
            </p>
            <label className="block">
              <span className={labelClass}>Horas</span>
              <input inputMode="decimal" value={horasEdit} onChange={(e) => setHorasEdit(e.target.value)} className={inputClass} />
              {parseHoras(horasEdit) === null ? <span className="mt-1 block text-[11px] text-red-600">Debe ser mayor a 0 y hasta 24.</span> : null}
            </label>
            <label className="block">
              <span className={labelClass}>Motivo</span>
              <input value={motivoEdit} onChange={(e) => setMotivoEdit(e.target.value)} maxLength={300} className={inputClass} />
            </label>
            <p className="text-[11px] text-[var(--color-on-surface-variant)]">Para cambiar la fecha o el tipo, elimina el registro y vuelve a crearlo.</p>
          </>
        ) : null}
      </ConfirmDialog>
    </section>
  );
}
