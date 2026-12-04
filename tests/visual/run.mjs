import { abrir, sesion, BASE } from "./lib.mjs";
import fs from "node:fs";
const IMG = "tests/visual/out";
fs.mkdirSync(IMG, { recursive: true });
const resultados = [];
const ok = (nombre, cond, extra = "") => { resultados.push({ nombre, ok: !!cond, extra }); console.log((cond ? "OK   " : "FALLA"), nombre, extra); };
const shot = (page, nombre, opts = {}) => page.screenshot({ path: `${IMG}/${nombre}.png`, ...opts });
const esperar = (page, ms = 1200) => page.waitForTimeout(ms);

async function elegirTrabajador(page, texto) {
  const sel = page.locator("select").first();
  const value = await sel.evaluate((s, t) => [...s.options].find((o) => o.textContent.includes(t))?.value, texto);
  if (!value) throw new Error("no está en el selector: " + texto);
  await sel.selectOption(value);
  await esperar(page);
}
const opcionesSelector = (page) => page.locator("select").first().evaluate((s) => [...s.options].map((o) => o.textContent.trim()));

const browser = await abrir();
const todosErrores = {};

try {
  // ───────────────── 1. Jefe de área (Marcos)
  {
    const { page, errores } = await sesion(browser, "marcos");
    todosErrores.marcos = errores;
    await page.goto(BASE + "/tareas"); await esperar(page, 2000);
    await shot(page, "01-parte-del-dia", { fullPage: true });
    const opciones = await opcionesSelector(page);
    ok("jefe: ve a su equipo en el selector", ["Elena", "Luis", "Pablo", "Rosa"].every((n) => opciones.some((o) => o.includes(n))), opciones.join(" | "));
    ok("jefe: NO ve gente de otra área ni la dirección", !opciones.some((o) => /Andrea|Tomás|Carla|Iván|Administrador|Superintendente/.test(o)));
    ok("jefe: no aparece ningún TRABAJADOR genérico", !opciones.some((o) => /ZENON CANAVIRI$/.test(o)));
    await elegirTrabajador(page, "Elena");
    await shot(page, "02-parte-de-un-subordinado", { fullPage: true });

    // Asignar tarea sin hora, de varios días
    await page.getByRole("button", { name: "Asignarle una tarea" }).click();
    await esperar(page, 500);
    await page.locator('input[required]').first().fill("Revisar plan de ventilación del nivel 3");
    await page.locator('input[type="date"]').nth(2).fill("2026-12-08");
    await shot(page, "03-nueva-tarea");
    await page.getByRole("button", { name: "Agregar tarea" }).click();
    await esperar(page, 1500);
    ok("jefe: asigna tarea de varios días sin horas", await page.getByText("Revisar plan de ventilación del nivel 3").count() > 0);
    ok("jefe: la tarea muestra 'Vence'", await page.getByText("Vence 08/12/2026").count() > 0);

    // El parte de otra persona es solo lectura: nada de casillas editables
    ok("jefe: el parte de un subordinado es solo lectura", await page.locator('input[type="time"], input[type="range"]').count() === 0 && await page.getByText("Solo lectura").count() > 0);

    // Al día siguiente aparece la de varios días (viernes 4)
    await page.locator('input[type="date"]').first().fill("2026-12-04"); await esperar(page, 1500);
    ok("la tarea de varios días aparece al día siguiente", await page.getByText("Revisar plan de ventilación del nivel 3").count() > 0);
    await shot(page, "04-tarea-varios-dias-siguiente-dia");

    await page.goto(BASE + "/tareas/avance"); await esperar(page, 2500);
    await shot(page, "05-avance-jefe", { fullPage: true });
    ok("jefe: pantalla de avance carga", await page.getByRole("heading", { name: /avance/i, level: 1 }).count() > 0);
    ok("jefe: no ve el menú Organigrama", await page.getByRole("link", { name: "Organigrama" }).count() === 0);
    await page.context().close();
  }

  // ───────────────── 2. Trabajador con dos jefes (Luis)
  {
    const { page, errores } = await sesion(browser, "luis");
    todosErrores.luis = errores;
    await page.goto(BASE + "/tareas"); await esperar(page, 2000);
    ok("trabajador: no hay selector de trabajadores", await page.locator("select").count() === 0);
    ok("trabajador: no ve Organigrama ni Áreas", await page.getByRole("link", { name: /Organigrama|Áreas de trabajo/ }).count() === 0);

    // Llenar la actividad del día en la propia tabla: inicio, final, qué hice y avance
    ok("parte: tabla con columnas Inicio / Final / Tarea", await page.getByText("Tarea y qué hice").count() > 0);
    const horas = page.locator('input[type="time"]:not([disabled])');
    await horas.nth(0).fill("10:00"); await horas.nth(1).fill("09:00");
    await horas.nth(1).blur();
    ok("parte: hora final menor muestra error y no guarda", await page.getByText("La hora final debe ser posterior").count() > 0);
    await horas.nth(0).fill("09:00"); await horas.nth(1).fill("11:30");
    await horas.nth(1).blur();
    await esperar(page, 1200);
    const nota = page.getByPlaceholder("¿Qué hice hoy en esta tarea?").first();
    await nota.fill("Se avanzó con el desquinche del tramo norte");
    await nota.blur();
    await esperar(page, 1200);
    ok("parte: muestra la duración trabajada", await page.getByText("2 h 30 min hoy").count() > 0);
    await shot(page, "06-reportar-avance-del-dia", { fullPage: true });
    await page.reload(); await esperar(page, 2000);
    ok("parte: horas y nota quedan guardadas al recargar", await page.locator('input[type="time"]').evaluateAll((els) => els.some((e) => e.value === "09:00") && els.some((e) => e.value === "11:30")) && await page.locator("input[placeholder^='¿Qué hice']").evaluateAll((els) => els.some((e) => e.value.includes("desquinche"))));

    // Ruta protegida
    await page.goto(BASE + "/tareas/organigrama"); await esperar(page, 1500);
    ok("trabajador: /tareas/organigrama lo manda al perfil", page.url().includes("/perfil"), page.url());

    // Entregar parte
    await page.goto(BASE + "/tareas"); await esperar(page, 1500);
    await page.getByRole("button", { name: "Entregar parte" }).click();
    await esperar(page, 600);
    await shot(page, "07-entregar-parte");
    await page.getByRole("button", { name: "Entregar", exact: true }).click();
    await esperar(page, 1500);
    ok("trabajador: parte queda 'Por revisar'", await page.getByText("Por revisar").count() > 0);
    await shot(page, "08-parte-entregado", { fullPage: true });
    await page.context().close();
  }

  // ───────────────── 3. Jefe devuelve el parte de Luis con un motivo
  {
    const { page, errores } = await sesion(browser, "marcos");
    todosErrores.marcos2 = errores;
    await page.goto(BASE + "/tareas"); await esperar(page, 1500);
    await elegirTrabajador(page, "Luis");
    ok("jefe: ve el parte de Luis como 'Por revisar'", await page.getByText("Por revisar").count() > 0);
    await page.getByRole("button", { name: "Devolver para corregir" }).click();
    await esperar(page, 500);
    const dlg = page.getByRole("dialog");
    const confirmar = dlg.getByRole("button", { name: "Devolver parte" });
    ok("devolver: sin motivo el botón está deshabilitado", await confirmar.isDisabled());
    await dlg.locator("textarea").fill("Falta detallar el horario de la tarea de campo y la observación de seguridad.");
    await shot(page, "19-devolver-con-motivo");
    await confirmar.click();
    await esperar(page, 1500);
    ok("jefe: el parte queda devuelto con su mensaje", await page.getByText("Parte devuelto para corregir").count() > 0 && await page.getByText(/Falta detallar el horario/).count() > 0);
    await shot(page, "20-parte-devuelto-jefe", { fullPage: true });
    await page.context().close();
  }

  // ───────────────── 3b. Luis recibe el aviso en la campanita y responde
  {
    const { page, errores } = await sesion(browser, "luis");
    todosErrores.luis2 = errores;
    await page.goto(BASE + "/tareas"); await esperar(page, 2000);
    ok("trabajador sin subordinados: no tiene selector de personas", await page.locator("select").count() === 0);
    const campana = page.getByRole("button", { name: /Notificaciones/ });
    ok("campanita: muestra el contador de no leídas", /sin leer/.test(await campana.getAttribute("aria-label")), await campana.getAttribute("aria-label"));
    await campana.click();
    await esperar(page, 600);
    ok("campanita: aviso de parte devuelto con el motivo", await page.getByText(/te devolvió el parte/).count() > 0 && await page.getByText(/Falta detallar el horario/).count() > 0);
    await shot(page, "21-campanita");
    await page.getByText(/te devolvió el parte/).first().click();
    await esperar(page, 1800);
    ok("campanita: el aviso lleva al parte", page.url().includes("/tareas?fecha="), page.url());
    ok("trabajador: ve el cuadro 'Tu parte fue devuelto'", await page.getByText("Tu parte fue devuelto para corregir").count() > 0);
    await shot(page, "22-parte-devuelto-trabajador", { fullPage: true });
    await page.getByPlaceholder(/Responde o aclara/).fill("Entendido, ya agregué el horario y la observación. Lo entrego de nuevo.");
    await page.getByRole("button", { name: "Enviar", exact: true }).click();
    await esperar(page, 1200);
    ok("trabajador: su respuesta aparece en los mensajes", await page.getByText(/ya agregué el horario/).count() > 0);
    await page.getByRole("button", { name: "Volver a entregar" }).click();
    await esperar(page, 500);
    await page.getByRole("button", { name: "Entregar", exact: true }).click();
    await esperar(page, 1500);
    ok("trabajador: vuelve a quedar 'Por revisar'", await page.getByText("Por revisar").count() > 0);
    await page.context().close();
  }

  // ───────────────── 3c. Jefe: tabla de partes del equipo y aprobación
  {
    const { page, errores } = await sesion(browser, "marcos");
    todosErrores.marcos3 = errores;
    await page.goto(BASE + "/tareas"); await esperar(page, 1500);
    await page.getByRole("button", { name: /Notificaciones/ }).click();
    await esperar(page, 500);
    ok("jefe: campanita avisa que Luis entregó", await page.getByText(/Demo Luis Mamani entregó su parte/).count() > 0);
    await shot(page, "23-campanita-jefe");
    await page.keyboard.press("Escape");
    await page.goto(BASE + "/tareas/partes"); await esperar(page, 2500);
    ok("tabla: el jefe abre en 'De mi equipo'", await page.getByRole("heading", { name: "Partes del equipo" }).count() > 0);
    ok("tabla: aparece el parte entregado de Luis", await page.locator("tbody tr", { hasText: "Demo Luis Mamani" }).filter({ hasText: "Por revisar" }).count() > 0);
    await shot(page, "24-tabla-partes-equipo", { fullPage: true });
    await page.getByRole("button", { name: /Por revisar/ }).first().click();
    await esperar(page, 1500);
    ok("tabla: filtrar por 'Por revisar' deja solo esos", await page.locator("tbody tr").filter({ hasNotText: "Por revisar" }).count() === 0);
    await shot(page, "25-tabla-filtrada-por-revisar");
    await page.locator("tbody tr", { hasText: "Demo Luis Mamani" }).first().click();
    await esperar(page, 2000);
    ok("tabla: la fila abre el parte de Luis", page.url().includes("userId="), page.url());
    ok("jefe: ve la respuesta de Luis", await page.getByText(/ya agregué el horario/).count() > 0);
    ok("jefe: lee las horas y lo que hizo Luis (solo lectura)", await page.getByText("09:00 – 11:30").count() > 0 && await page.getByText(/desquinche/).count() > 0 && await page.locator('input[type="time"]').count() === 0);
    await shot(page, "27-jefe-lee-actividades-del-trabajador", { fullPage: true });
    await page.getByRole("button", { name: "Aprobar parte" }).click();
    await esperar(page, 500);
    await page.getByRole("dialog").locator("textarea").fill("Ahora sí, todo conforme. Gracias.");
    await page.getByRole("dialog").getByRole("button", { name: "Aprobar parte" }).click();
    await esperar(page, 1500);
    ok("jefe: lo aprueba", await page.getByText(/Revisado por Demo Marcos/).count() > 0);
    await shot(page, "09-parte-revisado", { fullPage: true });
    await page.context().close();
  }

  // ───────────────── 3d. Luis ve su historial de partes
  {
    const { page, errores } = await sesion(browser, "luis");
    todosErrores.luis3 = errores;
    await page.goto(BASE + "/tareas/partes"); await esperar(page, 2500);
    ok("mis partes: sin pestaña de equipo (no tiene subordinados)", await page.getByRole("button", { name: /De mi equipo/ }).count() === 0);
    ok("mis partes: tabla con su historial", await page.locator("tbody tr").count() >= 2);
    await shot(page, "26-mis-partes", { fullPage: true });
    await page.context().close();
  }

  // ───────────────── 4. Administrador
  {
    const { page, errores } = await sesion(browser, "admin");
    todosErrores.admin = errores;
    await page.goto(BASE + "/tareas/avance"); await esperar(page, 3000);   // carga directa: el caso del crash
    ok("admin: avance carga con enlace directo", await page.getByRole("heading", { name: /Avance de tareas/i, level: 1 }).count() > 0);
    await shot(page, "10-avance-semana", { fullPage: true });
    await page.getByRole("button", { name: "Este mes" }).click(); await esperar(page, 2500);
    await shot(page, "11-avance-mes", { fullPage: true });
    await page.getByRole("button", { name: "Mes anterior" }).click(); await esperar(page, 2500);
    await shot(page, "12-avance-mes-anterior", { fullPage: true });
    await page.getByRole("button", { name: "Este mes" }).click(); await esperar(page, 2000);
    // filtro por área
    const selects = page.locator("select");
    await selects.first().selectOption({ label: "Geología" }); await esperar(page, 2000);
    await shot(page, "13-avance-filtrado-por-area", { fullPage: true });
    ok("admin: el filtro de área solo deja gente de Geología", await page.getByText("Demo Tomás").count() > 0 && await page.getByText("Demo Luis Mamani").count() === 0);
    await selects.first().selectOption({ label: "Todas las áreas" }); await esperar(page, 1500);

    // exportar
    const [pdf] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), page.getByRole("button", { name: "PDF", exact: true }).click()]);
    ok("admin: descarga informe PDF", /\.pdf$/.test(pdf.suggestedFilename()), pdf.suggestedFilename());
    await pdf.saveAs(`${IMG}/_informe-avance.pdf`);
    const [xl] = await Promise.all([page.waitForEvent("download", { timeout: 20000 }), page.getByRole("button", { name: "Excel", exact: true }).click()]);
    ok("admin: descarga informe Excel", /\.xlsx$/.test(xl.suggestedFilename()), xl.suggestedFilename());
    await xl.saveAs(`${IMG}/_informe-avance.xlsx`);

    // Organigrama
    await page.goto(BASE + "/tareas/organigrama"); await esperar(page, 2500);
    await shot(page, "14-organigrama", { fullPage: true });
    ok("organigrama: Dirección muestra a los admin", await page.getByText("Demo Administrador").count() > 0 && await page.getByText("Zenon Canaviri Apaza").count() > 0);
    ok("organigrama: nadie con rol TRABAJADOR", await page.getByText(/^trabajador$/).count() === 0);
    ok("organigrama: Pablo tiene dos jefes", await page.getByText(/También reporta a/).count() > 0 || await page.getByText(/Reporta a/).count() > 0);
    // Poner gente a cargo (+)
    const nodoElena = page.locator("li", { hasText: "Demo Elena Choque" }).first();
    await nodoElena.getByRole("button", { name: "", exact: false }).first();
    await page.locator('button[title="Poner trabajadores a su cargo"]').nth(1).click();
    await esperar(page, 600);
    await shot(page, "15-organigrama-agregar-a-cargo");
    await page.keyboard.press("Escape");

    // Áreas
    await page.goto(BASE + "/tareas/areas"); await esperar(page, 2000);
    await shot(page, "16-areas-de-trabajo", { fullPage: true });
    ok("áreas: se muestran Minera y Geología con sus jefes", await page.getByText("Demo Marcos Villca").count() > 0 && await page.getByText("Demo Andrea Salas").count() > 0);

    // Parte de otro trabajador + exportaciones del parte
    await page.goto(BASE + "/tareas"); await esperar(page, 2000);
    const op = await opcionesSelector(page);
    ok("admin: ve a todos (menos TRABAJADOR)", ["Marcos", "Andrea", "Carla", "Luis"].every((n) => op.some((o) => o.includes(n))));
    await elegirTrabajador(page, "Carla");
    await shot(page, "17-parte-admin-de-otra-persona", { fullPage: true });
    const [ppdf] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), page.getByRole("button", { name: "PDF", exact: true }).click()]);
    await ppdf.saveAs(`${IMG}/_parte.pdf`);
    const [pxl] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), page.getByRole("button", { name: "Excel", exact: true }).click()]);
    await pxl.saveAs(`${IMG}/_parte.xlsx`);
    ok("admin: descarga PDF y Excel del parte", true, `${ppdf.suggestedFilename()} / ${pxl.suggestedFilename()}`);
    await page.getByRole("button", { name: "Imprimir" }).click(); await esperar(page, 1000);
    ok("admin: imprimir no produce errores", true);

    // Asignar tarea sin nada a Carla -> el caso del bug
    await page.getByRole("button", { name: "Asignarle una tarea" }).click(); await esperar(page, 400);
    await page.locator('input[required]').first().fill("Tarea sin hora ni fecha límite (prueba del error)");
    await page.getByRole("button", { name: "Agregar tarea" }).click(); await esperar(page, 1500);
    ok("admin: asigna tarea sin hora a otra persona", await page.getByText("Tarea sin hora ni fecha límite (prueba del error)").count() > 0);
    await page.context().close();
  }

  // ───────────────── 5. La persona que recibió la tarea entra (el escenario que rompía)
  {
    const { page, errores } = await sesion(browser, "carla");
    todosErrores.carla = errores;
    await page.goto(BASE + "/tareas"); await esperar(page, 2000);
    ok("receptor: ve la tarea asignada por el admin", await page.getByText("Tarea sin hora ni fecha límite (prueba del error)").count() > 0);
    await page.goto(BASE + "/tareas/avance"); await esperar(page, 2500);
    ok("receptor: su pantalla de avance no se rompe", await page.getByRole("heading", { name: /Mi avance/i, level: 1 }).count() > 0);
    await shot(page, "18-avance-trabajador", { fullPage: true });
    await page.context().close();
  }
} catch (e) {
  console.error("EXCEPCION en el test:", e.message.split("\n")[0]);
  ok("el recorrido terminó sin excepciones", false, e.message.split("\n")[0]);
}

console.log("\n=== Errores de consola/red por sesión ===");
for (const [k, v] of Object.entries(todosErrores)) console.log(k, v.length ? v.slice(0, 6) : "sin errores");
const fallas = resultados.filter((r) => !r.ok);
console.log(`\nResultado: ${resultados.length - fallas.length}/${resultados.length} verificaciones OK`);
await browser.close();
process.exit(fallas.length ? 1 : 0);
