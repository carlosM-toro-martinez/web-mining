// Solicitud de cotización en Excel: el proveedor llena disponibilidad y precios, y el total se calcula solo.
import * as XLSX from "xlsx-js-style";
import type { Cotizacion } from "@/features/pedidosLocales/api";
import { codigoCotizacion } from "@/features/pedidosLocales/cotizacionPdf";
import { fechaLarga } from "@/features/pedidosLocales/ui";

const AZUL = "14284B";
const borde = { style: "thin", color: { rgb: "96A0AF" } } as const;
const bordes = { top: borde, bottom: borde, left: borde, right: borde };

export function descargarCotizacionExcel(c: Cotizacion) {
  const filas: (string | number | null)[][] = [
    ["EMPRESA MINERA MARTE S.R.L."],
    ["SOLICITUD DE COTIZACIÓN"],
    [`N° ${codigoCotizacion(c)}`],
    [`Lipeña, ${fechaLarga(c.creadoEn)}`],
    [],
    ["Señores:", c.proveedor.nombre.toUpperCase()],
    ["NIT:", c.proveedor.nit ?? ""],
    ["Atención:", c.proveedor.contacto ?? ""],
    [],
    ["Agradeceremos cotizarnos los siguientes ítems. Llene las celdas de color amarillo: disponible, precio unitario (el total se calcula solo) y entrega."],
    [],
    ["ÍTEM", "CANT.", "UNIDAD", "DESCRIPCIÓN", "DISPONIBLE", "P. UNIT. (Bs)", "TOTAL (Bs)", "ENTREGA / OBSERVACIÓN"]
  ];
  const inicio = filas.length + 1; // fila (1-based) del primer ítem
  c.lineas.forEach((l, i) => filas.push([i + 1, Number(l.cantidad), l.unidad, l.descripcion, null, null, null, null]));
  const fin = inicio + c.lineas.length - 1;
  filas.push(["", "", "", "", "", "TOTAL Bs.", null, ""]);
  filas.push([]);
  filas.push(["Validez de la oferta:"]);
  filas.push(["Tiempo de entrega:"]);
  filas.push(["Forma de pago:"]);
  filas.push(["Lugar de entrega:"]);
  if (c.nota) filas.push([], [`Nota: ${c.nota}`]);
  filas.push([], [`Solicita: ${c.creadoPor.nombre} · Empresa Minera MARTE S.R.L.`]);

  const ws = XLSX.utils.aoa_to_sheet(filas);

  // Fórmulas de total por fila y total general
  c.lineas.forEach((_, i) => {
    const r = inicio + i;
    ws[`G${r}`] = { t: "n", f: `IF(F${r}="","",IF(E${r}="",B${r},E${r})*F${r})`, s: {} };
  });
  const filaTotal = fin + 1;
  ws[`G${filaTotal}`] = { t: "n", f: `SUM(G${inicio}:G${fin})`, s: {} };

  const rango = XLSX.utils.decode_range(ws["!ref"] as string);
  rango.e.c = Math.max(rango.e.c, 7);
  ws["!ref"] = XLSX.utils.encode_range(rango);
  ws["!cols"] = [{ wch: 7 }, { wch: 9 }, { wch: 10 }, { wch: 46 }, { wch: 13 }, { wch: 15 }, { wch: 15 }, { wch: 28 }];
  ws["!merges"] = [
    { s: { r: 9, c: 0 }, e: { r: 9, c: 7 } },
    { s: { r: 5, c: 1 }, e: { r: 5, c: 4 } }
  ];

  const set = (ref: string, s: object) => {
    ws[ref] = { ...(ws[ref] ?? { t: "s", v: "" }), s };
  };
  set("A1", { font: { bold: true, sz: 14, color: { rgb: AZUL } } });
  set("A2", { font: { bold: true, sz: 16, color: { rgb: AZUL } } });
  set("A3", { font: { bold: true, sz: 11 } });
  set("A6", { font: { bold: true } });
  set("B6", { font: { bold: true, sz: 12 } });
  set("A10", { alignment: { wrapText: true, vertical: "top" }, font: { italic: true } });
  ws["!rows"] = [];
  ws["!rows"][9] = { hpt: 32 };

  for (let col = 0; col < 8; col += 1) {
    const ref = XLSX.utils.encode_cell({ r: inicio - 2, c: col });
    set(ref, { font: { bold: true, color: { rgb: "FFFFFF" }, sz: 10 }, fill: { fgColor: { rgb: AZUL } }, alignment: { horizontal: "center", vertical: "center", wrapText: true }, border: bordes });
  }
  const amarillo = { fgColor: { rgb: "FFF7CC" } };
  for (let i = 0; i < c.lineas.length; i += 1) {
    const r = inicio + i;
    const base = { border: bordes, alignment: { vertical: "center", wrapText: true } };
    set(`A${r}`, { ...base, alignment: { ...base.alignment, horizontal: "center" } });
    set(`B${r}`, { ...base, alignment: { ...base.alignment, horizontal: "center" } });
    set(`C${r}`, { ...base, alignment: { ...base.alignment, horizontal: "center" } });
    set(`D${r}`, base);
    set(`E${r}`, { ...base, fill: amarillo, alignment: { ...base.alignment, horizontal: "center" } });
    set(`F${r}`, { ...base, fill: amarillo, numFmt: "#,##0.00" });
    set(`G${r}`, { ...base, numFmt: "#,##0.00", font: { bold: true } });
    set(`H${r}`, { ...base, fill: amarillo });
  }
  set(`F${filaTotal}`, { font: { bold: true, color: { rgb: AZUL } }, alignment: { horizontal: "right" } });
  set(`G${filaTotal}`, { font: { bold: true, color: { rgb: AZUL } }, numFmt: "#,##0.00", fill: { fgColor: { rgb: "EBEFF6" } }, border: bordes });
  for (let k = 1; k <= 4; k += 1) {
    const r = filaTotal + 1 + k;
    set(`A${r}`, { font: { bold: true } });
    set(`B${r}`, { fill: amarillo, border: bordes });
    set(`C${r}`, { fill: amarillo, border: bordes });
    set(`D${r}`, { fill: amarillo, border: bordes });
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Cotización");
  XLSX.writeFile(wb, `Cotizacion_${codigoCotizacion(c).replace("/", "-")}_${c.proveedor.nombre.replace(/[^\w]+/g, "_").slice(0, 30)}.xlsx`);
}
