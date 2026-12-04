// Genera las capturas de los manuales (docs/manual/img). Requiere datos demo recién sembrados.
//   BASE_URL=http://localhost:5174 node tests/visual/capturas-manual.mjs
import fs from "node:fs";
import { abrir, sesion, BASE } from "./lib.mjs";
const IMG = "docs/manual/img";
fs.rmSync(IMG, { recursive: true, force: true });
fs.mkdirSync(IMG, { recursive: true });
const esperar = (p, ms = 1200) => p.waitForTimeout(ms);
// Oculta el ayudante flotante de la esquina para que no tape las capturas
const limpiar = (page) => page.evaluate(() => document.querySelectorAll(".app-shell__miner").forEach((e) => (e.style.display = "none")));
const full = async (page, n) => { await limpiar(page); await page.screenshot({ path: `${IMG}/${n}.png` }); };
const el = async (loc, n) => { await limpiar(loc.page()); await loc.screenshot({ path: `${IMG}/${n}.png` }); };
const articulo = (page, titulo) => page.locator("article", { has: page.getByRole("heading", { name: titulo }) }).first();
let fallas = 0;
const ok = (n, c) => { if (!c) fallas++; console.log(c ? "OK  " : "FALLA", n); };

async function elegir(page, texto) {
  const sel = page.locator("select").first();
  const value = await sel.evaluate((s, t) => [...s.options].find((o) => o.textContent.includes(t))?.value, texto);
  await sel.selectOption(value);
  await esperar(page);
}
const campanaClip = async (page, n) => { await limpiar(page); await page.screenshot({ path: `${IMG}/${n}.png`, clip: { x: 760, y: 0, width: 680, height: 420 } }); };

const browser = await abrir();
try {
  // ── TRABAJADOR (Luis): llena su parte y lo entrega
  {
    const { page } = await sesion(browser, "luis");
    await page.goto(BASE + "/tareas"); await esperar(page, 2200);
    await full(page, "t01-mi-parte-del-dia");
    await page.getByRole("button", { name: "Nueva tarea" }).click(); await esperar(page, 500);
    await el(page.getByRole("dialog"), "t02-nueva-tarea");
    await page.getByRole("button", { name: "Cancelar" }).click();
    const horas = page.locator('input[type="time"]:not([disabled])');
    await horas.nth(0).fill("09:00"); await horas.nth(1).fill("11:30"); await horas.nth(1).blur(); await esperar(page, 900);
    const nota = page.getByPlaceholder("¿Qué hice hoy en esta tarea?").first();
    await nota.fill("Se avanzó con el desquinche del tramo norte"); await nota.blur(); await esperar(page, 900);
    await el(articulo(page, "Actividades del día"), "t03-actividades-del-dia");
    await el(page.locator("article", { hasText: "SUGERENCIAS" }).last(), "t04-sugerencias-observaciones-nota");
    await el(articulo(page, "Entrega y revisión"), "t05-entrega-borrador");
    await page.getByRole("button", { name: "Entregar parte" }).click(); await esperar(page, 500);
    await full(page, "t06-confirmar-entrega");
    await page.getByRole("button", { name: "Entregar", exact: true }).click(); await esperar(page, 1500);
    await el(articulo(page, "Entrega y revisión"), "t07-parte-entregado");
    await page.context().close();
  }
  // ── JEFE (Marcos): lee el parte de Luis y lo devuelve
  {
    const { page } = await sesion(browser, "marcos");
    await page.goto(BASE + "/tareas"); await esperar(page, 2000);
    await full(page, "j01-mi-parte-y-selector-de-trabajador");
    await elegir(page, "Luis");
    await full(page, "j02-parte-de-un-subordinado");
    await el(articulo(page, /Actividades declaradas/), "j03-actividades-declaradas-solo-lectura");
    await el(articulo(page, "Entrega y revisión"), "j04-panel-de-revision");
    await page.getByRole("button", { name: "Devolver para corregir" }).click(); await esperar(page, 500);
    await page.getByRole("dialog").locator("textarea").fill("Falta detallar el horario de la tarea de campo y la observación de seguridad.");
    await el(page.getByRole("dialog"), "j05-devolver-con-motivo");
    await page.getByRole("dialog").getByRole("button", { name: "Devolver parte" }).click(); await esperar(page, 1500);
    await el(articulo(page, "Entrega y revisión"), "j06-parte-devuelto");
    await page.context().close();
  }
  // ── TRABAJADOR: recibe el aviso, responde y vuelve a entregar
  {
    const { page } = await sesion(browser, "luis");
    await page.goto(BASE + "/tareas"); await esperar(page, 2000);
    await page.getByRole("button", { name: /Notificaciones/ }).click(); await esperar(page, 600);
    await campanaClip(page, "t08-campanita-aviso-de-devolucion");
    await page.getByText(/te devolvió el parte/).first().click(); await esperar(page, 1800);
    await el(articulo(page, "Entrega y revisión"), "t09-parte-devuelto-con-motivo");
    await page.getByPlaceholder(/Responde o aclara/).fill("Entendido, ya agregué el horario y la observación. Lo entrego de nuevo.");
    await page.getByRole("button", { name: "Enviar", exact: true }).click(); await esperar(page, 1200);
    await page.getByRole("button", { name: "Volver a entregar" }).click(); await esperar(page, 400);
    await page.getByRole("button", { name: "Entregar", exact: true }).click(); await esperar(page, 1500);
    await el(articulo(page, "Entrega y revisión"), "t10-respuesta-y-nueva-entrega");
    await page.context().close();
  }
  // ── JEFE: bandeja de revisión y aprobación
  {
    const { page } = await sesion(browser, "marcos");
    await page.goto(BASE + "/tareas"); await esperar(page, 1800);
    await page.getByRole("button", { name: /Notificaciones/ }).click(); await esperar(page, 600);
    await campanaClip(page, "j07-campanita-parte-entregado");
    await page.keyboard.press("Escape");
    await page.goto(BASE + "/tareas/partes"); await esperar(page, 2500);
    await full(page, "j08-historial-y-revision-equipo");
    await page.getByRole("button", { name: /Por revisar/ }).first().click(); await esperar(page, 1500);
    await full(page, "j09-bandeja-por-revisar");
    await page.locator("tbody tr", { hasText: "Demo Luis Mamani" }).first().click(); await esperar(page, 2000);
    await page.getByRole("button", { name: "Aprobar parte" }).click(); await esperar(page, 500);
    await page.getByRole("dialog").locator("textarea").fill("Ahora sí, todo conforme. Gracias.");
    await el(page.getByRole("dialog"), "j10-aprobar-parte");
    await page.getByRole("dialog").getByRole("button", { name: "Aprobar parte" }).click(); await esperar(page, 1500);
    await el(articulo(page, "Entrega y revisión"), "j11-parte-aprobado");
    await page.goto(BASE + "/tareas/avance"); await esperar(page, 2800);
    await full(page, "j12-avance-del-equipo");
    await page.context().close();
  }
  // ── TRABAJADOR: su historial y avance
  {
    const { page } = await sesion(browser, "luis");
    await page.goto(BASE + "/tareas/partes"); await esperar(page, 2500);
    await full(page, "t11-mis-partes");
    await page.goto(BASE + "/tareas/avance"); await esperar(page, 2800);
    await full(page, "t12-mi-avance");
    await page.getByRole("button", { name: "PDF", exact: true }).waitFor();
    await page.context().close();
  }
  // ── DIRECCIÓN (Superintendente): ve y revisa todo
  {
    const { page } = await sesion(browser, "super");
    await page.goto(BASE + "/tareas"); await esperar(page, 2000);
    await full(page, "d01-mi-parte-direccion");
    await el(articulo(page, "Entrega y revisión"), "d02-direccion-sin-revisor");
    await page.goto(BASE + "/tareas/partes"); await esperar(page, 2800);
    ok("dirección: abre en 'De mi equipo'", await page.getByRole("heading", { name: "Partes del equipo" }).count() > 0);
    await full(page, "d03-historial-y-revision-todos");
    await page.getByRole("button", { name: /Por revisar/ }).first().click(); await esperar(page, 1500);
    await full(page, "d04-por-revisar-de-todas-las-areas");
    ok("dirección: ve partes de varias áreas", await page.locator("tbody tr").count() > 2);
    await page.goto(BASE + "/tareas/avance"); await esperar(page, 3000);
    await page.getByRole("button", { name: "Este mes" }).click(); await esperar(page, 2500);
    await full(page, "d05-avance-global");
    await page.locator("select").first().selectOption({ label: "Geología" }); await esperar(page, 2200);
    await full(page, "d06-avance-filtrado-por-area");
    const [pdf] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), page.getByRole("button", { name: "PDF", exact: true }).click()]);
    ok("dirección: exporta PDF", /\.pdf$/.test(pdf.suggestedFilename()));
    await page.goto(BASE + "/tareas"); await esperar(page, 2000);
    const opciones = await page.locator("select").first().evaluate((s) => [...s.options].map((o) => o.textContent));
    ok("dirección: selector con todas las áreas", ["Marcos", "Andrea", "Carla", "Luis"].every((n) => opciones.some((o) => o.includes(n))));
    await elegir(page, "Carla");
    await full(page, "d07-parte-de-cualquier-persona");
    await page.context().close();
  }
  // ── ADMIN: organigrama, áreas
  {
    const { page } = await sesion(browser, "admin");
    await page.goto(BASE + "/tareas/organigrama"); await esperar(page, 2500);
    await full(page, "d08-organigrama");
    await page.locator('button[title="Poner trabajadores a su cargo"]').nth(1).click(); await esperar(page, 700);
    await full(page, "d09-organigrama-agregar-a-cargo");
    await page.keyboard.press("Escape");
    await page.goto(BASE + "/tareas/areas"); await esperar(page, 2200);
    await full(page, "d10-areas-de-trabajo");
    await page.goto(BASE + "/sistema/roles"); await esperar(page, 2500);
    await full(page, "d11-roles-y-permisos");
    await page.context().close();
  }
} catch (e) {
  console.error("EXCEPCION", e.message.split("\n")[0]);
  fallas++;
}
await browser.close();
console.log(fallas ? `${fallas} fallas` : "Capturas listas");
process.exit(fallas ? 1 : 0);
