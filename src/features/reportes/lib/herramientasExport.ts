import * as XLSX from "xlsx-js-style";
import type { TrabajadorHerramientas } from "@/features/reportes/api/herramientasTrabajadorApi";

const fmt = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};
const num = (n: number) => (Number.isInteger(n) ? n : Math.round(n * 100) / 100);
const unidadCorta = (u: string) => {
  const x = (u || "").trim().toLowerCase();
  return ({ piezas: "pza", pieza: "pza", pzas: "pza", kilos: "kg", metro: "m" } as Record<string, string>)[x] ?? x;
};

const ACLARACION =
  "ACLARACION: estas cantidades salen unicamente de los vales de salida entregados. NO es el stock real ni un inventario fisico de herramientas: las devoluciones, bajas o perdidas no se registran en el sistema, por eso 'TENDRIA A LA FECHA' es solo lo entregado acumulado, no lo que realmente existe hoy.";
const E_AVISO = { font: { bold: true, sz: 10, color: { rgb: "7A4B00" } }, fill: { fgColor: { rgb: "FFF2CC" } }, alignment: { horizontal: "left", vertical: "center", wrapText: true }, border: undefined };

const borde = { style: "thin", color: { rgb: "888888" } };
const caja = { top: borde, bottom: borde, left: borde, right: borde };
const centro = { horizontal: "center", vertical: "center", wrapText: true };

type Estilo = Record<string, unknown>;
const E = {
  gris: { font: { bold: true }, fill: { fgColor: { rgb: "D9D9D9" } }, alignment: centro, border: caja } as Estilo,
  verde: { font: { bold: true }, fill: { fgColor: { rgb: "E2EFDA" } }, alignment: centro, border: caja } as Estilo,
  nombre: { font: { bold: true }, alignment: centro, border: caja } as Estilo,
  etiqueta: { font: { bold: true, sz: 9 }, alignment: centro, border: caja } as Estilo,
  dato: { font: { sz: 10 }, alignment: centro, border: caja } as Estilo,
  vacio: { font: { sz: 9, color: { rgb: "999999" } }, alignment: centro, border: caja } as Estilo
};

function nombreHoja(nombre: string, usados: Set<string>) {
  const base = nombre.replace(/[\\/*?:[\]]/g, " ").trim().slice(0, 31) || "Hoja";
  let n = base;
  let i = 2;
  while (usados.has(n)) n = `${base.slice(0, 28)}(${i++})`;
  usados.add(n);
  return n;
}

/** Excel en el mismo formato del kardex manual: una hoja por trabajador, dotación + cambios. */
export function exportHerramientasKardexClasicoExcel(params: {
  trabajadores: TrabajadorHerramientas[];
  fechaInicio: string;
  fechaFin: string;
}) {
  const wb = XLSX.utils.book_new();
  const usados = new Set<string>();

  // Hoja resumen
  const resumen: (string | number)[][] = [
    ["Empresa Minera MARTE S.R.L."],
    ["HERRAMIENTAS ENTREGADAS POR TRABAJADOR"],
    [`Periodo: ${params.fechaInicio ? fmt(params.fechaInicio) : "inicio"} al ${params.fechaFin ? fmt(params.fechaFin) : "hoy"} · Fuente: vales entregados del sistema, sin los anulados`],
    [ACLARACION],
    ["N°", "TRABAJADOR / SOLICITANTE", "HERRAMIENTAS DISTINTAS", "ENTREGAS EN EL PERIODO"]
  ];
  params.trabajadores.forEach((t, i) =>
    resumen.push([i + 1, t.nombre, t.herramientas.length, t.herramientas.reduce((a, h) => a + h.entregas.length, 0)])
  );
  const wsR = XLSX.utils.aoa_to_sheet(resumen);
  wsR["!cols"] = [{ wch: 5 }, { wch: 44 }, { wch: 24 }, { wch: 12 }];
  for (let c = 0; c < 4; c++) {
    const ref = XLSX.utils.encode_cell({ r: 4, c });
    if (wsR[ref]) (wsR[ref] as XLSX.CellObject).s = E.gris;
  }
  wsR["!merges"] = [{ s: { r: 3, c: 0 }, e: { r: 3, c: 3 } }];
  wsR["!rows"] = [{}, {}, {}, { hpt: 62 }];
  wsR["A4"].s = E_AVISO;
  XLSX.utils.book_append_sheet(wb, wsR, "RESUMEN");

  for (const t of params.trabajadores) {
    const OFF = 4; // columnas fijas: descripción, al inicio, entregado, a la fecha
    const maxEntregas = Math.max(6, ...t.herramientas.map((h) => h.entregas.length));
    const ultimaCol = OFF + maxEntregas * 2;
    const ws: XLSX.WorkSheet = {};
    const merges: XLSX.Range[] = [];
    const put = (r: number, c: number, v: string | number, s: Estilo) => {
      ws[XLSX.utils.encode_cell({ r, c })] = { t: typeof v === "number" ? "n" : "s", v, s } as XLSX.CellObject;
    };

    put(0, 0, "Empresa Minera MARTE S.R.L.", { font: { bold: true, sz: 12 } });
    put(0, ultimaCol - 2, `GESTION ${(params.fechaFin || new Date().toISOString()).slice(0, 4)}`, { font: { bold: true, sz: 12 } });
    put(2, 0, ACLARACION, E_AVISO);
    merges.push({ s: { r: 2, c: 0 }, e: { r: 2, c: Math.max(ultimaCol - 1, 8) } });
    ws["!rows"] = [{}, {}, { hpt: 40 }, {}, {}, { hpt: 52 }];
    put(3, 0, "KARDEX DE HERRAMIENTAS DE TRABAJO", { font: { bold: true, sz: 14 }, alignment: centro });
    merges.push({ s: { r: 3, c: 0 }, e: { r: 3, c: ultimaCol - 1 } });
    put(4, 0, t.nombre, { font: { bold: true, sz: 12 } });
    put(5, 0, "DESCRIPCION DEL MATERIAL", E.gris);
    put(5, 1, `TENIA AL INICIO\n(${params.fechaInicio ? fmt(params.fechaInicio) : "—"})`, E.gris);
    put(5, 2, "ENTREGADO EN EL PERIODO", E.gris);
    put(5, 3, `TENDRIA A LA FECHA\n(segun vales)\n(${params.fechaFin ? fmt(params.fechaFin) : "hoy"})`, E.verde);
    for (let p = 0; p < maxEntregas; p++) {
      const col = OFF + p * 2;
      put(5, col, p === 0 ? "DOTACION" : `CAMBIO ${p}`, p === 0 ? E.verde : E.gris);
      put(5, col + 1, "", p === 0 ? E.verde : E.gris);
      merges.push({ s: { r: 5, c: col }, e: { r: 5, c: col + 1 } });
    }

    let r = 6;
    for (const h of t.herramientas) {
      const un = unidadCorta(h.unidad);
      for (let c = 0; c < 4; c++) merges.push({ s: { r, c }, e: { r: r + 3, c } });
      put(r, 0, h.nombre, E.nombre);
      put(r, 1, `${num(h.inicio)} ${un}`, E.dato);
      put(r, 2, `${num(h.total)} ${un}`, E.dato);
      put(r, 3, `${num(h.inicio + h.total)} ${un}`, { ...E.verde, font: { bold: true, sz: 12 } });
      for (let k = 1; k < 4; k++) for (let c = 0; c < 4; c++) put(r + k, c, "", c === 0 ? E.nombre : E.dato);
      for (let p = 0; p < maxEntregas; p++) {
        const col = OFF + p * 2;
        const e = h.entregas[p];
        const filas: [string, string | number][] = [
          ["CANTIDAD", e ? num(e.cantidad) : ""],
          ["UNIDAD", e ? un.toUpperCase() : ""],
          ["Nº VALE", e ? e.vale : ""],
          ["FECHA", e ? fmt(e.fecha) : ""]
        ];
        filas.forEach(([lab, val], k) => {
          put(r + k, col, lab, e ? E.etiqueta : E.vacio);
          put(r + k, col + 1, val, E.dato);
        });
      }
      r += 4;
    }
    put(r + 1, 0, "Nº VALE = código del vale en el sistema (8 primeros caracteres). TENIA AL INICIO = lo entregado antes de la fecha de inicio; TENDRIA A LA FECHA = al inicio + entregado en el período (no es stock real: no descuenta devoluciones ni bajas). DOTACION = primera entrega del período; CAMBIO = las siguientes.", { font: { italic: true, sz: 9 } });

    ws["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: r + 1, c: ultimaCol } });
    ws["!merges"] = merges;
    ws["!cols"] = [{ wch: 38 }, { wch: 14 }, { wch: 14 }, { wch: 16 }, ...Array.from({ length: maxEntregas * 2 }, (_, i) => ({ wch: i % 2 === 0 ? 11 : 13 }))];
    XLSX.utils.book_append_sheet(wb, ws, nombreHoja(t.nombre, usados));
  }

  XLSX.writeFile(wb, `Kardex_Clasico_Herramientas_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// ---------------------------------------------------------------------------
// Excel claro: una tabla simple por trabajador (el que se descarga por defecto)
// ---------------------------------------------------------------------------
const esConteo = (u: string) => !/^(m|mt|mts|metro|metros|kg|kilo|kilos|lt|lts|litro|litros)$/i.test((u || "").trim());
const titulo = { font: { bold: true, sz: 14, color: { rgb: "14365D" } }, alignment: { horizontal: "left", vertical: "center" } } as Estilo;
const cab = { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "14365D" } }, alignment: centro, border: caja } as Estilo;
const cabVerde = { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "2E7D32" } }, alignment: centro, border: caja } as Estilo;
const celda = (zebra: boolean, extra: Estilo = {}) =>
  ({ font: { sz: 10 }, fill: { fgColor: { rgb: zebra ? "F2F5FA" : "FFFFFF" } }, alignment: { vertical: "center", wrapText: true }, border: caja, ...extra }) as Estilo;
const celdaNum = (zebra: boolean, extra: Estilo = {}) => celda(zebra, { alignment: { horizontal: "center", vertical: "center" }, ...extra });

export function exportHerramientasTrabajadorExcel(params: {
  trabajadores: TrabajadorHerramientas[];
  fechaInicio: string;
  fechaFin: string;
}) {
  const wb = XLSX.utils.book_new();
  const usados = new Set<string>();
  const ini = params.fechaInicio ? fmt(params.fechaInicio) : "el inicio";
  const fin = params.fechaFin ? fmt(params.fechaFin) : "hoy";
  const empresa = { font: { bold: true, sz: 12 } } as Estilo;

  // ---- RESUMEN
  const wsR: XLSX.WorkSheet = {};
  const mR: XLSX.Range[] = [];
  const putR = (r: number, c: number, v: string | number, s: Estilo) => {
    wsR[XLSX.utils.encode_cell({ r, c })] = { t: typeof v === "number" ? "n" : "s", v, s } as XLSX.CellObject;
  };
  putR(0, 0, "Empresa Minera MARTE S.R.L.", empresa);
  putR(1, 0, "HERRAMIENTAS ENTREGADAS POR TRABAJADOR - RESUMEN", titulo);
  putR(2, 0, `Periodo: del ${ini} al ${fin}. Fuente: vales de salida entregados del sistema (sin los anulados).`, { font: { sz: 10 } });
  putR(3, 0, ACLARACION, E_AVISO);
  mR.push({ s: { r: 3, c: 0 }, e: { r: 3, c: 6 } });
  ["N°", "TRABAJADOR", "HERRAMIENTAS DISTINTAS", `PIEZAS AL INICIO (${ini})`, "PIEZAS ENTREGADAS EN EL PERIODO", `TENDRIAN A LA FECHA (${fin})`, "ENTREGAS (vales) EN EL PERIODO"].forEach((t, c) =>
    putR(5, c, t, c === 5 ? cabVerde : cab)
  );
  let tI = 0;
  let tP = 0;
  params.trabajadores.forEach((t, i) => {
    const conteo = t.herramientas.filter((h) => esConteo(h.unidad));
    const pi = conteo.reduce((a, h) => a + h.inicio, 0);
    const pp = conteo.reduce((a, h) => a + h.total, 0);
    tI += pi;
    tP += pp;
    const z = i % 2 === 1;
    putR(6 + i, 0, i + 1, celdaNum(z));
    putR(6 + i, 1, t.nombre, celda(z, { font: { bold: true, sz: 10 } }));
    putR(6 + i, 2, t.herramientas.length, celdaNum(z));
    putR(6 + i, 3, num(pi), celdaNum(z));
    putR(6 + i, 4, num(pp), celdaNum(z));
    putR(6 + i, 5, num(pi + pp), celdaNum(z, { font: { bold: true, sz: 10 } }));
    putR(6 + i, 6, t.herramientas.reduce((a, h) => a + h.entregas.length, 0), celdaNum(z));
  });
  const rt = 6 + params.trabajadores.length;
  putR(rt, 1, "TOTAL (solo piezas, sin metros/kg/lt)", { ...cab, alignment: { horizontal: "left", vertical: "center" } } as Estilo);
  putR(rt, 3, num(tI), cab);
  putR(rt, 4, num(tP), cab);
  putR(rt, 5, num(tI + tP), cabVerde);
  wsR["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rt, c: 6 } });
  wsR["!merges"] = mR;
  wsR["!cols"] = [{ wch: 5 }, { wch: 36 }, { wch: 14 }, { wch: 18 }, { wch: 20 }, { wch: 20 }, { wch: 18 }];
  wsR["!rows"] = [{}, {}, {}, { hpt: 58 }, {}, { hpt: 46 }];
  wsR["!freeze"] = { xSplit: 0, ySplit: 6 } as never;
  XLSX.utils.book_append_sheet(wb, wsR, "RESUMEN");

  // ---- una hoja por trabajador
  for (const t of params.trabajadores) {
    const ws: XLSX.WorkSheet = {};
    const merges: XLSX.Range[] = [];
    const put = (r: number, c: number, v: string | number, s: Estilo) => {
      ws[XLSX.utils.encode_cell({ r, c })] = { t: typeof v === "number" ? "n" : "s", v, s } as XLSX.CellObject;
    };
    put(0, 0, "Empresa Minera MARTE S.R.L.", empresa);
    put(1, 0, `HERRAMIENTAS ENTREGADAS A: ${t.nombre}`, titulo);
    put(2, 0, `Periodo: del ${ini} al ${fin}. Fuente: vales de salida entregados del sistema (sin los anulados).`, { font: { sz: 10 } });
    put(3, 0, ACLARACION, E_AVISO);
    merges.push({ s: { r: 3, c: 0 }, e: { r: 3, c: 6 } });
    ["N°", "HERRAMIENTA", "UNIDAD", `TENIA AL INICIO\n(${ini})`, "ENTREGADO EN EL PERIODO", `TENDRIA A LA FECHA\n(segun vales, ${fin})`, "DETALLE DE LAS ENTREGAS DEL PERIODO\n(fecha - cantidad - N° de vale)"].forEach((h, c) =>
      put(5, c, h, c === 5 ? cabVerde : cab)
    );
    let lineasTotal = 0;
    t.herramientas.forEach((h, i) => {
      const z = i % 2 === 1;
      const un = unidadCorta(h.unidad);
      const detalle = h.entregas.length
        ? h.entregas.map((e) => `${fmt(e.fecha)}  -  ${num(e.cantidad)} ${un}  -  vale ${e.vale}`).join("\n")
        : "Sin entregas en este periodo";
      lineasTotal += Math.max(1, h.entregas.length);
      put(6 + i, 0, i + 1, celdaNum(z));
      put(6 + i, 1, h.nombre, celda(z, { font: { bold: true, sz: 10 } }));
      put(6 + i, 2, un, celdaNum(z));
      put(6 + i, 3, num(h.inicio), celdaNum(z));
      put(6 + i, 4, num(h.total), celdaNum(z));
      put(6 + i, 5, num(h.inicio + h.total), celdaNum(z, { font: { bold: true, sz: 11 }, fill: { fgColor: { rgb: "E2EFDA" } } }));
      put(6 + i, 6, detalle, celda(z, { font: { sz: 9, color: { rgb: h.entregas.length ? "000000" : "888888" } } }));
      (ws["!rows"] = ws["!rows"] ?? [])[6 + i] = { hpt: Math.max(20, 13 * Math.max(1, h.entregas.length) + 6) };
    });
    const conteo = t.herramientas.filter((h) => esConteo(h.unidad));
    const pi = conteo.reduce((a, h) => a + h.inicio, 0);
    const pp = conteo.reduce((a, h) => a + h.total, 0);
    const rt = 6 + t.herramientas.length;
    put(rt, 1, "TOTAL (solo piezas, sin metros/kg/lt)", { ...cab, alignment: { horizontal: "left", vertical: "center" } } as Estilo);
    put(rt, 2, "", cab);
    put(rt, 3, num(pi), cab);
    put(rt, 4, num(pp), cab);
    put(rt, 5, num(pi + pp), cabVerde);
    put(rt + 2, 0, "Nº vale = código del vale en el sistema (8 primeros caracteres). Cantidades según vales entregados; no descuentan devoluciones, bajas ni pérdidas.", { font: { italic: true, sz: 9 } });
    ws["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rt + 2, c: 6 } });
    ws["!merges"] = merges;
    ws["!cols"] = [{ wch: 5 }, { wch: 40 }, { wch: 9 }, { wch: 16 }, { wch: 17 }, { wch: 22 }, { wch: 46 }];
    const rows = ws["!rows"] ?? [];
    rows[3] = { hpt: 58 };
    rows[5] = { hpt: 48 };
    ws["!rows"] = rows;
    ws["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 5, c: 0 }, e: { r: rt - 1, c: 6 } }) };
    (ws as Record<string, unknown>)["!freeze"] = undefined;
    void lineasTotal;
    XLSX.utils.book_append_sheet(wb, ws, nombreHoja(t.nombre, usados));
  }

  XLSX.writeFile(wb, `Herramientas_por_trabajador_${new Date().toISOString().slice(0, 10)}.xlsx`);
}
