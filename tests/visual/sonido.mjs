// La campanita suena al cargar la app con avisos sin leer (y espera un gesto si el navegador lo exige).
import { chromium } from "@playwright/test";
const BASE = process.env.BASE_URL ?? "http://localhost:5173";
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: "block" });
await ctx.addInitScript(() => {
  window.__osc = 0;
  const orig = AudioContext.prototype.createOscillator;
  AudioContext.prototype.createOscillator = function () { window.__osc++; return orig.call(this); };
});
const page = await ctx.newPage();
let ok = 0, mal = 0;
const check = (n, c, x = "") => { c ? ok++ : mal++; console.log(c ? "OK  " : "XX  ", n, x); };
await page.goto(BASE + "/login");
await page.locator('input[type="email"]').first().fill("demo.elena@demo.marte.local");
await page.locator('input[type="password"]').first().fill("Demo1234!");
await page.locator('button[type="submit"]').first().click();
await page.waitForURL((u) => !u.pathname.startsWith("/login"));
await page.waitForTimeout(2500);
const label = await page.getByRole("button", { name: /Notificaciones/ }).getAttribute("aria-label");
check("hay avisos sin leer", /sin leer/.test(label), label);
check("suena al iniciar sesión", (await page.evaluate(() => window.__osc)) >= 4, await page.evaluate(() => window.__osc));
// Recarga sin gesto: queda pendiente y suena al primer clic
await page.reload();
await page.waitForTimeout(2500);
const antes = await page.evaluate(() => window.__osc);
await page.mouse.click(600, 400);
await page.waitForTimeout(800);
const despues = await page.evaluate(() => window.__osc);
check("tras recargar suena (de inmediato o al primer clic)", despues >= 4, `${antes} -> ${despues}`);
// Silenciar
await page.getByRole("button", { name: /Notificaciones/ }).click();
await page.getByRole("button", { name: "Silenciar sonido" }).click();
await page.keyboard.press("Escape");
await page.reload();
await page.waitForTimeout(2500);
await page.mouse.click(600, 400);
await page.waitForTimeout(800);
check("silenciada: no suena", (await page.evaluate(() => window.__osc)) === 0, await page.evaluate(() => window.__osc));
console.log(`${ok} OK, ${mal} mal`);
await browser.close();
process.exit(mal ? 1 : 0);
