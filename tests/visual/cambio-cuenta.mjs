// Al cambiar de cuenta en la misma pestaña no deben quedar datos de la cuenta anterior.
import { chromium } from "@playwright/test";
const BASE = process.env.BASE_URL ?? "http://localhost:5173";
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: "block" })).newPage();
const entrar = async (clave) => {
  await page.locator('input[type="email"]').first().fill(`demo.${clave}@demo.marte.local`);
  await page.locator('input[type="password"]').first().fill("Demo1234!");
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
};
// Navega dentro de la app (sin recargar), como lo hace una persona con el menú
const irAParte = async () => { await page.getByRole("link", { name: "Mi parte del día" }).click(); await page.waitForTimeout(2000); };
const responsables = async () => {
  await page.getByRole("button", { name: "Nueva tarea" }).click();
  await page.waitForTimeout(600);
  const sel = page.getByRole("dialog").locator("select");
  const n = (await sel.count()) ? await sel.locator("option").count() : 0;
  await page.getByRole("button", { name: "Cancelar" }).click();
  return n;
};
await page.goto(BASE + "/login");
await entrar("super"); await irAParte();
const deLaDireccion = await responsables();
await page.getByRole("button", { name: "Cerrar sesión" }).click();
await page.waitForURL(/login/);
await entrar("luis"); await irAParte();
const delTrabajador = await responsables();
console.log(`dirección ve ${deLaDireccion} responsables; trabajador sin personal ve ${delTrabajador}`);
const ok = deLaDireccion > 1 && delTrabajador === 0;
console.log(ok ? "OK: no quedan datos de la cuenta anterior" : "FALLA: se ven datos de la cuenta anterior");
await browser.close();
process.exit(ok ? 0 : 1);
