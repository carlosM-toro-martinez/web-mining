import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCheck, ClipboardList, CornerUpLeft, Eye, FileClock, Inbox, MessageSquare, Search, UserRound, Users } from "lucide-react";
import { useEquipoQuery, usePartesQuery, useTareasContextoQuery } from "@/features/tareas/hooks/useTareas";
import type { FilaParte, PartesQuery } from "@/features/tareas/model/tareas.schema";
import { ProgressBar } from "@/features/tareas/components/charts";
import { inputTarea } from "@/features/tareas/components/TareaModal";
import { PARTE_META, fechaCorta, finMes, inicioMes, inicioSemana, sumarDias } from "@/features/tareas/lib/tareasUi";

const card = "rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)]";

type Periodo = "semana" | "mes" | "mesAnterior" | "tres";
type Filtro = "" | "ENTREGADO" | "DEVUELTO" | "REVISADO" | "SIN_ENTREGAR";

function rango(periodo: Periodo, hoy: string) {
  if (periodo === "semana") return { desde: inicioSemana(hoy), hasta: sumarDias(inicioSemana(hoy), 6) };
  if (periodo === "mes") return { desde: inicioMes(hoy), hasta: finMes(hoy) };
  if (periodo === "mesAnterior") {
    const ant = sumarDias(inicioMes(hoy), -1);
    return { desde: inicioMes(ant), hasta: finMes(ant) };
  }
  return { desde: sumarDias(hoy, -89), hasta: hoy };
}

const PERIODOS: { id: Periodo; label: string }[] = [
  { id: "semana", label: "Esta semana" },
  { id: "mes", label: "Este mes" },
  { id: "mesAnterior", label: "Mes anterior" },
  { id: "tres", label: "Últimos 3 meses" }
];

// Estado visible de una fila (el "devuelto" es un borrador que tiene un mensaje de devolución)
function estadoVisible(f: FilaParte) {
  if (f.devuelto) return { label: "Devuelto", color: "var(--color-error)" };
  if (f.estado === "BORRADOR") return { label: "Sin entregar", color: "var(--color-secondary)" };
  return PARTE_META[f.estado];
}

export function PartesPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const contexto = useTareasContextoQuery();
  const hoy = contexto.data?.hoy ?? "";
  const veEquipo = Boolean(contexto.data?.esJefe || contexto.data?.global);
  const ambito: "mios" | "equipo" = params.get("tab") === "mios" || !veEquipo ? "mios" : "equipo";

  const [periodo, setPeriodo] = useState<Periodo>("mes");
  const [filtro, setFiltro] = useState<Filtro>("");
  const [persona, setPersona] = useState("");
  const [busca, setBusca] = useState("");
  const equipo = useEquipoQuery();

  const { desde, hasta } = hoy ? rango(periodo, hoy) : { desde: "", hasta: "" };
  const consulta: PartesQuery = {
    ambito,
    desde,
    hasta,
    ...(filtro ? { estado: filtro } : {}),
    ...(ambito === "equipo" && persona ? { userId: Number(persona) } : {})
  };
  const partes = usePartesQuery(consulta, Boolean(hoy));
  // Los contadores salen de la consulta sin filtro de estado
  const sinFiltro = usePartesQuery({ ...consulta, estado: undefined }, Boolean(hoy) && Boolean(filtro));
  const resumen = (filtro ? sinFiltro.data?.resumen : partes.data?.resumen) ?? partes.data?.resumen;

  const filas = useMemo(() => {
    const t = busca.trim().toLowerCase();
    const lista = partes.data?.filas ?? [];
    return t ? lista.filter((f) => f.nombre.toLowerCase().includes(t)) : lista;
  }, [partes.data, busca]);

  function abrir(f: FilaParte) {
    const esMio = f.userId === contexto.data?.usuario.id;
    navigate(`/tareas?fecha=${f.fecha}${esMio ? "" : `&userId=${f.userId}`}`);
  }

  function cambiarTab(tab: "mios" | "equipo") {
    const sig = new URLSearchParams(params);
    sig.set("tab", tab);
    setParams(sig, { replace: true });
    setFiltro("");
    setPersona("");
  }

  if (contexto.isLoading || !hoy) return <p className="p-8 text-center text-sm text-[var(--color-on-surface-variant)]">Cargando...</p>;

  const tarjetas: { id: Filtro; label: string; valor: number; color: string; icono: typeof Inbox }[] = [
    { id: "ENTREGADO", label: "Por revisar", valor: resumen?.porRevisar ?? 0, color: "var(--color-warning)", icono: Inbox },
    { id: "DEVUELTO", label: "Devueltos", valor: resumen?.devueltos ?? 0, color: "var(--color-error)", icono: CornerUpLeft },
    { id: "REVISADO", label: "Revisados", valor: resumen?.revisados ?? 0, color: "var(--color-success)", icono: CheckCheck },
    { id: "SIN_ENTREGAR", label: "Sin entregar", valor: resumen?.sinEntregar ?? 0, color: "var(--color-secondary)", icono: FileClock }
  ];

  return (
    <section className="space-y-5 text-[var(--color-on-surface)]">
      <header className={`${card} p-5`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-[var(--color-primary)]/14 p-2.5 text-[var(--color-primary)]">
              <ClipboardList size={22} />
            </div>
            <div>
              <h1 className="font-headline text-2xl font-extrabold sm:text-3xl">Historial y revisión de partes</h1>
              <p className="mt-1 text-sm text-[var(--color-on-surface-variant)]">
                {ambito === "equipo" ? "Los partes de tu equipo: revisa, aprueba o devuelve con un mensaje." : "El historial de tus partes y qué dijo quien los revisó."}
              </p>
            </div>
          </div>
          <Link to="/tareas" className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] px-3 py-2 text-sm font-semibold text-[var(--color-primary)] hover:border-[var(--color-primary)]">
            Ir a mi parte de hoy
          </Link>
        </div>

        {veEquipo ? (
          <div className="mt-5 inline-flex rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container)] p-1 text-sm font-semibold">
            <button type="button" onClick={() => cambiarTab("equipo")} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 transition ${ambito === "equipo" ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]" : "text-[var(--color-on-surface-variant)] hover:text-[var(--color-on-surface)]"}`}>
              <Users size={15} /> De mi equipo
              {ambito !== "equipo" ? null : resumen && resumen.porRevisar > 0 ? <span className="rounded-full bg-white/25 px-1.5 text-[11px]">{resumen.porRevisar}</span> : null}
            </button>
            <button type="button" onClick={() => cambiarTab("mios")} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 transition ${ambito === "mios" ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]" : "text-[var(--color-on-surface-variant)] hover:text-[var(--color-on-surface)]"}`}>
              <UserRound size={15} /> Mis partes
            </button>
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div className="flex flex-wrap gap-1.5">
            {PERIODOS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriodo(p.id)}
                className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${periodo === p.id ? "border-[var(--color-primary)] bg-[var(--color-primary)]/14 text-[var(--color-primary)]" : "border-[var(--color-border-soft)] text-[var(--color-on-surface-variant)] hover:border-[var(--color-primary)]"}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          {ambito === "equipo" ? (
            <>
              <label className="min-w-[200px] text-sm">
                <span className="mb-1 block text-xs font-semibold text-[var(--color-on-surface-variant)]">Persona</span>
                <select value={persona} onChange={(e) => setPersona(e.target.value)} className={inputTarea}>
                  <option value="">Todo mi equipo</option>
                  {equipo.data?.usuarios
                    .filter((u) => u.id !== contexto.data?.usuario.id)
                    .map((u) => (
                      <option key={u.id} value={u.id}>{u.nombre}</option>
                    ))}
                </select>
              </label>
              <label className="relative min-w-[180px] text-sm">
                <span className="mb-1 block text-xs font-semibold text-[var(--color-on-surface-variant)]">Buscar</span>
                <Search size={14} className="pointer-events-none absolute bottom-3.5 left-3 text-[var(--color-on-surface-variant)]" />
                <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nombre..." className={`${inputTarea} pl-8`} />
              </label>
            </>
          ) : null}
        </div>
      </header>

      {/* Contadores que también filtran */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tarjetas.map((t) => {
          const activa = filtro === t.id;
          const Icono = t.icono;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setFiltro(activa ? "" : t.id)}
              className={`${card} flex items-center gap-3 p-4 text-left transition hover:border-[var(--color-primary)] ${activa ? "!border-[var(--color-primary)] ring-1 ring-[var(--color-primary)]" : ""}`}
            >
              <span className="rounded-lg p-2.5" style={{ background: `color-mix(in srgb, ${t.color} 16%, transparent)`, color: t.color }}>
                <Icono size={20} />
              </span>
              <span>
                <span className="block font-headline text-2xl font-extrabold leading-none" style={{ color: t.color }}>{t.valor}</span>
                <span className="text-xs text-[var(--color-on-surface-variant)]">{t.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Tabla */}
      <article className={`${card} overflow-hidden`}>
        <div className="flex items-center justify-between border-b border-[var(--color-border-soft)] px-5 py-3.5">
          <h2 className="font-headline text-base font-bold">
            {ambito === "equipo" ? "Partes del equipo" : "Mis partes"}
            <span className="ml-2 text-xs font-normal text-[var(--color-on-surface-variant)]">
              {fechaCorta(desde)} – {fechaCorta(hasta)} · {filas.length} {filas.length === 1 ? "parte" : "partes"}
            </span>
          </h2>
          {filtro ? (
            <button type="button" onClick={() => setFiltro("")} className="text-xs font-semibold text-[var(--color-primary)] hover:underline">
              Quitar filtro
            </button>
          ) : null}
        </div>

        {partes.isError ? (
          <p className="px-5 py-10 text-center text-sm text-[var(--color-error)]">No se pudieron cargar los partes.</p>
        ) : partes.isLoading ? (
          <p className="px-5 py-10 text-center text-sm text-[var(--color-on-surface-variant)]">Cargando partes...</p>
        ) : filas.length === 0 ? (
          <div className="px-5 py-14 text-center text-sm text-[var(--color-on-surface-variant)]">
            <Inbox size={32} className="mx-auto mb-3 opacity-50" />
            {filtro ? "No hay partes con ese estado en el periodo." : "No hay partes en este periodo."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="bg-[var(--color-surface-container)] text-left text-[11px] uppercase tracking-wide text-[var(--color-on-surface-variant)]">
                  <th className="px-5 py-2.5 font-bold">Fecha</th>
                  {ambito === "equipo" ? <th className="px-3 py-2.5 font-bold">Persona</th> : null}
                  <th className="px-3 py-2.5 font-bold">Estado</th>
                  <th className="px-3 py-2.5 font-bold">Tareas</th>
                  <th className="w-[150px] px-3 py-2.5 font-bold">Avance</th>
                  <th className="px-3 py-2.5 font-bold">Último mensaje</th>
                  <th className="px-5 py-2.5 text-right font-bold">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border-soft)]">
                {filas.map((f) => {
                  const e = estadoVisible(f);
                  const revisar = ambito === "equipo" && f.estado === "ENTREGADO";
                  return (
                    <tr key={`${f.userId}-${f.fecha}`} onClick={() => abrir(f)} className="cursor-pointer transition hover:bg-[var(--color-surface-container-high)]">
                      <td className="whitespace-nowrap px-5 py-3 font-semibold tabular-nums">{fechaCorta(f.fecha)}</td>
                      {ambito === "equipo" ? (
                        <td className="px-3 py-3">
                          <p className="font-semibold">{f.nombre}</p>
                          {f.area ? <p className="text-xs text-[var(--color-on-surface-variant)]">{f.area}</p> : null}
                        </td>
                      ) : null}
                      <td className="px-3 py-3">
                        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: `color-mix(in srgb, ${e.color} 16%, transparent)`, color: e.color }}>
                          <span className="h-1.5 w-1.5 rounded-full" style={{ background: e.color }} />
                          {e.label}
                        </span>
                        {f.estado === "REVISADO" && f.revisadoPorNombre ? <p className="mt-1 text-[11px] text-[var(--color-on-surface-variant)]">por {f.revisadoPorNombre}</p> : null}
                      </td>
                      <td className="px-3 py-3 tabular-nums">
                        <strong>{f.completadas}</strong>
                        <span className="text-[var(--color-on-surface-variant)]"> / {f.tareas}</span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <ProgressBar value={f.avance} />
                          <span className="w-9 text-right text-xs font-bold tabular-nums">{f.avance}%</span>
                        </div>
                      </td>
                      <td className="max-w-[260px] px-3 py-3">
                        {f.ultimoComentario ? (
                          <p className="flex items-start gap-1.5 text-xs text-[var(--color-on-surface-variant)]">
                            <MessageSquare size={13} className="mt-0.5 shrink-0" />
                            <span className="line-clamp-2">
                              <strong className="text-[var(--color-on-surface)]">{f.ultimoComentario.autor.split(" ")[0]}:</strong> {f.ultimoComentario.texto}
                            </span>
                          </p>
                        ) : (
                          <span className="text-xs text-[var(--color-on-surface-variant)] opacity-50">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${revisar ? "bg-[var(--color-warning)] text-black" : "border border-[var(--color-border-soft)] text-[var(--color-on-surface-variant)]"}`}
                        >
                          <Eye size={13} /> {revisar ? "Revisar" : "Abrir"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </section>
  );
}
