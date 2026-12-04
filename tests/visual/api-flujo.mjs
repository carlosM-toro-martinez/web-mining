// Prueba de API del flujo entregar → devolver → responder → aprobar, y de alcance estricto.
const API = process.env.API_URL ?? "http://localhost:3100";
const login = async (c) => (await (await fetch(`${API}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: `demo.${c}@demo.marte.local`, password: "Demo1234!" }) })).json()).data.accessToken;
const call = async (t, m, u, b) => { const r = await fetch(`${API}${u}`, { method: m, headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
let ok = 0, mal = 0;
const check = (n, c, x = "") => { (c ? ok++ : mal++); console.log(`${c ? "OK " : "XX "} ${n} ${c ? "" : JSON.stringify(x).slice(0, 300)}`); };

const luis = await login("luis"), elena = await login("elena"), marcos = await login("marcos"), rosa = await login("rosa"), carla = await login("carla");
const dia = "2026-12-03";
// Una tarea del día para luis y entrega
let r = await call(luis, "POST", "/api/tareas/tareas", { titulo: "Prueba flujo revisión", fecha: dia, prioridad: "MEDIA" });
check("luis crea tarea", r.s === 201, r);
r = await call(luis, "POST", "/api/tareas/parte/entregar", { fecha: dia });
check("luis entrega", r.s === 200 || r.s === 409, r);
let n = await call(elena, "GET", "/api/notificaciones");
check("elena recibe aviso de entrega", n.j.data.items.some((x) => x.tipo === "PARTE_ENTREGADO" && x.titulo.includes("Demo Luis")), n.j);
n = await call(marcos, "GET", "/api/notificaciones");
check("marcos (segundo jefe) recibe aviso", n.j.data.items.some((x) => x.tipo === "PARTE_ENTREGADO" && x.titulo.includes("Demo Luis")), n.j);

r = await call(elena, "POST", "/api/tareas/parte/revisar", { fecha: dia, userId: undefined, accion: "devolver", comentario: "x" });
check("devolver sin userId falla 400", r.s === 400);
const idLuis = (await call(luis, "GET", `/api/tareas/parte?fecha=${dia}`)).j.data.usuario.id;
r = await call(elena, "POST", "/api/tareas/parte/revisar", { fecha: dia, userId: idLuis, accion: "devolver" });
check("devolver sin motivo => 400", r.s === 400, r);
r = await call(rosa, "POST", "/api/tareas/parte/revisar", { fecha: dia, userId: idLuis, accion: "devolver", comentario: "Falta detalle de horas" });
check("rosa (no es su jefa) no puede devolver => 403", r.s === 403, r);
r = await call(marcos, "POST", "/api/tareas/parte/revisar", { fecha: dia, userId: idLuis, accion: "devolver", comentario: "Falta detallar el horario de la tarea de campo." });
check("marcos (jefe) devuelve con motivo", r.s === 200 && r.j.data.parte.estado === "BORRADOR" && r.j.data.comentarios.at(-1).tipo === "DEVOLUCION", r);
n = await call(luis, "GET", "/api/notificaciones");
check("luis recibe aviso de devolución con el motivo", n.j.data.items.some((x) => x.tipo === "PARTE_DEVUELTO" && x.mensaje?.includes("horario")), n.j);
check("luis tiene no leídas", n.j.data.noLeidas > 0);
const idN = n.j.data.items[0].id;
await call(luis, "POST", `/api/notificaciones/${idN}/leer`);
n = await call(luis, "GET", "/api/notificaciones");
check("marcar leída baja el contador", n.j.data.items.find((x) => x.id === idN).leida === true);

r = await call(luis, "POST", "/api/tareas/parte/comentarios", { fecha: dia, userId: idLuis, texto: "Entendido, lo corrijo ahora." });
check("luis responde en su parte", r.s === 200 && r.j.data.comentarios.at(-1).esMio, r);
n = await call(marcos, "GET", "/api/notificaciones");
check("marcos recibe la respuesta", n.j.data.items.some((x) => x.tipo === "PARTE_MENSAJE"), n.j);
r = await call(carla, "POST", "/api/tareas/parte/comentarios", { fecha: dia, userId: idLuis, texto: "intruso" });
check("carla (ajena) no puede escribir => 403", r.s === 403, r);

r = await call(luis, "POST", "/api/tareas/parte/entregar", { fecha: dia });
check("luis vuelve a entregar", r.s === 200, r);
r = await call(elena, "POST", "/api/tareas/parte/revisar", { fecha: dia, userId: idLuis, accion: "revisar", comentario: "Todo conforme." });
check("elena (superior directa) aprueba", r.s === 200 && r.j.data.parte.estado === "REVISADO", r);
n = await call(luis, "GET", "/api/notificaciones");
check("luis recibe aviso de aprobación", n.j.data.items.some((x) => x.tipo === "PARTE_REVISADO"), n.j);

// Tabla de partes
let t = await call(elena, "GET", `/api/tareas/partes?ambito=equipo&desde=2026-11-01&hasta=2026-12-03`);
check("elena ve tabla del equipo", t.s === 200 && t.j.data.filas.length > 0 && t.j.data.filas.every((f) => f.userId !== undefined), t);
t = await call(elena, "GET", `/api/tareas/partes?ambito=equipo&desde=2026-11-01&hasta=2026-12-03&estado=DEVUELTO`);
check("filtro devueltos", t.s === 200, t);
t = await call(luis, "GET", `/api/tareas/partes?ambito=equipo&desde=2026-11-01&hasta=2026-12-03`);
check("luis (sin subordinados) tabla de equipo vacía", t.s === 200 && t.j.data.filas.length === 0, t);
t = await call(luis, "GET", `/api/tareas/partes?ambito=mios&desde=2026-11-01&hasta=2026-12-03`);
check("luis ve sus partes", t.s === 200 && t.j.data.filas.length > 5 && t.j.data.filas.every((f) => f.userId === idLuis), t.s);
// Alcance estricto
let e = await call(luis, "GET", "/api/tareas/equipo");
check("luis solo se ve a sí mismo", e.j.data.usuarios.length === 1, e.j.data.usuarios.map((u) => u.nombre));
e = await call(elena, "GET", "/api/tareas/equipo");
console.log("   elena ve:", e.j.data.usuarios.map((u) => u.nombre).join(", "));
check("elena ve solo su equipo (no a Marcos)", !e.j.data.usuarios.some((u) => u.nombre.includes("Marcos")) && e.j.data.usuarios.length >= 4, e.j.data.usuarios.length);
console.log(`\n${ok} OK, ${mal} mal`);
process.exit(mal ? 1 : 0);
