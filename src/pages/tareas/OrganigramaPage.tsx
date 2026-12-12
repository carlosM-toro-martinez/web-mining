import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronRight, Crown, Network, Search, UserMinus, UserPlus, X } from "lucide-react";
import { normalizeApiError } from "@/shared/api/core/apiError";
import { Modal } from "@/shared/ui/Modal";
import { useToast } from "@/shared/ui/toast/ToastProvider";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useAreasQuery, useDefinirMiembrosMutation, useAgregarSuperiorMutation, useQuitarSuperiorMutation, useOrganigramaQuery, useTareasContextoQuery } from "@/features/tareas/hooks/useTareas";
import type { Organigrama } from "@/features/tareas/model/tareas.schema";
import { inputTarea } from "@/features/tareas/components/TareaModal";

const card = "rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)]";

type Usuario = Organigrama["usuarios"][number];

function iniciales(nombre: string) {
  return nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}


interface Ctx {
  areaId: number;
  porId: Map<number, Usuario>;
  hijosDe: Map<number, Usuario[]>;
  jefesIds: Set<number>;
  puedeEditar: boolean;
  yoId: number | undefined;
  onACargo: (u: Usuario) => void;
  onQuitar: (userId: number, superiorId: number) => void;
  onSacar: (u: Usuario) => void;
}

function contarDebajo(hijosDe: Map<number, Usuario[]>, id: number): number {
  const vistos = new Set<number>();
  const pila = [...(hijosDe.get(id) ?? [])];
  while (pila.length) {
    const x = pila.pop()!;
    if (vistos.has(x.id)) continue;
    vistos.add(x.id);
    pila.push(...(hijosDe.get(x.id) ?? []));
  }
  return vistos.size;
}

// Una persona aparece bajo cada uno de sus jefes del área; `parentId` es el jefe bajo el que se dibuja.
function Nodo({ u, parentId, ctx }: { u: Usuario; parentId: number | null; ctx: Ctx }) {
  const { hijosDe, jefesIds, puedeEditar, porId } = ctx;
  const hijos = (hijosDe.get(u.id) ?? []).filter((h) => h.areaId === ctx.areaId);
  const [abierto, setAbierto] = useState(true);
  const esJefe = jefesIds.has(u.id);
  const esYo = u.id === ctx.yoId;
  const etiqueta = esJefe ? "Jefe de área" : hijos.length > 0 ? "Subjefe" : null;
  const total = contarDebajo(hijosDe, u.id);
  // Otros jefes que tiene además del bajo el que se dibuja (o todos, si es raíz del área)
  const otros = u.superiorIds.filter((id) => id !== parentId);

  return (
    <li className="relative">
      {parentId !== null ? <span className="absolute -left-4 top-6 h-px w-4 bg-[var(--color-outline-variant)]" /> : null}
      <div
        className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${
          esJefe
            ? "border-[var(--color-tertiary)]/50 bg-[var(--color-tertiary)]/8"
            : hijos.length > 0
              ? "border-[var(--color-primary)]/40 bg-[var(--color-primary)]/8"
              : "border-[var(--color-border-soft)] bg-[var(--color-surface-container)]"
        } ${esYo ? "ring-2 ring-[var(--color-primary)]" : ""}`}
      >
        {hijos.length > 0 ? (
          <button type="button" onClick={() => setAbierto(!abierto)} aria-label={abierto ? "Contraer" : "Expandir"} className="text-[var(--color-on-surface-variant)]">
            {abierto ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>
        ) : (
          <span className="w-4" />
        )}
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)]/18 text-xs font-bold text-[var(--color-primary)]">
          {iniciales(u.nombre)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">
            {u.nombre}
            {esYo ? <span className="ml-2 text-xs font-normal text-[var(--color-primary)]">(tú)</span> : null}
          </p>
          <p className="truncate text-xs text-[var(--color-on-surface-variant)]">
            {u.role.replaceAll("_", " ").toLowerCase()}
            {total > 0 ? ` · ${total} a su cargo` : ""}
          </p>
          {otros.length > 0 ? (
            <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-[var(--color-on-surface-variant)]">
              <span>{parentId === null ? "Reporta a" : "También reporta a"}</span>
              {otros.map((id) => (
                <span key={id} className="inline-flex items-center gap-1 rounded-full bg-[var(--color-surface-container-highest)] px-2 py-0.5 font-semibold text-[var(--color-on-surface)]">
                  {porId.get(id)?.nombre ?? "?"}
                  {puedeEditar && u.superiorIdsElegidos.includes(id) ? (
                    <button type="button" onClick={() => ctx.onQuitar(u.id, id)} aria-label="Quitar este jefe" className="hover:text-[var(--color-error)]">
                      <X size={11} />
                    </button>
                  ) : null}
                </span>
              ))}
            </div>
          ) : null}
        </div>
        {etiqueta ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-surface-container-highest)] px-2 py-0.5 text-[11px] font-bold">
            {esJefe ? <Crown size={11} className="text-[var(--color-tertiary)]" /> : null}
            {etiqueta}
          </span>
        ) : null}
        <Link to={`/tareas?userId=${u.id}`} className="hidden text-xs font-semibold text-[var(--color-primary)] hover:underline sm:inline">
          Ver parte
        </Link>
        {puedeEditar ? (
          <div className="flex gap-1">
            <button type="button" onClick={() => ctx.onACargo(u)} title="Poner trabajadores a su cargo" className="rounded-lg p-1.5 text-[var(--color-on-surface-variant)] hover:bg-[var(--color-primary)]/14 hover:text-[var(--color-primary)]">
              <UserPlus size={16} />
            </button>
            {!esJefe ? (
              <button type="button" onClick={() => ctx.onSacar(u)} title="Sacar de esta área" aria-label={`Sacar a ${u.nombre} del área`} className="rounded-lg p-1.5 text-[var(--color-on-surface-variant)] hover:bg-[var(--color-error)]/12 hover:text-[var(--color-error)]">
                <X size={16} />
              </button>
            ) : null}
            {parentId !== null && u.superiorIdsElegidos.includes(parentId) ? (
              <button type="button" onClick={() => ctx.onQuitar(u.id, parentId)} title="Quitar de este jefe" className="rounded-lg p-1.5 text-[var(--color-on-surface-variant)] hover:bg-[var(--color-error)]/12 hover:text-[var(--color-error)]">
                <UserMinus size={16} />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      {hijos.length > 0 && abierto ? (
        <ul className="ml-6 mt-1.5 space-y-1.5 border-l border-[var(--color-outline-variant)] pl-4">
          {hijos.map((h) => (
            <Nodo key={h.id} u={h} parentId={u.id} ctx={ctx} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export function OrganigramaPage() {
  const { user } = useAuth();
  const { showError, showSuccess } = useToast();
  const contexto = useTareasContextoQuery();
  const orgQuery = useOrganigramaQuery();
  const agregar = useAgregarSuperiorMutation();
  const quitar = useQuitarSuperiorMutation();
  const miembrosMut = useDefinirMiembrosMutation();
  const areasCompletas = useAreasQuery();
  const puedeEditar = contexto.data?.gestionaAreas ?? false;

  const [aCargoDe, setACargoDe] = useState<Usuario | null>(null);

  const org = orgQuery.data;
  const porId = useMemo(() => new Map((org?.usuarios ?? []).map((u) => [u.id, u])), [org]);
  const hijosDe = useMemo(() => {
    const m = new Map<number, Usuario[]>();
    for (const u of org?.usuarios ?? []) {
      for (const sup of u.superiorIds) m.set(sup, [...(m.get(sup) ?? []), u]);
    }
    return m;
  }, [org]);

  const errorMsg = (e: unknown) => showError(normalizeApiError(e).message || "No se pudo actualizar el organigrama.");

  if (!org) {
    return <p className="p-8 text-center text-sm text-[var(--color-on-surface-variant)]">{orgQuery.isError ? "No se pudo cargar el organigrama." : "Cargando..."}</p>;
  }

  const jefesIds = new Set(org.areas.map((a) => a.jefeId).filter((x): x is number => x !== null));
  const direccion = org.usuarios.filter((u) => u.role === "ADMIN" || u.role === "SUPERINTENDENTE");
  const direccionIds = new Set(direccion.map((u) => u.id));
  const sinArea = org.usuarios.filter((u) => u.areaId === null && !direccionIds.has(u.id));

  const ctxDe = (areaId: number): Ctx => ({
    areaId,
    porId,
    hijosDe,
    jefesIds,
    puedeEditar,
    yoId: user?.id,
    onACargo: setACargoDe,
    onSacar: (u) =>
      !areasCompletas.data
        ? undefined
        : miembrosMut.mutate(
        { id: areaId, userIds: (areasCompletas.data ?? []).find((a) => a.id === areaId)?.miembros.filter((x) => x.id !== u.id).map((x) => x.id) ?? [] },
        { onSuccess: () => showSuccess(`${u.nombre} salió del área.`), onError: errorMsg }
      ),
    onQuitar: (userId, superiorId) =>
      quitar.mutate({ userId, superiorId }, { onSuccess: () => showSuccess("Listo."), onError: errorMsg })
  });

  return (
    <section className="space-y-5 text-[var(--color-on-surface)]">
      <header className={`${card} p-5`}>
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-[var(--color-primary)]/14 p-2.5 text-[var(--color-primary)]">
            <Network size={22} />
          </div>
          <div>
            <h1 className="font-headline text-2xl font-extrabold sm:text-3xl">Organigrama</h1>
            <p className="mt-1 max-w-3xl text-sm text-[var(--color-on-surface-variant)]">
              Cada persona ve y asigna tareas a todos los que cuelgan de ella. Una persona puede tener más de un jefe. Quien no tiene jefe elegido reporta al jefe de su área.
              {puedeEditar ? " Usa el botón + para poner gente a cargo de alguien." : " Solo quien administra las áreas puede modificarlo."}
            </p>
            {puedeEditar ? (
              <Link to="/tareas/areas" className="mt-2 inline-block text-sm font-semibold text-[var(--color-primary)] hover:underline">
                Elegir jefes y trabajadores de cada área
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      {/* Dirección */}
      <div className="flex justify-center">
        <div className="rounded-xl border border-[var(--color-primary)]/50 bg-[var(--color-primary)]/10 px-8 py-3 text-center">
          <p className="font-headline text-lg font-extrabold">Dirección</p>
          {direccion.length > 0 ? (
            <div className="mt-2 flex flex-wrap justify-center gap-1.5">
              {direccion.map((u) => (
                <span key={u.id} className="rounded-full bg-[var(--color-surface-container-highest)] px-3 py-1 text-xs font-semibold">
                  {u.nombre}
                  <span className="ml-1.5 font-normal text-[var(--color-on-surface-variant)]">{u.role === "ADMIN" ? "admin" : "superintendente"}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--color-on-surface-variant)]">Administrador y superintendente</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {org.areas.map((a) => {
          const miembros = org.usuarios.filter((u) => u.areaId === a.id);
          // Raíz del área: nadie de su misma área está por encima
          const raices = miembros.filter((u) => !u.superiorIds.some((id) => porId.get(id)?.areaId === a.id));
          const ctx = ctxDe(a.id);
          return (
            <article key={a.id} className={`${card} p-5`}>
              <div className="mb-3 flex items-baseline justify-between">
                <h2 className="font-headline text-xl font-bold">{a.nombre}</h2>
                <span className="text-xs text-[var(--color-on-surface-variant)]">{miembros.length} personas</span>
              </div>
              {a.jefeId === null ? (
                <p className="mb-3 rounded-lg bg-[var(--color-warning)]/10 px-3 py-2 text-xs text-[var(--color-warning)]">
                  Esta área aún no tiene jefe. {puedeEditar ? "Elígelo en Áreas de trabajo." : ""}
                </p>
              ) : null}
              {miembros.length === 0 ? (
                <p className="py-4 text-center text-sm text-[var(--color-on-surface-variant)]">Sin trabajadores.</p>
              ) : (
                <ul className="space-y-1.5">
                  {raices.map((u) => (
                    <Nodo key={u.id} u={u} parentId={null} ctx={ctx} />
                  ))}
                </ul>
              )}
            </article>
          );
        })}

        {sinArea.length > 0 ? (
          <article className={`${card} p-5`}>
            <h2 className="mb-1 font-headline text-xl font-bold">Sin área</h2>
            <p className="mb-3 text-xs text-[var(--color-on-surface-variant)]">Aún no pertenecen a ninguna área. Agrégalos en Áreas de trabajo.</p>
            <ul className="space-y-1.5">
              {sinArea.map((u) => (
                <li key={u.id} className="flex items-center gap-3 rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container)] px-3 py-2 text-sm">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-surface-container-highest)] text-xs font-bold">{iniciales(u.nombre)}</div>
                  <span className="flex-1 truncate">{u.nombre}</span>
                  <span className="text-xs text-[var(--color-on-surface-variant)]">{u.role.replaceAll("_", " ").toLowerCase()}</span>
                </li>
              ))}
            </ul>
          </article>
        ) : null}
      </div>

      {aCargoDe ? (
        <ElegirACargo
          jefe={aCargoDe}
          org={org}
          porId={porId}
          jefesIds={jefesIds}
          guardando={agregar.isPending}
          onClose={() => setACargoDe(null)}
          onGuardar={(ids) =>
            agregar.mutate(
              { userIds: ids, superiorId: aCargoDe.id },
              {
                onSuccess: () => {
                  setACargoDe(null);
                  showSuccess(`Ahora ${ids.length === 1 ? "está" : "están"} a cargo de ${aCargoDe.nombre}.`);
                },
                onError: errorMsg
              }
            )
          }
        />
      ) : null}
    </section>
  );
}

function ElegirACargo({
  jefe,
  org,
  porId,
  jefesIds,
  guardando,
  onClose,
  onGuardar
}: {
  jefe: Usuario;
  org: Organigrama;
  porId: Map<number, Usuario>;
  jefesIds: Set<number>;
  guardando: boolean;
  onClose: () => void;
  onGuardar: (ids: number[]) => void;
}) {
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [q, setQ] = useState("");

  // Quienes están por encima de este puesto (por cualquier camino) no pueden quedar debajo.
  const encima = useMemo(() => {
    const s = new Set<number>();
    const pila = [...(porId.get(jefe.id)?.superiorIds ?? [])];
    while (pila.length) {
      const x = pila.pop()!;
      if (s.has(x)) continue;
      s.add(x);
      pila.push(...(porId.get(x)?.superiorIds ?? []));
    }
    return s;
  }, [jefe.id, porId]);

  const nombreArea = (id: number | null) => org.areas.find((a) => a.id === id)?.nombre ?? "Sin área";
  const candidatos = org.usuarios
    .filter((u) => u.id !== jefe.id && !jefesIds.has(u.id) && !encima.has(u.id))
    .filter((u) => !q.trim() || u.nombre.toLowerCase().includes(q.trim().toLowerCase()));

  const alternar = (id: number) =>
    setSel((prev) => {
      const sig = new Set(prev);
      if (sig.has(id)) sig.delete(id);
      else sig.add(id);
      return sig;
    });

  return (
    <Modal titulo={`A cargo de ${jefe.nombre}`} descripcion="Marca a quienes pasan a depender también de esta persona. Si ya tenían otro jefe, lo conservan." onClose={onClose} anchoClassName="max-w-lg">
      <div className="relative mt-4">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-on-surface-variant)]" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar trabajador" className={`${inputTarea} pl-9`} />
      </div>
      <ul className="mt-3 max-h-[50vh] divide-y divide-[var(--color-border-soft)] overflow-y-auto rounded-lg border border-[var(--color-border-soft)]">
        {candidatos.map((u) => {
          const yaEsta = u.superiorIds.includes(jefe.id);
          const jefes = u.superiorIds.map((id) => porId.get(id)?.nombre).filter(Boolean).join(", ");
          return (
            <li key={u.id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm hover:bg-[var(--color-surface-container)]">
                <input type="checkbox" checked={sel.has(u.id)} onChange={() => alternar(u.id)} className="h-4 w-4 accent-[var(--color-primary)]" disabled={yaEsta} />
                <span className="flex-1">{u.nombre}</span>
                <span className="text-xs text-[var(--color-on-surface-variant)]">
                  {yaEsta ? "ya está a su cargo" : `${nombreArea(u.areaId)}${jefes ? ` · con ${jefes}` : ""}`}
                </span>
              </label>
            </li>
          );
        })}
        {candidatos.length === 0 ? <li className="p-4 text-center text-sm text-[var(--color-on-surface-variant)]">Sin resultados</li> : null}
      </ul>
      <div className="mt-4 flex items-center justify-between gap-2">
        <span className="text-xs text-[var(--color-on-surface-variant)]">{sel.size} seleccionados</span>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-[var(--color-border-soft)] px-4 py-2 text-sm font-semibold hover:bg-[var(--color-surface-container-highest)]">
            Cancelar
          </button>
          <button
            type="button"
            disabled={guardando || sel.size === 0}
            onClick={() => onGuardar([...sel])}
            className="rounded-lg bg-[var(--color-primary)] px-5 py-2 text-sm font-bold text-[var(--color-on-primary)] hover:opacity-90 disabled:opacity-50"
          >
            {guardando ? "Guardando..." : "Poner a su cargo"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
