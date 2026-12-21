// Actividades extra en el navegador: jefe, Seguridad y alguien sin relación, aviso en vivo,
// registro sin internet y atajo desde el parte diario.
//
// Necesita una API y una web de prueba con estos usuarios (clave Prueba123!):
//   jefe@extra.test (jefe de un área), seg@extra.test (rol con seguimiento y avisos),
//   uno@extra.test / dos@extra.test (personas), ajeno@extra.test (sin relación).
//   BASE_URL=http://localhost:5174 API_URL=http://localhost:3100 node tests/visual/actividades-extra.mjs [carpeta de capturas]
import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:5174";
const API = process.env.API_URL ?? "http://localhost:3100";
const OUT = process.argv[2] ?? "tests/visual/out";
const CLAVE = "Prueba123!";

let fallas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? "  ok " : "  FALLA"} ${msg}`);
  if (!cond) fallas++;
};

const browser = await chromium.launch();
const errores = [];

async function entrar(email) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "es-BO", timezoneId: "America/La_Paz", serviceWorkers: "block" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errores.push(`${email}: ${e.message}`));
  await page.goto(BASE + "/login");
  await page.locator('input[type="email"]').first().fill(email);
  await page.locator('input[type="password"]').first().fill(CLAVE);
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20000 });
  return { ctx, page };
}
const token = (page) => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /auth|session/i.test(k)) ?? "") ?? "{}").accessToken);
const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);

const jefe = await entrar("jefe@extra.test");
const seg = await entrar("seg@extra.test");
const ajeno = await entrar("ajeno@extra.test");

console.log("# Menú según quién es");
await jefe.page.waitForTimeout(2500);
ok(await jefe.page.getByRole("link", { name: "Actividades extra" }).isVisible(), "el jefe ve «Actividades extra» en el menú");
ok(await seg.page.getByRole("link", { name: "Actividades extra" }).isVisible(), "Seguridad lo ve");
ok(!(await ajeno.page.getByRole("link", { name: "Actividades extra" }).isVisible()), "quien no tiene relación no lo ve");

console.log("# Pantalla del jefe");
await jefe.page.getByRole("link", { name: "Actividades extra" }).click();
await jefe.page.waitForURL(/actividades-extra/);
await jefe.page.getByRole("heading", { name: "Actividades extra" }).waitFor();
await jefe.page.waitForTimeout(1500);
ok(await jefe.page.getByRole("button", { name: /Nueva actividad/ }).isVisible(), "tiene el botón «Nueva actividad»");
ok((await jefe.page.locator("main li button, section li button").count()) > 0, "se ven las actividades del equipo");
await jefe.page.screenshot({ path: `${OUT}/ae-01-lista-jefe.png` });

console.log("# Seguridad la ve al instante (sin recargar)");
await seg.page.goto(BASE + "/tareas/actividades-extra");
await seg.page.getByRole("heading", { name: "Actividades extra" }).waitFor();
await seg.page.waitForTimeout(2000);
const antes = await seg.page.locator("section li button").count();
const titulo = "Mantenimiento nocturno " + Date.now().toString().slice(-5);
await jefe.page.getByRole("button", { name: /Nueva actividad/ }).click();
const modal = jefe.page.getByRole("dialog");
await modal.getByPlaceholder(/Carguío/).fill(titulo);
await modal.getByLabel("Buscar personas").fill("Persona Uno");
await modal.getByRole("button", { name: /Persona Uno/ }).click();
await modal.getByPlaceholder("Ej.: El camión llegó tarde").fill("Falla en la planta");
await jefe.page.screenshot({ path: `${OUT}/ae-02-formulario.png` });
await modal.getByRole("button", { name: "Avisar actividad" }).click();
await jefe.page.getByText(/Seguridad ya lo sabe/).first().waitFor({ timeout: 10000 });
await seg.page.waitForFunction((n) => document.querySelectorAll("section li button").length > n, antes, { timeout: 10000 }).catch(() => {});
const despues = await seg.page.locator("section li button").count();
ok(despues === antes + 1, `la lista de Seguridad creció sola (${antes} → ${despues})`);
ok(await seg.page.getByText(titulo).first().isVisible(), "y muestra la actividad nueva");
await seg.page.getByRole("button", { name: /Notificaciones/ }).click();
ok(await seg.page.getByText(`Actividad extra programada: ${titulo}`).first().isVisible(), "y la campanita trae el aviso");
await seg.page.screenshot({ path: `${OUT}/ae-03-campanita-seguridad.png` });
await seg.page.keyboard.press("Escape");
await seg.page.mouse.click(700, 500);

console.log("# Seguimiento de Seguridad");
await seg.page.getByText(titulo).first().click();
const detalle = seg.page.getByRole("dialog");
await detalle.getByRole("button", { name: "Marcar como vista" }).click();
await detalle.getByText(/Ya la marcaste como vista/).waitFor({ timeout: 8000 });
await detalle.getByRole("textbox", { name: "Mensaje" }).fill("¿Hay supervisor presente?");
await detalle.getByRole("button", { name: "Enviar mensaje" }).click();
await detalle.getByText("¿Hay supervisor presente?").waitFor({ timeout: 8000 });
ok(true, "marca como vista y deja una observación");
await seg.page.screenshot({ path: `${OUT}/ae-04-detalle-seguridad.png` });
await seg.page.keyboard.press("Escape");
await jefe.page.waitForTimeout(1500);
await jefe.page.getByRole("button", { name: /Notificaciones/ }).click();
ok(await jefe.page.getByText(/Mensaje en la actividad extra/).first().isVisible(), "el jefe recibe la observación en su campanita");
await jefe.page.keyboard.press("Escape");
await jefe.page.mouse.click(700, 500);

console.log("# Quien no tiene relación");
await ajeno.page.goto(BASE + "/tareas/actividades-extra");
await ajeno.page.getByRole("heading", { name: "Actividades extra" }).waitFor();
await ajeno.page.waitForTimeout(1500);
ok(!(await ajeno.page.getByRole("button", { name: /Nueva actividad/ }).isVisible()), "no puede registrar");
ok((await ajeno.page.locator("section li button").count()) === 0, "no ve ninguna actividad");

console.log("# Confirmar que se realizó");
await jefe.page.getByText(titulo).first().click();
const det = jefe.page.getByRole("dialog");
await det.getByText(/Vista por/).first().waitFor({ timeout: 8000 }).catch(() => {});
ok((await det.getByText(/Vista por/).count()) > 0, "el jefe ve que Seguridad la vio");
await jefe.page.keyboard.press("Escape");
// Una de hoy, creada por API, para confirmarla
const tk = await token(jefe.page);
const personas = (await (await fetch(`${API}/api/actividades-extra/personas`, { headers: { authorization: `Bearer ${tk}` } })).json()).data.personas;
const uno = personas.find((p) => p.nombre === "Persona Uno").id;
const dos = personas.find((p) => p.nombre === "Persona Dos").id;
const tituloHoy = "Reparación de bomba " + Date.now().toString().slice(-5);
await fetch(`${API}/api/actividades-extra`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${tk}` }, body: JSON.stringify({ titulo: tituloHoy, fecha: hoy(), horaInicio: "19:00", horaFin: "23:00", participantes: [uno, dos] }) });
await jefe.page.reload();
await jefe.page.getByText(tituloHoy).first().waitFor({ timeout: 10000 });
await jefe.page.getByText(tituloHoy).first().click();
await jefe.page.getByRole("button", { name: /Confirmar que se realizó/ }).click();
await jefe.page.getByRole("dialog").getByLabel("Persona Dos").uncheck().catch(async () => {
  await jefe.page.getByRole("dialog").getByText("Persona Dos").first().click();
});
await jefe.page.screenshot({ path: `${OUT}/ae-05-confirmar.png` });
await jefe.page.getByRole("button", { name: /^Confirmar \(/ }).click();
await jefe.page.getByText(/Actividad confirmada/).first().waitFor({ timeout: 8000 });
ok(await jefe.page.getByRole("dialog").getByText(/asistieron 1/).isVisible(), "queda realizada con 1 asistente de 2");
await jefe.page.screenshot({ path: `${OUT}/ae-06-realizada.png` });
await jefe.page.keyboard.press("Escape");

console.log("# Atajo desde el parte diario");
const hdr = { "content-type": "application/json", authorization: `Bearer ${tk}` };
const yo = (await (await fetch(`${API}/api/tareas/contexto`, { headers: hdr })).json()).data.usuario.id;
const tareaTitulo = "Revisar tablero eléctrico";
const t = (await (await fetch(`${API}/api/tareas/tareas`, { method: "POST", headers: hdr, body: JSON.stringify({ titulo: tareaTitulo, fecha: hoy(), asignadoAId: yo }) })).json()).data;
await fetch(`${API}/api/tareas/tareas/${t.id}/reporte`, { method: "PUT", headers: hdr, body: JSON.stringify({ fecha: hoy(), horaInicio: "20:00", horaFin: "22:30", avance: 50 }) });
await jefe.page.goto(BASE + "/tareas");
await jefe.page.getByText(tareaTitulo).first().waitFor({ timeout: 10000 });
await jefe.page.getByRole("button", { name: "Registrar como actividad extra" }).first().click();
await jefe.page.waitForURL(/actividades-extra/);
const form = jefe.page.getByRole("dialog");
await form.getByPlaceholder(/Carguío/).waitFor();
ok((await form.getByPlaceholder(/Carguío/).inputValue()) === tareaTitulo, "el formulario llega con la tarea ya escrita");
ok((await form.locator('input[type="time"]').first().inputValue()) === "20:00", "y con sus horas (20:00)");
await jefe.page.screenshot({ path: `${OUT}/ae-07-desde-parte.png` });
await jefe.page.keyboard.press("Escape");

console.log("# Sin internet");
await jefe.page.goto(BASE + "/tareas/actividades-extra");
await jefe.page.getByRole("heading", { name: "Actividades extra" }).waitFor();
await jefe.page.waitForTimeout(1500);
await jefe.ctx.setOffline(true);
const tituloOff = "Guardia en campamento " + Date.now().toString().slice(-5);
await jefe.page.getByRole("button", { name: /Nueva actividad/ }).click();
const f2 = jefe.page.getByRole("dialog");
await f2.getByPlaceholder(/Carguío/).fill(tituloOff);
await f2.getByLabel("Buscar personas").fill("Persona Dos");
await f2.getByRole("button", { name: /Persona Dos/ }).click();
await f2.getByRole("button", { name: "Avisar actividad" }).click();
await jefe.page.getByText(/Sin internet: la actividad quedó guardada/).first().waitFor({ timeout: 10000 });
ok(await jefe.page.getByText(/Por enviar \(1\)/).isVisible(), "queda guardada en el teléfono («Por enviar»)");
await jefe.page.screenshot({ path: `${OUT}/ae-08-sin-internet.png` });
await jefe.ctx.setOffline(false);
await jefe.page.getByText(/Por enviar/).waitFor({ state: "detached", timeout: 40000 });
ok(true, "al volver el internet se envía sola");
await jefe.page.waitForTimeout(1500);
ok(await jefe.page.getByText(tituloOff).first().isVisible(), "y aparece en la lista");
await seg.page.waitForTimeout(1500);
ok(await seg.page.getByText(tituloOff).first().isVisible(), "y Seguridad también la ve, sin recargar");

console.log(errores.length ? `\nErrores de página: ${errores.join(" | ")}` : "\nSin errores en la consola");
ok(errores.length === 0, "ningún error de JavaScript");
await browser.close();
console.log(fallas === 0 ? "\nTODO OK" : `\n${fallas} FALLAS`);
process.exit(fallas === 0 ? 0 : 1);
