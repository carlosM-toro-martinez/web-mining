import { useMemo, useState, type FormEvent } from "react";
import { Crown, Download, KeyRound, Plus, Search, Trash2, Upload, UsersRound, X } from "lucide-react";
import * as XLSX from "xlsx";
import { AutocompleteSelect } from "@/shared/ui/AutocompleteSelect";
import { normalizeSpreadsheetRow, readSpreadsheetSheets } from "@/shared/lib/spreadsheetImport";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useUpdateUserMutation } from "@/features/auth/hooks/useUsersManagement";
import { normalizeApiError } from "@/shared/api/core/apiError";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { Modal } from "@/shared/ui/Modal";
import { useToast } from "@/shared/ui/toast/ToastProvider";
import {
  useActualizarAreaMutation,
  useAreasQuery,
  useCrearAreaMutation,
  useDefinirMiembrosMutation,
  useDefinirPedidoresMutation,
  useEliminarAreaMutation,
  useUsuariosAreasQuery
} from "@/features/tareas/hooks/useTareas";
import type { Area } from "@/features/tareas/model/tareas.schema";
import { inputTarea } from "@/features/tareas/components/TareaModal";

const card = "rounded-xl border border-[var(--color-border-soft)] bg-[var(--color-surface-container-low)]";

export function TareasAreasPage() {
  const { showError, showSuccess } = useToast();
  const areasQuery = useAreasQuery();
  const usuariosQuery = useUsuariosAreasQuery();
  const crear = useCrearAreaMutation();
  const actualizar = useActualizarAreaMutation();
  const eliminar = useEliminarAreaMutation();
  const miembros = useDefinirMiembrosMutation();
  const pedidores = useDefinirPedidoresMutation();
  const { isAdmin } = useAuth();
  const [accesoDe, setAccesoDe] = useState<{ id: number; nombre: string; email: string } | null>(null);

  const [nuevaNombre, setNuevaNombre] = useState("");
  const [editandoMiembros, setEditandoMiembros] = useState<Area | null>(null);
  const [aBorrar, setABorrar] = useState<Area | null>(null);

  const areas = areasQuery.data ?? [];
  const usuarios = usuariosQuery.data ?? [];
  const opcionesUsuarios = useMemo(
    () => usuarios.map((u) => ({ id: String(u.id), label: u.nombre, searchText: u.role })),
    [usuarios]
  );
  const error = (e: unknown, def: string) => showError(normalizeApiError(e).message || def);

  function agregarArea(e: FormEvent) {
    e.preventDefault();
    const nombre = nuevaNombre.trim();
    if (nombre.length < 2) return;
    crear.mutate(
      { nombre },
      {
        onSuccess: () => {
          setNuevaNombre("");
          showSuccess(`Área "${nombre}" creada.`);
        },
        onError: (err) => error(err, "No se pudo crear el área.")
      }
    );
  }

  return (
    <section className="space-y-5 text-[var(--color-on-surface)]">
      <header className={`${card} p-5`}>
        <h1 className="font-headline text-2xl font-extrabold sm:text-3xl">Áreas de trabajo</h1>
        <p className="mt-1 max-w-3xl text-sm text-[var(--color-on-surface-variant)]">
          Cada área tiene un jefe que ve los partes de su gente y les asigna tareas. Un trabajador pertenece a una sola área. La cabeza (administrador y
          superintendente) ve todas.
        </p>
        <form onSubmit={agregarArea} className="mt-4 flex flex-wrap gap-2">
          <input
            value={nuevaNombre}
            onChange={(e) => setNuevaNombre(e.target.value)}
            placeholder="Nombre de la nueva área"
            maxLength={80}
            className={`${inputTarea} max-w-xs`}
          />
          <button
            type="submit"
            disabled={crear.isPending || nuevaNombre.trim().length < 2}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-[var(--color-on-primary)] hover:opacity-90 disabled:opacity-50"
          >
            <Plus size={16} /> Agregar área
          </button>
        </form>
        {isAdmin ? <PlantillaAccesos areas={areas} /> : null}
      </header>

      {areasQuery.isLoading ? (
        <p className="p-8 text-center text-sm text-[var(--color-on-surface-variant)]">Cargando...</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {areas.map((a) => (
            <article key={a.id} className={`${card} p-5 ${a.activo ? "" : "opacity-60"}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-headline text-xl font-bold">{a.nombre}</h2>
                  <p className="text-xs text-[var(--color-on-surface-variant)]">
                    {a.miembros.length} {a.miembros.length === 1 ? "trabajador" : "trabajadores"}
                    {a.activo ? "" : " · Inactiva"}
                  </p>
                  <label className="mt-1 flex items-center gap-2 text-xs text-[var(--color-on-surface-variant)]">
                    Sigla de sus pedidos
                    <input
                      key={a.codigo ?? ""}
                      defaultValue={a.codigo ?? ""}
                      maxLength={6}
                      aria-label={`Sigla de ${a.nombre}`}
                      onBlur={(e) => {
                        const valor = e.target.value.trim().toUpperCase();
                        if (!valor || valor === (a.codigo ?? "")) return;
                        actualizar.mutate(
                          { id: a.id, body: { codigo: valor } },
                          {
                            onSuccess: () => showSuccess(`Los pedidos de ${a.nombre} ahora se ven como ${valor} n/fecha`),
                            onError: (err) => error(err, "No se pudo cambiar la sigla.")
                          }
                        );
                      }}
                      className="w-20 rounded-md border border-[var(--color-border-soft)] bg-[var(--color-surface-container-lowest)] px-2 py-1 text-sm font-bold uppercase text-[var(--color-on-surface)]"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => setABorrar(a)}
                  aria-label={`Eliminar ${a.nombre}`}
                  className="rounded-lg p-2 text-[var(--color-on-surface-variant)] hover:bg-[var(--color-error)]/12 hover:text-[var(--color-error)]"
                >
                  <Trash2 size={16} />
                </button>
              </div>

              <label className="mt-4 block text-sm">
                <span className="mb-1 flex items-center gap-1.5 font-semibold">
                  <Crown size={14} className="text-[var(--color-tertiary)]" /> Jefe de área
                </span>
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <AutocompleteSelect
                      value={a.jefe ? String(a.jefe.id) : ""}
                      onChange={(valor) => {
                        // Escribir para buscar no debe quitar al jefe: solo cambia al elegir a alguien
                        if (!valor || valor === String(a.jefe?.id ?? "")) return;
                        actualizar.mutate(
                          { id: a.id, body: { jefeId: Number(valor) } },
                          {
                            onSuccess: () => showSuccess("Jefe actualizado."),
                            onError: (err) => error(err, "No se pudo cambiar el jefe.")
                          }
                        );
                      }}
                      options={opcionesUsuarios}
                      placeholder="Buscar por nombre..."
                      maxVisibleOptions={40}
                      className={inputTarea}
                    />
                  </div>
                  {a.jefe ? (
                    <button
                      type="button"
                      title="Dejar el área sin jefe"
                      aria-label="Dejar el área sin jefe"
                      onClick={() =>
                        actualizar.mutate(
                          { id: a.id, body: { jefeId: null } },
                          { onSuccess: () => showSuccess("El área quedó sin jefe."), onError: (err) => error(err, "No se pudo quitar el jefe.") }
                        )
                      }
                      className="rounded-lg border border-[var(--color-border-soft)] p-2.5 text-[var(--color-on-surface-variant)] hover:bg-[var(--color-error)]/12 hover:text-[var(--color-error)]"
                    >
                      <X size={15} />
                    </button>
                  ) : null}
                </div>
              </label>

              {a.jefe ? (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--color-surface-container-high)] px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{a.jefe.email ?? "—"}</p>
                    {a.jefe.email?.endsWith("@marte.local") ? (
                      <p className="font-semibold text-[var(--color-warning)]">Correo provisional: falta ponerle el suyo</p>
                    ) : (
                      <p className="text-[var(--color-on-surface-variant)]">Correo con el que entra al sistema</p>
                    )}
                  </div>
                  {isAdmin ? (
                    <button
                      type="button"
                      onClick={() => setAccesoDe({ id: a.jefe!.id, nombre: a.jefe!.nombre, email: a.jefe!.email ?? "" })}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-primary)]/50 px-3 py-1.5 font-semibold text-[var(--color-primary)] hover:bg-[var(--color-primary)]/10"
                    >
                      <KeyRound size={13} /> Correo y contraseña
                    </button>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap gap-1.5">
                {a.miembros.length === 0 ? (
                  <span className="text-xs text-[var(--color-on-surface-variant)]">Sin trabajadores todavía.</span>
                ) : (
                  a.miembros.map((m) => (
                    <span
                      key={m.id}
                      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs ${
                        a.jefe?.id === m.id ? "bg-[var(--color-tertiary)]/18 font-bold text-[var(--color-tertiary)]" : "bg-[var(--color-surface-container-high)]"
                      }`}
                    >
                      {m.nombre}
                      {a.jefe?.id !== m.id ? (
                        <button
                          type="button"
                          title={`Sacar a ${m.nombre} de ${a.nombre}`}
                          aria-label={`Sacar a ${m.nombre} de ${a.nombre}`}
                          disabled={miembros.isPending}
                          onClick={() =>
                            miembros.mutate(
                              { id: a.id, userIds: a.miembros.filter((x) => x.id !== m.id).map((x) => x.id) },
                              { onSuccess: () => showSuccess(`${m.nombre} salió de ${a.nombre}.`), onError: (err) => error(err, "No se pudo sacar del área.") }
                            )
                          }
                          className="ml-1.5 align-middle text-[var(--color-on-surface-variant)] hover:text-[var(--color-error)]"
                        >
                          <X size={12} />
                        </button>
                      ) : null}
                    </span>
                  ))
                )}
              </div>

              <div className="mt-4 rounded-lg border border-[var(--color-border-soft)] p-3">
                <p className="text-sm font-semibold">También pueden hacer pedidos de esta área</p>
                <p className="mb-2 text-xs text-[var(--color-on-surface-variant)]">Solo de {a.nombre}, nunca de otras. El jefe ya puede.</p>
                <div className="flex flex-wrap gap-1.5">
                  {a.pedidores.length === 0 ? <span className="text-xs text-[var(--color-on-surface-variant)]">Nadie más por ahora.</span> : null}
                  {a.pedidores.map((m) => (
                    <span key={m.id} className="inline-flex items-center rounded-full bg-[var(--color-primary)]/14 px-2.5 py-1 text-xs font-semibold text-[var(--color-primary)]">
                      {m.nombre}
                      <button
                        type="button"
                        title={`Quitar a ${m.nombre}`}
                        aria-label={`Quitar permiso de pedidos a ${m.nombre}`}
                        disabled={pedidores.isPending}
                        onClick={() =>
                          pedidores.mutate(
                            { id: a.id, userIds: a.pedidores.filter((x) => x.id !== m.id).map((x) => x.id) },
                            { onSuccess: () => showSuccess(`${m.nombre} ya no hace pedidos de ${a.nombre}.`), onError: (err) => error(err, "No se pudo quitar.") }
                          )
                        }
                        className="ml-1.5 hover:text-[var(--color-error)]"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="mt-2">
                  <AutocompleteSelect
                    value=""
                    onChange={(valor) => {
                      const id = Number(valor);
                      if (!id || a.pedidores.some((x) => x.id === id) || a.jefe?.id === id) return;
                      pedidores.mutate(
                        { id: a.id, userIds: [...a.pedidores.map((x) => x.id), id] },
                        {
                          onSuccess: () => showSuccess(`Ahora puede hacer pedidos de ${a.nombre}.`),
                          onError: (err) => error(err, "No se pudo agregar.")
                        }
                      );
                    }}
                    options={opcionesUsuarios}
                    placeholder="Agregar persona (buscar por nombre)..."
                    maxVisibleOptions={40}
                    className={inputTarea}
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setEditandoMiembros(a)}
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] px-3 py-2 text-sm font-semibold hover:border-[var(--color-primary)]"
                >
                  <UsersRound size={15} /> Elegir trabajadores
                </button>
                <button
                  type="button"
                  onClick={() =>
                    actualizar.mutate(
                      { id: a.id, body: { activo: !a.activo } },
                      { onError: (err) => error(err, "No se pudo actualizar el área.") }
                    )
                  }
                  className="rounded-lg border border-[var(--color-border-soft)] px-3 py-2 text-sm font-semibold text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container-highest)]"
                >
                  {a.activo ? "Desactivar" : "Activar"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {editandoMiembros ? (
        <MiembrosModal
          area={editandoMiembros}
          usuarios={usuarios}
          nombresAreas={new Map(areas.map((a) => [a.id, a.nombre]))}
          guardando={miembros.isPending}
          onClose={() => setEditandoMiembros(null)}
          onGuardar={(ids) =>
            miembros.mutate(
              { id: editandoMiembros.id, userIds: ids },
              {
                onSuccess: () => {
                  setEditandoMiembros(null);
                  showSuccess("Trabajadores del área actualizados.");
                },
                onError: (err) => error(err, "No se pudo guardar.")
              }
            )
          }
        />
      ) : null}

      <ConfirmDialog
        open={aBorrar !== null}
        title="Eliminar área"
        tone="danger"
        confirmLabel="Eliminar"
        isLoading={eliminar.isPending}
        onCancel={() => setABorrar(null)}
        onConfirm={() => {
          if (!aBorrar) return;
          eliminar.mutate(aBorrar.id, {
            onSuccess: () => {
              setABorrar(null);
              showSuccess("Área eliminada.");
            },
            onError: (err) => {
              setABorrar(null);
              error(err, "No se pudo eliminar el área.");
            }
          });
        }}
      >
        ¿Eliminar el área <strong>{aBorrar?.nombre}</strong>? Solo se puede si no tiene trabajadores; las tareas ya registradas se conservan.
      </ConfirmDialog>
      {accesoDe ? <AccesoJefeModal usuario={accesoDe} onClose={() => setAccesoDe(null)} /> : null}
    </section>
  );
}

function MiembrosModal({
  area,
  usuarios,
  nombresAreas,
  guardando,
  onClose,
  onGuardar
}: {
  area: Area;
  usuarios: Array<{ id: number; nombre: string; role: string; areaId: number | null }>;
  nombresAreas: Map<number, string>;
  guardando: boolean;
  onClose: () => void;
  onGuardar: (ids: number[]) => void;
}) {
  const [seleccion, setSeleccion] = useState<Set<number>>(new Set(area.miembros.map((m) => m.id)));
  const [busqueda, setBusqueda] = useState("");

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return usuarios.filter((u) => !q || u.nombre.toLowerCase().includes(q));
  }, [usuarios, busqueda]);

  const alternar = (id: number) =>
    setSeleccion((prev) => {
      const sig = new Set(prev);
      if (sig.has(id)) sig.delete(id);
      else sig.add(id);
      return sig;
    });

  return (
    <Modal titulo={`Trabajadores de ${area.nombre}`} descripcion="Marca quiénes pertenecen a esta área. Si ya estaban en otra, pasan a esta." onClose={onClose} anchoClassName="max-w-lg">
      <div className="relative mt-4">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-on-surface-variant)]" />
        <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar trabajador" className={`${inputTarea} pl-9`} />
      </div>
      <ul className="mt-3 max-h-[50vh] divide-y divide-[var(--color-border-soft)] overflow-y-auto rounded-lg border border-[var(--color-border-soft)]">
        {visibles.map((u) => {
          const otraArea = u.areaId && u.areaId !== area.id ? nombresAreas.get(u.areaId) : null;
          return (
            <li key={u.id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm hover:bg-[var(--color-surface-container)]">
                <input type="checkbox" checked={seleccion.has(u.id)} onChange={() => alternar(u.id)} className="h-4 w-4 accent-[var(--color-primary)]" />
                <span className="flex-1">{u.nombre}</span>
                {otraArea ? <span className="text-xs text-[var(--color-on-surface-variant)]">hoy en {otraArea}</span> : null}
              </label>
            </li>
          );
        })}
        {visibles.length === 0 ? <li className="p-4 text-center text-sm text-[var(--color-on-surface-variant)]">Sin resultados</li> : null}
      </ul>
      <div className="mt-4 flex items-center justify-between gap-2">
        <span className="text-xs text-[var(--color-on-surface-variant)]">{seleccion.size} seleccionados</span>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-[var(--color-border-soft)] px-4 py-2 text-sm font-semibold hover:bg-[var(--color-surface-container-highest)]">
            Cancelar
          </button>
          <button
            type="button"
            disabled={guardando}
            onClick={() => onGuardar([...seleccion])}
            className="rounded-lg bg-[var(--color-primary)] px-5 py-2 text-sm font-bold text-[var(--color-on-primary)] hover:opacity-90 disabled:opacity-50"
          >
            {guardando ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </div>
    </Modal>
  );
}


function AccesoJefeModal({ usuario, onClose }: { usuario: { id: number; nombre: string; email: string }; onClose: () => void }) {
  const { showError, showSuccess } = useToast();
  const qc = useQueryClient();
  const actualizar = useUpdateUserMutation();
  const [email, setEmail] = useState(usuario.email.endsWith("@marte.local") ? "" : usuario.email);
  const [password, setPassword] = useState("");
  const [ver, setVer] = useState(false);

  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());
  const cambiaEmail = email.trim() !== "" && email.trim() !== usuario.email;
  const cambiaPass = password !== "";
  const passOk = !cambiaPass || password.length >= 6;
  const puede = emailOk && passOk && (cambiaEmail || cambiaPass) && !actualizar.isPending;

  function guardar(e: FormEvent) {
    e.preventDefault();
    if (!puede) return;
    actualizar.mutate(
      { id: usuario.id, payload: { ...(cambiaEmail ? { email: email.trim() } : {}), ...(cambiaPass ? { password } : {}) } },
      {
        onSuccess: () => {
          void qc.invalidateQueries({ queryKey: ["tareas"] });
          showSuccess(`Acceso de ${usuario.nombre} actualizado.`);
          onClose();
        },
        onError: (err) => showError(normalizeApiError(err).message || "No se pudo guardar.")
      }
    );
  }

  return (
    <Modal titulo={`Acceso de ${usuario.nombre}`} descripcion="Con este correo y contraseña entrará al sistema. Si ya tenía sesión abierta, se le cerrará." onClose={onClose} anchoClassName="max-w-md">
      <form onSubmit={guardar} className="mt-4 space-y-4">
        <label className="block text-sm">
          <span className="mb-1 block font-semibold">Correo</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="correo@ejemplo.com" autoComplete="off" className={inputTarea} />
          <span className="mt-1 block text-xs text-[var(--color-on-surface-variant)]">Hoy: {usuario.email}</span>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-semibold">Contraseña nueva</span>
          <div className="flex gap-2">
            <input type={ver ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" autoComplete="new-password" className={inputTarea} />
            <button type="button" onClick={() => setVer((v) => !v)} className="rounded-lg border border-[var(--color-border-soft)] px-3 text-xs font-semibold">
              {ver ? "Ocultar" : "Ver"}
            </button>
          </div>
          {cambiaPass && !passOk ? <span className="mt-1 block text-xs text-[var(--color-error)]">Debe tener al menos 6 caracteres.</span> : null}
          <span className="mt-1 block text-xs text-[var(--color-on-surface-variant)]">Déjala vacía si solo quieres cambiar el correo.</span>
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-[var(--color-border-soft)] px-4 py-2 text-sm font-semibold hover:bg-[var(--color-surface-container-highest)]">
            Cancelar
          </button>
          <button type="submit" disabled={!puede} className="rounded-lg bg-[var(--color-primary)] px-5 py-2 text-sm font-bold text-[var(--color-on-primary)] hover:opacity-90 disabled:opacity-50">
            {actualizar.isPending ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}


// Excel para llenar los correos y contraseñas de los jefes de área y subirlo de una vez.
// Las contraseñas actuales no se pueden leer (se guardan cifradas): la plantilla lleva el correo actual y columnas vacías para lo nuevo.
function PlantillaAccesos({ areas }: { areas: Area[] }) {
  const { showError, showSuccess } = useToast();
  const qc = useQueryClient();
  const actualizar = useUpdateUserMutation();
  const [subiendo, setSubiendo] = useState(false);

  function descargar() {
    const filas = areas
      .filter((a) => a.jefe)
      .map((a) => ({
        ID: a.jefe!.id,
        Área: a.nombre,
        Jefe: a.jefe!.nombre,
        "Correo actual": a.jefe!.email ?? "",
        Estado: a.jefe!.email?.endsWith("@marte.local") ? "Provisional" : "Ya tiene correo",
        "Correo nuevo": "",
        "Contraseña nueva": ""
      }));
    const hoja = XLSX.utils.json_to_sheet(filas);
    hoja["!cols"] = [{ wch: 6 }, { wch: 22 }, { wch: 28 }, { wch: 42 }, { wch: 16 }, { wch: 34 }, { wch: 20 }];
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, "Jefes de área");
    XLSX.writeFile(libro, "accesos_jefes_de_area.xlsx");
  }

  async function subir(archivo: File | undefined) {
    if (!archivo) return;
    setSubiendo(true);
    try {
      const hojas = await readSpreadsheetSheets(archivo);
      const filas = (hojas[0]?.rows ?? []).map(normalizeSpreadsheetRow);
      let ok = 0;
      const fallos: string[] = [];
      for (const f of filas) {
        const id = Number(f["id"]);
        const email = (f["correonuevo"] ?? "").trim();
        const password = f["contrasenanueva"] ?? "";
        if (!id || (!email && !password)) continue;
        try {
          await actualizar.mutateAsync({ id, payload: { ...(email ? { email } : {}), ...(password ? { password } : {}) } });
          ok += 1;
        } catch (err) {
          fallos.push(`${f["jefe"] || id}: ${normalizeApiError(err).message}`);
        }
      }
      void qc.invalidateQueries({ queryKey: ["tareas"] });
      if (ok > 0) showSuccess(`${ok} ${ok === 1 ? "jefe actualizado" : "jefes actualizados"}.`);
      if (fallos.length > 0) showError(`No se pudo: ${fallos.join(" · ")}`);
      if (ok === 0 && fallos.length === 0) showError("No encontré filas con correo o contraseña nueva.");
    } catch {
      showError("No se pudo leer el archivo. Usa la plantilla descargada.");
    } finally {
      setSubiendo(false);
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--color-border-soft)] pt-4">
      <p className="mr-2 text-xs text-[var(--color-on-surface-variant)]">Correos y contraseñas de los jefes, todos de una vez:</p>
      <button type="button" onClick={descargar} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-primary)]/50 px-3 py-2 text-xs font-semibold text-[var(--color-primary)] hover:bg-[var(--color-primary)]/10">
        <Download size={14} /> Descargar Excel
      </button>
      <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--color-primary)]/50 px-3 py-2 text-xs font-semibold text-[var(--color-primary)] hover:bg-[var(--color-primary)]/10 ${subiendo ? "pointer-events-none opacity-50" : ""}`}>
        <Upload size={14} /> {subiendo ? "Guardando..." : "Subir Excel completado"}
        <input
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => {
            void subir(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
    </div>
  );
}
