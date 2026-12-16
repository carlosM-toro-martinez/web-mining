import * as XLSX from "xlsx-js-style";
import { montoEnLetras } from "@/features/solicitudesPago/lib/montoEnLetras";

// "Solicitud de presupuesto" de Minera Marte: el Excel que se manda a La Paz
// pidiendo la remesa del mes. El formato (títulos, columnas, firmas) es el de
// la hoja que ya usa el cliente (SOLICITUD PRESUPUESTO NOVIEMBRE.xlsx), así que
// no se debe cambiar a la ligera: lo que se descarga tiene que verse igual y lo
// que se carga se lee de esa misma estructura.

const MESES = [
  "ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO",
  "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"
];

export interface FilaSolicitud {
  concepto: string;
  cantidad: string;
  monto: number;
}

export interface SolicitudPresupuesto {
  /** Título tal como sale en la hoja: "PRESUPUESTO MES DE NOVIEMBRE 2026". */
  titulo: string;
  anio: number;
  mes: number;
  filas: FilaSolicitud[];
  /** Saldo del presupuesto del mes anterior, que se descuenta del total. */
  saldoAnterior: number;
}

export interface SolicitudLeida {
  hoja: string;
  titulo: string;
  /** Mes y año si el título los trae ("... MES DE NOVIEMBRE 2026"). */
  anio: number | null;
  mes: number | null;
  filas: FilaSolicitud[];
  saldoAnterior: number;
  total: number;
  /** Conceptos que traían texto pero no un precio válido (no se cargan). */
  sinPrecio: string[];
}

export function nombreMes(mes: number) {
  return MESES[mes - 1] ?? "";
}

export function tituloPresupuesto(mes: number, anio: number) {
  return `PRESUPUESTO MES DE ${nombreMes(mes)} ${anio}`;
}

// Nombre con el que se crea la remesa al cargar una hoja de presupuesto.
export function nombreRemesaPresupuesto(mes: number) {
  return `REMESA PRESUPUESTO ${nombreMes(mes)}`;
}

// ---------------------------------------------------------------------------
// Descargar
// ---------------------------------------------------------------------------

const BORDE_FINO = { style: "thin", color: { rgb: "000000" } } as const;
const BORDE_MEDIO = { style: "medium", color: { rgb: "000000" } } as const;
const BORDE_PELO = { style: "hair", color: { rgb: "000000" } } as const;
const BLANCO = { patternType: "solid", fgColor: { rgb: "FFFFFF" } } as const;
const CREMA = { patternType: "solid", fgColor: { rgb: "EEECE1" } } as const;

type Estilo = NonNullable<XLSX.CellObject["s"]>;
type Hoja = XLSX.WorkSheet;

function direccion(fila: number, col: number) {
  return XLSX.utils.encode_cell({ r: fila - 1, c: col });
}

function poner(hoja: Hoja, fila: number, col: number, valor: string | number | null, estilo: Estilo, extra: Partial<XLSX.CellObject> = {}) {
  const ref = direccion(fila, col);
  const base: XLSX.CellObject =
    valor === null ? { t: "z" } : typeof valor === "number" ? { t: "n", v: valor } : { t: "s", v: valor };
  hoja[ref] = { ...base, s: estilo, ...extra };
}

function formula(hoja: Hoja, fila: number, col: number, f: string, v: number, estilo: Estilo) {
  hoja[direccion(fila, col)] = { t: "n", f, v, z: "#,##0.00", s: estilo };
}

function agregarCombinacion(hoja: Hoja, f1: number, c1: number, f2: number, c2: number) {
  hoja["!merges"] = [...(hoja["!merges"] ?? []), { s: { r: f1 - 1, c: c1 }, e: { r: f2 - 1, c: c2 } }];
}

export function construirHojaSolicitud(solicitud: SolicitudPresupuesto, opciones: { conSaldo?: boolean } = {}): Hoja {
  const hoja: Hoja = {};
  const { filas } = solicitud;
  const conSaldo = opciones.conSaldo ?? solicitud.saldoAnterior > 0;
  const sufijo = `${String(solicitud.mes).padStart(2, "0")}/${String(solicitud.anio).slice(-2)}`;

  // ---- Encabezado ----
  poner(hoja, 1, 0, "              SAN PABLO DE LIPEZ", { font: { name: "Calibri", sz: 10 } });
  poner(hoja, 1, 1, "Empresa Minera ", { font: { name: "Calibri", sz: 16, bold: true } });
  poner(hoja, 2, 1, "MARTE S.R.L.", { font: { name: "Calibri", sz: 16, bold: true, underline: true } });
  poner(hoja, 4, 1, solicitud.titulo, { font: { name: "Calibri", sz: 16, bold: true }, alignment: { horizontal: "center" } });
  const bordeNumero = { top: BORDE_PELO, bottom: BORDE_PELO, left: BORDE_PELO, right: BORDE_PELO };
  poner(hoja, 4, 2, `N° ${sufijo} `, {
    font: { name: "Calibri", sz: 14, bold: true },
    alignment: { horizontal: "left", vertical: "center" },
    border: bordeNumero,
    fill: BLANCO
  });
  poner(hoja, 4, 3, null, { border: { top: BORDE_PELO, bottom: BORDE_PELO, right: BORDE_PELO } });
  agregarCombinacion(hoja, 4, 2, 4, 3);
  poner(hoja, 5, 1, " ", { font: { name: "Calibri", sz: 14 }, alignment: { horizontal: "center" } });

  const cambria = { font: { name: "Cambria", sz: 11 } };
  poner(hoja, 6, 0, "Sr.", cambria);
  poner(hoja, 7, 0, "Lic.Luis M.Mercado R.", cambria);
  poner(hoja, 8, 0, "Presidente Ejecutivo", cambria);
  poner(hoja, 9, 0, "LA PAZ", cambria);
  poner(
    hoja,
    11,
    0,
    "SOLICITADO POR: Encargado sector, EMPRESA MINERA MARTE S.R.L. Mina Lipeña, Zenón Canaviri A.",
    { font: { name: "Cambria", sz: 11 }, alignment: { horizontal: "left", wrapText: true } }
  );
  agregarCombinacion(hoja, 11, 0, 12, 3);

  // ---- Tabla ----
  const encabezado = (col: number, texto: string, negrita: boolean): Estilo => ({
    font: { name: "Calibri", sz: 11, bold: negrita },
    alignment: { horizontal: "center", vertical: "center" },
    border: {
      top: BORDE_MEDIO,
      bottom: BORDE_FINO,
      left: col === 0 ? BORDE_MEDIO : BORDE_FINO,
      right: col === 3 ? BORDE_MEDIO : BORDE_FINO
    }
  });
  poner(hoja, 13, 0, "N°", encabezado(0, "N°", true));
  poner(hoja, 13, 1, "C O N C E P T O", encabezado(1, "", false));
  poner(hoja, 13, 2, "CANTIDAD ", encabezado(2, "", true));
  poner(hoja, 13, 3, "PRECIO", encabezado(3, "", true));

  const primera = 14;
  const alturasFilas: Record<number, number> = {};
  filas.forEach((fila, i) => {
    const r = primera + i;
    const borde = (col: number) => ({
      top: BORDE_FINO,
      bottom: BORDE_FINO,
      left: col === 0 ? BORDE_MEDIO : BORDE_FINO,
      right: col === 3 ? BORDE_MEDIO : BORDE_FINO
    });
    const centrado = { horizontal: "center", vertical: "center" } as const;
    poner(hoja, r, 0, i + 1, { font: { name: "Calibri", sz: 11 }, alignment: centrado, border: borde(0) });
    // Un concepto muy largo no cabe en una línea de la columna: la fila crece.
    const largo = fila.concepto.length > 100;
    poner(hoja, r, 1, fila.concepto, { font: { name: "Calibri", sz: 11 }, alignment: largo ? { wrapText: true } : {}, border: borde(1) });
    if (largo) alturasFilas[r] = 27.75;
    const cantidadNumerica = fila.cantidad !== "" && /^\d+([.,]\d+)?$/.test(fila.cantidad.trim());
    poner(
      hoja,
      r,
      2,
      cantidadNumerica ? Number(fila.cantidad.trim().replace(",", ".")) : fila.cantidad,
      { font: { name: "Calibri", sz: 11 }, alignment: centrado, border: borde(2) }
    );
    poner(hoja, r, 3, fila.monto || null, { font: { name: "Calibri", sz: 10 }, alignment: centrado, border: borde(3) }, { z: "0.00" });
  });

  const ultima = primera + filas.length - 1;
  const total = filas.reduce((suma, f) => suma + f.monto, 0);
  const T = ultima + 1;

  // ---- Totales ----
  poner(hoja, T, 1, "TOTAL PRESUPUESTO:", { font: { name: "Calibri", sz: 9, bold: true }, alignment: { horizontal: "right" } });
  formula(hoja, T, 2, `SUM(D${primera}:D${ultima})`, total, {
    font: { name: "Calibri", sz: 9, bold: true },
    alignment: { horizontal: "center" },
    fill: BLANCO
  });
  poner(hoja, T, 3, null, { fill: BLANCO });
  agregarCombinacion(hoja, T, 2, T, 3);

  let totalSolicitado = total;
  if (conSaldo) {
    const mesAnterior = solicitud.mes === 1 ? 12 : solicitud.mes - 1;
    const relleno: Estilo = { font: { name: "Calibri", sz: 12, bold: true }, alignment: { horizontal: "right" }, fill: BLANCO };
    for (const fila of [T + 1, T + 3]) {
      poner(hoja, fila, 2, null, relleno, { z: "#,##0.00" });
      poner(hoja, fila, 3, null, relleno, { z: "#,##0.00" });
    }
    poner(hoja, T + 2, 1, `SALDO PRESUPUESTO MES DE ${nombreMes(mesAnterior)}`, {
      font: { name: "Calibri", sz: 11, bold: true },
      alignment: { horizontal: "right" },
      fill: BLANCO
    });
    poner(hoja, T + 2, 2, solicitud.saldoAnterior || null, {
      font: { name: "Calibri", sz: 10, bold: true },
      alignment: { horizontal: "center" },
      fill: CREMA
    }, { z: "#,##0.00" });
    poner(hoja, T + 2, 3, null, { fill: CREMA });
    agregarCombinacion(hoja, T + 2, 2, T + 2, 3);

    totalSolicitado = total - solicitud.saldoAnterior;
    poner(hoja, T + 4, 1, `TOTAL PRESUPUESTO ${nombreMes(solicitud.mes)}`, {
      font: { name: "Calibri", sz: 11, bold: true },
      alignment: { horizontal: "right" }
    });
    formula(hoja, T + 4, 2, `C${T}-C${T + 2}`, totalSolicitado, {
      font: { name: "Calibri", sz: 12, bold: true },
      alignment: { horizontal: "center" },
      border: { top: BORDE_MEDIO, bottom: BORDE_MEDIO, left: BORDE_MEDIO, right: BORDE_MEDIO },
      fill: CREMA
    });
    poner(hoja, T + 4, 3, null, { border: { top: BORDE_MEDIO, bottom: BORDE_MEDIO, right: BORDE_MEDIO } });
    agregarCombinacion(hoja, T + 4, 2, T + 4, 3);
  }

  poner(hoja, T + 6, 1, montoEnLetras(totalSolicitado), { font: { name: "Calibri", sz: 11 }, alignment: { horizontal: "left" } });

  // ---- Firmas y copias ----
  poner(
    hoja,
    T + 10,
    0,
    "          Daniel  Fiorilo Z.                                                       Zenón Canaviri A.",
    { font: { name: "Cambria", sz: 10, italic: true }, alignment: { horizontal: "center" } }
  );
  agregarCombinacion(hoja, T + 10, 0, T + 10, 3);
  poner(
    hoja,
    T + 11,
    0,
    "ADMINISTRACION                                                       ENC. MINA",
    { font: { name: "Calibri", sz: 11, bold: true, italic: true }, alignment: { horizontal: "center", vertical: "top" } }
  );
  agregarCombinacion(hoja, T + 11, 0, T + 11, 3);
  poner(hoja, T + 15, 0, "CORREO ELECTRONICO", { font: { name: "Angsana New", sz: 9, bold: true } });
  const copia = { font: { name: "Calibri", sz: 8 } };
  poner(hoja, T + 16, 0, "c.c. Presidente Ejecutivo", copia);
  poner(hoja, T + 17, 0, "c.c. Lic.Wilder Luna", copia);
  poner(hoja, T + 18, 0, "c.c. Arch.", copia);

  // ---- Medidas ----
  hoja["!ref"] = `A1:E${T + 18}`;
  hoja["!cols"] = [{ wch: 3.9 }, { wch: 92 }, { wch: 10.7 }, { wch: 12.4 }, { wch: 50 }];
  const alturas: Record<number, number> = { 1: 21, 2: 26.25, 4: 21, 5: 18.75, 11: 15, 12: 15.75, ...alturasFilas };
  if (conSaldo) Object.assign(alturas, { [T + 1]: 15.75, [T + 3]: 16.5, [T + 4]: 16.5, [T + 5]: 15.75 });
  alturas[T + 15] = 15.75;
  const maxFila = T + 18;
  hoja["!rows"] = Array.from({ length: maxFila }, (_, i) => (alturas[i + 1] ? { hpt: alturas[i + 1]! } : {}));
  hoja["!pageSetup"] = { orientation: "portrait", fitToWidth: 1, fitToHeight: 0 } as unknown as Hoja["!pageSetup"];
  hoja["!sheetPr"] = { pageSetUpPr: { fitToPage: true } } as unknown as Hoja["!sheetPr"];
  return hoja;
}

function guardar(hoja: Hoja, archivo: string) {
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, "Hoja1");
  XLSX.writeFile(libro, archivo);
}

function nombreArchivo(texto: string) {
  return `${texto.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim()}.xlsx`;
}

export interface RemesaParaExportar {
  nombre: string;
  anio: number;
  mes: number;
  saldoAnterior: number;
  partidas: Array<{ id?: number; descripcion: string; cantidad?: string | null; montoPresupuestado: number | string }>;
}

// La remesa "REMESA PRESUPUESTO NOVIEMBRE" sale con el título "PRESUPUESTO MES DE
// NOVIEMBRE 2026"; cualquier otra remesa, con su propio nombre.
export function descargarSolicitudDeRemesa(remesa: RemesaParaExportar) {
  const esPresupuesto = /^remesa presupuesto/i.test(remesa.nombre.trim());
  const titulo = esPresupuesto ? tituloPresupuesto(remesa.mes, remesa.anio) : remesa.nombre.trim().toUpperCase();
  const hoja = construirHojaSolicitud({
    titulo,
    anio: remesa.anio,
    mes: remesa.mes,
    saldoAnterior: remesa.saldoAnterior,
    // En el orden en que se cargaron (la lista de la página viene por orden alfabético).
    filas: [...remesa.partidas].sort((a, b) => (a.id ?? 0) - (b.id ?? 0)).map((p) => ({
      concepto: p.descripcion,
      cantidad: p.cantidad?.trim() || "varios",
      monto: Number(p.montoPresupuestado)
    }))
  });
  guardar(hoja, nombreArchivo(esPresupuesto ? `SOLICITUD PRESUPUESTO ${nombreMes(remesa.mes)}` : `SOLICITUD ${remesa.nombre}`));
}

// Formato en blanco para que el cliente lo llene y lo cargue.
export function descargarFormatoSolicitudVacio(mes: number, anio: number) {
  const filas: FilaSolicitud[] = Array.from({ length: 15 }, () => ({ concepto: "", cantidad: "", monto: 0 }));
  const hoja = construirHojaSolicitud(
    { titulo: tituloPresupuesto(mes, anio), anio, mes, filas, saldoAnterior: 0 },
    { conSaldo: true }
  );
  guardar(hoja, nombreArchivo(`SOLICITUD PRESUPUESTO ${nombreMes(mes)}`));
}

// ---------------------------------------------------------------------------
// Cargar
// ---------------------------------------------------------------------------

function sinAcentos(texto: string) {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function aNumero(valor: unknown): number | null {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  if (typeof valor !== "string") return null;
  let limpio = valor.replace(/[^\d.,-]/g, "");
  if (!limpio) return null;
  // "1.234,56" (coma decimal) o "1,234.56" (punto decimal).
  if (limpio.includes(",") && limpio.includes(".")) {
    limpio = limpio.lastIndexOf(",") > limpio.lastIndexOf(".") ? limpio.replace(/\./g, "").replace(",", ".") : limpio.replace(/,/g, "");
  } else if (limpio.includes(",")) {
    limpio = limpio.replace(",", ".");
  }
  const n = Number(limpio);
  return Number.isFinite(n) ? n : null;
}

function texto(valor: unknown) {
  if (valor === null || valor === undefined) return "";
  return String(valor).replace(/\s+/g, " ").trim();
}

function leerHoja(nombre: string, hoja: XLSX.WorkSheet): SolicitudLeida | null {
  const filas = XLSX.utils.sheet_to_json<unknown[]>(hoja, { header: 1, raw: true, defval: "" });
  const comparable = (valor: unknown) => sinAcentos(texto(valor)).toUpperCase().replace(/\s+/g, "");
  const filaEncabezado = filas.findIndex((f) => comparable(f[1]) === "CONCEPTO");
  if (filaEncabezado < 0) return null;

  // Título: el primer texto largo de la columna B antes de la tabla (sin la
  // razón social).
  const titulo =
    filas
      .slice(0, filaEncabezado)
      .map((f) => texto(f[1]))
      .find((t) => t.length > 6 && !/^empresa minera/i.test(t) && !/^marte s\.?r\.?l/i.test(t)) ?? "";
  const periodo = sinAcentos(titulo).toUpperCase().match(/MES DE\s+([A-Z]+)\s+(\d{4})/);
  const indiceMes = periodo ? MESES.indexOf(periodo[1]!) : -1;

  const items: FilaSolicitud[] = [];
  const sinPrecio: string[] = [];
  let saldoAnterior = 0;
  for (let i = filaEncabezado + 1; i < filas.length; i += 1) {
    const fila = filas[i]!;
    const concepto = texto(fila[1]);
    const etiqueta = sinAcentos(concepto).toUpperCase();
    if (etiqueta.startsWith("TOTAL PRESUPUESTO")) {
      // Después del total puede venir el saldo del mes anterior y el total
      // final ("TOTAL PRESUPUESTO DICIEMBRE"). El Excel a veces resta el saldo
      // (C-C) y a veces lo suma con signo negativo (C+C), así que lo que se
      // descuenta se saca de la diferencia entre ambos totales.
      let saldo: number | null = null;
      let totalFinal: number | null = null;
      for (let j = i + 1; j < Math.min(filas.length, i + 8); j += 1) {
        const etiquetaJ = sinAcentos(texto(filas[j]![1])).toUpperCase();
        const valorJ = aNumero(filas[j]![2]) ?? aNumero(filas[j]![3]);
        if (etiquetaJ.startsWith("SALDO")) saldo = valorJ;
        else if (etiquetaJ.startsWith("TOTAL PRESUPUESTO")) totalFinal = valorJ;
      }
      const totalHoja = items.reduce((suma, f) => suma + f.monto, 0);
      if (saldo !== null && totalFinal !== null) {
        saldoAnterior = Math.round((totalHoja - totalFinal) * 100) / 100;
      } else if (saldo !== null) {
        saldoAnterior = Math.abs(saldo);
      }
      break;
    }
    if (!concepto) continue;
    const monto = aNumero(fila[3]);
    // Títulos de sección ("MATERIALES Y SUMINISTROS", "SERVICIOS"...): sin N°,
    // cantidad ni precio. No son partidas ni un error.
    if (monto === null && !texto(fila[0]) && !texto(fila[2])) continue;
    if (monto === null || monto <= 0) {
      sinPrecio.push(concepto);
      continue;
    }
    items.push({ concepto, cantidad: texto(fila[2]), monto });
  }

  if (items.length === 0 && sinPrecio.length === 0) return null;
  return {
    hoja: nombre,
    titulo,
    anio: periodo ? Number(periodo[2]) : null,
    mes: indiceMes >= 0 ? indiceMes + 1 : null,
    filas: items,
    saldoAnterior: Math.max(0, saldoAnterior),
    total: Math.round(items.reduce((suma, f) => suma + f.monto, 0) * 100) / 100,
    sinPrecio
  };
}

// Lee todas las hojas del Excel que tengan la tabla de la solicitud
// (N° / CONCEPTO / CANTIDAD / PRECIO). Un archivo puede traer varias.
export async function leerSolicitudesDeExcel(archivo: File): Promise<SolicitudLeida[]> {
  const libro = XLSX.read(await archivo.arrayBuffer(), { type: "array" });
  return libro.SheetNames.map((nombre) => leerHoja(nombre, libro.Sheets[nombre]!)).filter(
    (hoja): hoja is SolicitudLeida => hoja !== null
  );
}
