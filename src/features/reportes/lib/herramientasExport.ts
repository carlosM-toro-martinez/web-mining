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
export function exportHerramientasTrabajadorExcel(params: {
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
    [],
    ["N°", "TRABAJADOR / SOLICITANTE", "HERRAMIENTAS DISTINTAS", "ENTREGAS"]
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
  XLSX.utils.book_append_sheet(wb, wsR, "RESUMEN");

  for (const t of params.trabajadores) {
    const maxEntregas = Math.max(8, ...t.herramientas.map((h) => h.entregas.length));
    const ultimaCol = 2 + maxEntregas * 2;
    const ws: XLSX.WorkSheet = {};
    const merges: XLSX.Range[] = [];
    const put = (r: number, c: number, v: string | number, s: Estilo) => {
      ws[XLSX.utils.encode_cell({ r, c })] = { t: typeof v === "number" ? "n" : "s", v, s } as XLSX.CellObject;
    };

    put(0, 0, "Empresa Minera MARTE S.R.L.", { font: { bold: true, sz: 12 } });
    put(0, ultimaCol - 2, `GESTION ${(params.fechaFin || new Date().toISOString()).slice(0, 4)}`, { font: { bold: true, sz: 12 } });
    put(3, 0, "KARDEX DE HERRAMIENTAS DE TRABAJO", { font: { bold: true, sz: 14 }, alignment: centro });
    merges.push({ s: { r: 3, c: 0 }, e: { r: 3, c: ultimaCol - 1 } });
    put(4, 0, t.nombre, { font: { bold: true, sz: 12 } });
    put(5, 0, "DESCRIPCION DEL MATERIAL", E.gris);
    put(5, 1, "TOTAL ENTREGADO", E.gris);
    for (let p = 0; p < maxEntregas; p++) {
      const col = 2 + p * 2;
      put(5, col, p === 0 ? "DOTACION" : `CAMBIO ${p}`, p === 0 ? E.verde : E.gris);
      put(5, col + 1, "", p === 0 ? E.verde : E.gris);
      merges.push({ s: { r: 5, c: col }, e: { r: 5, c: col + 1 } });
    }

    let r = 6;
    for (const h of t.herramientas) {
      const un = unidadCorta(h.unidad);
      merges.push({ s: { r, c: 0 }, e: { r: r + 3, c: 0 } }, { s: { r, c: 1 }, e: { r: r + 3, c: 1 } });
      put(r, 0, h.nombre, E.nombre);
      put(r, 1, `${num(h.total)} ${un}`, E.dato);
      for (let k = 1; k < 4; k++) {
        put(r + k, 0, "", E.nombre);
        put(r + k, 1, "", E.dato);
      }
      for (let p = 0; p < maxEntregas; p++) {
        const col = 2 + p * 2;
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
    put(r + 1, 0, "Nº VALE = código del vale en el sistema (8 primeros caracteres). DOTACION = primera entrega; CAMBIO = entregas siguientes de la misma herramienta.", { font: { italic: true, sz: 9 } });

    ws["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: r + 1, c: ultimaCol } });
    ws["!merges"] = merges;
    ws["!cols"] = [{ wch: 38 }, { wch: 18 }, ...Array.from({ length: maxEntregas * 2 }, (_, i) => ({ wch: i % 2 === 0 ? 11 : 13 }))];
    XLSX.utils.book_append_sheet(wb, ws, nombreHoja(t.nombre, usados));
  }

  XLSX.writeFile(wb, `Kardex_Herramientas_${new Date().toISOString().slice(0, 10)}.xlsx`);
}
