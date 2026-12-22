import { useMemo, useState } from "react";
import { ArrowDownUp, CalendarDays, FileSpreadsheet, Layers, Search } from "lucide-react";
import type { TrabajadorHerramientas } from "@/features/reportes/api/herramientasTrabajadorApi";

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

const fmtFecha = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};
const fmtNum = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const iniciales = (nombre: string) =>
  nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
const tituloDia = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  const dia = DIAS[new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay()];
  return `${dia} ${d} de ${MESES[m! - 1]!.toLowerCase()}`;
};

interface Fila {
  fecha: string;
  trabajador: string;
  herramienta: string;
  unidad: string;
  cantidad: number;
  vale: string;
}

const campoClase =
  "rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-highest)] px-3 py-2 text-sm text-[var(--color-on-surface)] outline-none focus:border-[var(--color-primary)]";

export function HerramientasResultados(props: {
  trabajadores: TrabajadorHerramientas[];
  fechaInicio: string;
  fechaFin: string;
  cargando: boolean;
  error: boolean;
  escogidos: number;
  onExcel: () => void;
  onExcelClasico: () => void;
}) {
  const { trabajadores, fechaInicio, fechaFin, cargando, error, escogidos, onExcel, onExcelClasico } = props;
  const [vista, setVista] = useState<"herramienta" | "fecha">("herramienta");
  const [filtroHerr, setFiltroHerr] = useState("");
  const [filtroTrab, setFiltroTrab] = useState("");
  const [masNuevoPrimero, setMasNuevoPrimero] = useState(true);

  const filas = useMemo<Fila[]>(
    () =>
      trabajadores.flatMap((t) =>
        t.herramientas.flatMap((h) =>
          h.entregas.map((e) => ({
            fecha: e.fecha,
            trabajador: t.nombre,
            herramienta: h.nombre,
            unidad: h.unidad.toLowerCase(),
            cantidad: e.cantidad,
            vale: e.vale
          }))
        )
      ),
    [trabajadores]
  );

  const q = sinTildes(filtroHerr.trim());
  const filasVisibles = useMemo(
    () =>
      filas.filter(
        (f) => (!filtroTrab || f.trabajador === filtroTrab) && (!q || sinTildes(f.herramienta).includes(q))
      ),
    [filas, filtroTrab, q]
  );

  const trabajadoresVisibles = useMemo(
    () =>
      trabajadores
        .filter((t) => !filtroTrab || t.nombre === filtroTrab)
        .map((t) => ({
          ...t,
          herramientas: t.herramientas.filter((h) => !q || sinTildes(h.nombre).includes(q))
        }))
        .filter((t) => t.herramientas.length > 0),
    [trabajadores, filtroTrab, q]
  );

  const porMes = useMemo(() => {
    const ordenadas = [...filasVisibles].sort((a, b) =>
      masNuevoPrimero ? b.fecha.localeCompare(a.fecha) : a.fecha.localeCompare(b.fecha)
    );
    const meses = new Map<string, Map<string, Fila[]>>();
    for (const f of ordenadas) {
      const mes = f.fecha.slice(0, 7);
      const dias = meses.get(mes) ?? new Map<string, Fila[]>();
      const lista = dias.get(f.fecha) ?? [];
      lista.push(f);
      dias.set(f.fecha, lista);
      meses.set(mes, dias);
    }
    return [...meses.entries()];
  }, [filasVisibles, masNuevoPrimero]);

  // Las piezas se suman solo en herramientas que se cuentan por unidad (no metros, kilos ni litros)
  const esConteo = (u: string) => !/^(m|mt|mts|metro|metros|kg|kilo|kilos|lt|lts|litro|litros)$/i.test(u.trim());
  const todas = trabajadores.flatMap((t) => t.herramientas);
  const piezasInicio = todas.filter((h) => esConteo(h.unidad)).reduce((a, h) => a + h.inicio, 0);
  const piezasPeriodo = todas.filter((h) => esConteo(h.unidad)).reduce((a, h) => a + h.total, 0);
  const ultima = filas.reduce((m, f) => (f.fecha > m ? f.fecha : m), "");

  const tarjeta = "rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)]";

  return (
    <article className="space-y-4">
      {/* Resumen */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { t: "Trabajadores", v: cargando ? "…" : `${trabajadores.length}`, s: `de ${escogidos} escogidos` },
          { t: "Empezaron con", v: cargando ? "…" : fmtNum(piezasInicio), s: `piezas al ${fmtFecha(fechaInicio)}` },
          { t: "Entregado en el período", v: cargando ? "…" : `+${fmtNum(piezasPeriodo)}`, s: `${filas.length} entrega${filas.length === 1 ? "" : "s"} · última ${ultima ? fmtFecha(ultima) : "—"}` },
          { t: "Tendrían a la fecha", v: cargando ? "…" : fmtNum(piezasInicio + piezasPeriodo), s: `piezas al ${fmtFecha(fechaFin)}` }
        ].map((k, i) => (
          <div key={k.t} className={`${tarjeta} p-4 ${i === 3 ? "border-[var(--color-primary)]" : ""}`}>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-on-surface-variant)]">{k.t}</p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--color-primary)]">{k.v}</p>
            <p className="text-xs text-[var(--color-on-surface-variant)]">{k.s}</p>
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-4 text-sm leading-relaxed">
        <p className="font-bold text-amber-700 dark:text-amber-400">Aclaración importante</p>
        <p className="mt-1">
          Estas cantidades salen <b>únicamente de los vales de salida entregados</b>. <b>No es el stock real ni un inventario físico de herramientas</b>:
          las devoluciones, bajas o pérdidas no se registran en el sistema. Por eso "tendrían a la fecha" es solo lo entregado acumulado, no lo que
          realmente existe hoy. "Empezaron con" es todo lo entregado antes de la fecha de inicio. Los totales de arriba no incluyen metros, kilos ni litros.
        </p>
      </div>

      {/* Barra de herramientas */}
      <div className={`${tarjeta} flex flex-wrap items-center gap-3 p-3`}>
        <div className="inline-flex overflow-hidden rounded-lg border border-[var(--color-border-soft)] text-sm font-bold">
          <button
            type="button"
            onClick={() => setVista("herramienta")}
            className={`inline-flex items-center gap-2 px-4 py-2 ${vista === "herramienta" ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]" : "hover:bg-[var(--color-surface-container-high)]"}`}
          >
            <Layers size={15} /> Por herramienta
          </button>
          <button
            type="button"
            onClick={() => setVista("fecha")}
            className={`inline-flex items-center gap-2 px-4 py-2 ${vista === "fecha" ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]" : "hover:bg-[var(--color-surface-container-high)]"}`}
          >
            <CalendarDays size={15} /> Por fecha
          </button>
        </div>
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-2.5 text-[var(--color-on-surface-variant)]" />
          <input className={`${campoClase} w-full pl-9`} placeholder="Buscar una herramienta…" value={filtroHerr} onChange={(e) => setFiltroHerr(e.target.value)} />
        </div>
        {trabajadores.length > 1 && (
          <select className={campoClase} value={filtroTrab} onChange={(e) => setFiltroTrab(e.target.value)}>
            <option value="">Todos los trabajadores</option>
            {trabajadores.map((t) => (
              <option key={t.id} value={t.nombre}>{t.nombre}</option>
            ))}
          </select>
        )}
        {vista === "fecha" && (
          <button type="button" onClick={() => setMasNuevoPrimero((v) => !v)} className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border-soft)] px-3 py-2 text-sm font-semibold hover:border-[var(--color-primary)]">
            <ArrowDownUp size={15} /> {masNuevoPrimero ? "Más reciente primero" : "Más antiguo primero"}
          </button>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={trabajadores.length === 0}
            onClick={onExcel}
            title="Una tabla clara por trabajador: tenía al inicio, entregado y tendría a la fecha"
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-[var(--color-on-primary)] disabled:opacity-40"
          >
            <FileSpreadsheet size={16} /> Descargar Excel
          </button>
          <button
            type="button"
            disabled={trabajadores.length === 0}
            onClick={onExcelClasico}
            title="El mismo reporte con el formato antiguo del kardex manual (dotación y cambios)"
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border-soft)] px-3 py-2 text-xs font-bold hover:border-[var(--color-primary)] disabled:opacity-40"
          >
            Excel formato kardex antiguo
          </button>
        </div>
      </div>

      {error && <p className="text-sm text-red-500">No se pudo generar el reporte.</p>}
      {cargando && <p className={`${tarjeta} p-5 text-sm`}>Buscando las entregas…</p>}
      {!cargando && !error && trabajadores.length === 0 && (
        <p className={`${tarjeta} p-5 text-sm`}>Los trabajadores escogidos no recibieron herramientas en esas fechas.</p>
      )}
      {!cargando && trabajadores.length > 0 && filasVisibles.length === 0 && (
        <p className={`${tarjeta} p-5 text-sm`}>Ninguna entrega coincide con lo que buscas.</p>
      )}

      {/* Vista por herramienta */}
      {vista === "herramienta" &&
        trabajadoresVisibles.map((t) => (
          <section key={t.id} className={`${tarjeta} overflow-hidden`}>
            <header className="flex items-center gap-3 border-b border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] px-4 py-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-primary)] text-sm font-extrabold text-[var(--color-on-primary)]">
                {iniciales(t.nombre)}
              </span>
              <div>
                <h2 className="text-base font-extrabold leading-tight">{t.nombre}</h2>
                <p className="text-xs text-[var(--color-on-surface-variant)]">
                  {t.herramientas.length} herramienta{t.herramientas.length === 1 ? "" : "s"} ·{" "}
                  {t.herramientas.reduce((a, h) => a + h.entregas.length, 0)} entrega
                  {t.herramientas.reduce((a, h) => a + h.entregas.length, 0) === 1 ? "" : "s"} en el período
                </p>
              </div>
            </header>
            <ul className="divide-y divide-[var(--color-border-soft)]">
              {t.herramientas.map((h) => (
                <li key={h.codigo} className="grid grid-cols-1 gap-2 px-4 py-3 md:grid-cols-[minmax(200px,1fr)_minmax(250px,auto)_2fr] md:items-start">
                  <p className="text-sm font-bold">{h.nombre}</p>
                  <div className="flex items-center gap-1.5 text-sm">
                    <span title="Tenían al empezar" className="rounded-md border border-[var(--color-border-soft)] px-2 py-0.5 text-center">
                      <span className="block text-[9px] font-bold uppercase text-[var(--color-on-surface-variant)]">Empezó</span>
                      <b>{fmtNum(h.inicio)}</b>
                    </span>
                    <span className="text-[var(--color-on-surface-variant)]">+</span>
                    <span title="Entregado en el período" className="rounded-md border border-[var(--color-border-soft)] px-2 py-0.5 text-center">
                      <span className="block text-[9px] font-bold uppercase text-[var(--color-on-surface-variant)]">Entregado</span>
                      <b>{fmtNum(h.total)}</b>
                    </span>
                    <span className="text-[var(--color-on-surface-variant)]">=</span>
                    <span title="Tendrían a la fecha" className="rounded-md bg-[var(--color-primary)]/14 px-2 py-0.5 text-center text-[var(--color-primary)]">
                      <span className="block text-[9px] font-bold uppercase">Tendría</span>
                      <b className="text-base">{fmtNum(h.inicio + h.total)}</b>
                    </span>
                    <span className="text-xs text-[var(--color-on-surface-variant)]">{h.unidad.toLowerCase()}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {h.entregas.length === 0 && <span className="text-xs text-[var(--color-on-surface-variant)]">Sin entregas en este período</span>}
                    {h.entregas.map((e, i) => (
                      <span key={i} className="rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] px-2 py-1 text-xs">
                        <b>{fmtFecha(e.fecha)}</b> · {fmtNum(e.cantidad)} · <span className="text-[var(--color-on-surface-variant)]">vale {e.vale}</span>
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}

      {/* Vista por fecha */}
      {vista === "fecha" &&
        porMes.map(([mes, dias]) => {
          const [y, m] = mes.split("-").map(Number);
          const total = [...dias.values()].reduce((a, l) => a + l.length, 0);
          return (
            <section key={mes} className="space-y-2">
              <h2 className="flex items-baseline gap-2 text-lg font-extrabold">
                {MESES[m! - 1]} {y}
                <span className="text-xs font-semibold text-[var(--color-on-surface-variant)]">{total} entrega{total === 1 ? "" : "s"}</span>
              </h2>
              {[...dias.entries()].map(([dia, lista]) => (
                <div key={dia} className={`${tarjeta} overflow-hidden`}>
                  <p className="border-b border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] px-4 py-2 text-sm font-bold capitalize">
                    {tituloDia(dia)} <span className="font-normal text-[var(--color-on-surface-variant)]">· {fmtFecha(dia)}</span>
                  </p>
                  <ul className="divide-y divide-[var(--color-border-soft)]">
                    {lista.map((f, i) => (
                      <li key={i} className="grid grid-cols-1 gap-1 px-4 py-2.5 text-sm md:grid-cols-[minmax(160px,1fr)_2fr_90px_110px] md:items-center">
                        <span className="font-extrabold text-[var(--color-primary)]">{f.trabajador}</span>
                        <span className="font-semibold">{f.herramienta}</span>
                        <span>
                          <b>{fmtNum(f.cantidad)}</b> <span className="text-xs text-[var(--color-on-surface-variant)]">{f.unidad}</span>
                        </span>
                        <span className="text-xs text-[var(--color-on-surface-variant)]">vale {f.vale}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          );
        })}
    </article>
  );
}
