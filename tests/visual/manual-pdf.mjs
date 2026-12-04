// Genera los PDF de los 3 manuales desde el HTML:  node tests/visual/manual-pdf.mjs
import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
const manuales = ["manual-1-trabajador", "manual-2-jefe", "manual-3-direccion"];
const b = await chromium.launch();
for (const m of manuales) {
  const p = await b.newPage();
  await p.goto(pathToFileURL(`${process.cwd()}/docs/manual/${m}.html`).href);
  await p.pdf({
    path: `docs/manual/${m}.pdf`,
    format: "A4",
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: "<span></span>",
    footerTemplate: `<div style="width:100%;font-size:8px;color:#6b7280;padding:0 14mm;display:flex;justify-content:space-between;font-family:Arial,sans-serif">
      <span>Minera Marte · Módulo Tareas y Parte diario · Elaborado por Ing. Carlos Mario Toro Martinez</span>
      <span>Página <span class="pageNumber"></span> de <span class="totalPages"></span></span></div>`,
    margin: { top: "14mm", bottom: "18mm", left: "12mm", right: "12mm" }
  });
  await p.close();
  console.log("PDF:", m);
}
await b.close();
