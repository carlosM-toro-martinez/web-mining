import { chromium } from "@playwright/test";
export const BASE = process.env.BASE_URL ?? "http://localhost:5173";
export async function abrir() {
  const browser = await chromium.launch();
  return browser;
}
export async function sesion(browser, clave, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "es-BO", timezoneId: "America/La_Paz", serviceWorkers: "block", ...opts });
  const page = await ctx.newPage();
  const errores = [];
  page.on("pageerror", (e) => errores.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errores.push("console: " + m.text().slice(0, 200)); });
  await page.goto(BASE + "/login");
  await page.locator('input[type="email"], input[name="email"]').first().fill(`demo.${clave}@demo.marte.local`);
  await page.locator('input[type="password"]').first().fill("Demo1234!");
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 15000 });
  return { ctx, page, errores };
}
