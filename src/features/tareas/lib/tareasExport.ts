import * as XLSX from "xlsx-js-style";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { ParteDiario, ResumenTareas, Tarea } from "@/features/tareas/model/tareas.schema";
import { ESTADO_META, PRIORIDAD_META, fechaCorta } from "@/features/tareas/lib/tareasUi";

// Informes del parte diario: PDF / impresión y Excel con el formato del parte
// físico de la empresa, y un informe de avance (resumen) para el panel.

const AZUL: [number, number, number] = [68, 114, 196];
const AZUL_HEX = "4472C4";
const GRIS: [number, number, number] = [90, 90, 90];
const FILAS_MINIMAS = 13;

const AVISO =
  "Se recuerda a todo el personal que el parte diario es un documento OBLIGATORIO y debe ser llenado AL TERMINAR SU JORNADA LABORAL. Esto es crucial para garantizar la seguridad, seguimiento y registro de actividades.";

function nombreArchivo(base: string, extension: string) {
  const limpio = base
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `${limpio}.${extension}`;
}

// ── PDF del parte (mismo formato que la hoja física) ─────────────────────────
function construirPdfParte(p: ParteDiario) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const ml = 12;
  const ancho = 186;

  // Encabezado
  doc.setTextColor(0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Empresa Minera", ml + 2, 14);
  doc.setFontSize(22);
  doc.text("MARTE", ml + 2, 24);
  doc.setFontSize(11);
  doc.text("S.R.L.", ml + 2 + doc.getTextWidth("MARTE") * 1.0 + 2, 24);
  doc.setFontSize(10);
  doc.text(`FECHA: ${fechaCorta(p.fecha)}`, ml + ancho - 2, 17, { align: "right" });
  doc.setDrawColor(...AZUL);
  doc.setLineWidth(0.5);
  doc.line(ml, 30, ml + ancho, 30);

  // Título
  doc.setTextColor(...AZUL);
  doc.setFontSize(16);
  doc.text("PARTE DE ACTIVIDADES DIARIAS", 105, 41, { align: "center" });

  // Responsable / Área
  doc.setTextColor(0);
  doc.setFontSize(11);
  doc.text("Responsable:", ml, 51);
  doc.text("Area:", ml, 59);
  doc.setFont("helvetica", "normal");
  doc.setLineWidth(0.2);
  doc.setDrawColor(0);
  doc.text(p.usuario.nombre, ml + 31, 50.5);
  doc.line(ml + 30, 52, ml + 130, 52);
  doc.text(p.usuario.areaNombre ?? "", ml + 31, 58.5);
  doc.line(ml + 30, 60, ml + 130, 60);

  // Aviso
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...GRIS);
  doc.text(doc.splitTextToSize(AVISO, ancho), ml, 67);

  // Tareas
  const filas = p.tareas
    .filter((t) => t.estado !== "CANCELADA")
    .map((t) => [t.horaInicio ?? "", t.horaFin ?? "", t.titulo, `${t.avance}%`]);
  while (filas.length < FILAS_MINIMAS) filas.push(["", "", "", ""]);

  autoTable(doc, {
    startY: 77,
    margin: { left: ml, right: ml },
    head: [["INICIO", "FINAL", "TAREA", "%"]],
    body: filas,
    theme: "grid",
    styles: { font: "helvetica", fontSize: 9, cellPadding: 1.8, lineColor: [60, 60, 60], lineWidth: 0.2, minCellHeight: 8, valign: "middle", textColor: 0 },
    headStyles: { fillColor: [255, 255, 255], textColor: AZUL, fontStyle: "bold", fontSize: 11, halign: "center" },
    columnStyles: {
      0: { cellWidth: 18, halign: "center" },
      1: { cellWidth: 18, halign: "center" },
      2: { cellWidth: 132 },
      3: { cellWidth: 18, halign: "center" }
    }
  });

  let y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  if (y > 225) {
    doc.addPage();
    y = 14;
  }

  // Sugerencias / Observaciones
  autoTable(doc, {
    startY: y + 2,
    margin: { left: ml, right: ml },
    head: [["SUGERENCIAS", "OBSERVACIONES"]],
    body: [[p.parte.sugerencias, p.parte.observaciones]],
    theme: "grid",
    styles: { font: "helvetica", fontSize: 9, cellPadding: 2, lineColor: [60, 60, 60], lineWidth: 0.2, minCellHeight: 36, valign: "top", textColor: 0 },
    headStyles: { fillColor: [255, 255, 255], textColor: AZUL, fontStyle: "bold", fontSize: 11, halign: "center", minCellHeight: 9 },
    columnStyles: { 0: { cellWidth: 111 }, 1: { cellWidth: 75 } }
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

  // Nota
  if (y > 255) {
    doc.addPage();
    y = 14;
  }
  doc.setDrawColor(60, 60, 60);
  doc.setLineWidth(0.2);
  doc.rect(ml, y + 2, ancho, 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(0);
  const nota = `Nota: ${p.parte.nota ?? ""}`;
  doc.text(doc.splitTextToSize(nota, ancho - 4).slice(0, 3), ml + 2, y + 7);
  y += 22;

  // Estado y firmas
  if (y > 262) {
    doc.addPage();
    y = 16;
  }
  const entregado = p.parte.estado !== "BORRADOR";
  const revisado = p.parte.estado === "REVISADO";
  const casilla = (x: number, texto: string, marcada: boolean) => {
    doc.setDrawColor(60, 60, 60);
    doc.rect(x, y - 3.2, 4, 4);
    if (marcada) {
      doc.setFont("helvetica", "bold");
      doc.text("X", x + 0.9, y + 0.1);
    }
    doc.setFont("helvetica", "normal");
    doc.text(texto, x + 6, y);
  };
  casilla(ml + 4, "Entregado", entregado);
  casilla(ml + 60, "Por revisar", p.parte.estado === "ENTREGADO");
  casilla(ml + 120, "Revisado", revisado);

  y += 16;
  doc.setLineWidth(0.2);
  doc.line(ml + 10, y, ml + 75, y);
  doc.line(ml + 110, y, ml + 175, y);
  doc.setFontSize(8);
  doc.setTextColor(...GRIS);
  doc.text(`Responsable: ${p.usuario.nombre}`, ml + 42.5, y + 4, { align: "center" });
  doc.text(
    revisado && p.parte.revisadoPorNombre ? `Revisado por: ${p.parte.revisadoPorNombre}` : "Revisado por (jefe de area)",
    ml + 142.5,
    y + 4,
    { align: "center" }
  );
  return doc;
}

export function descargarPartePdf(p: ParteDiario) {
  construirPdfParte(p).save(nombreArchivo(`Parte_diario_${p.usuario.nombre}_${p.fecha}`, "pdf"));
}

// Abre el diálogo de impresión del navegador con el parte ya armado.
export function imprimirParte(p: ParteDiario) {
  const doc = construirPdfParte(p);
  const url = URL.createObjectURL(doc.output("blob"));
  const iframe = document.createElement("iframe");
  iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  iframe.src = url;
  iframe.onload = () => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    window.setTimeout(() => {
      iframe.remove();
      URL.revokeObjectURL(url);
    }, 60_000);
  };
  document.body.appendChild(iframe);
}

// ── Excel del parte (mismo orden de la hoja física) ──────────────────────────
const borde = { style: "thin", color: { rgb: "444444" } };
const todosBordes = { top: borde, bottom: borde, left: borde, right: borde };

export function descargarParteExcel(p: ParteDiario) {
  const celdas: Array<Array<XLSX.CellObject | string>> = [];
  const merges: XLSX.Range[] = [];
  const estiloCab = { font: { bold: true, sz: 11, color: { rgb: AZUL_HEX } }, alignment: { horizontal: "center", vertical: "center" }, border: todosBordes };
  const estiloCelda = { alignment: { vertical: "center", wrapText: true }, border: todosBordes };
  const centro = { alignment: { horizontal: "center", vertical: "center" }, border: todosBordes };
  const vacio = (s?: object): XLSX.CellObject => ({ t: "s", v: "", s: s ?? {} });

  celdas.push([{ t: "s", v: "Empresa Minera MARTE S.R.L.", s: { font: { bold: true, sz: 14 } } }, "", "", { t: "s", v: `FECHA: ${fechaCorta(p.fecha)}`, s: { font: { bold: true }, alignment: { horizontal: "right" } } }, ""]);
  merges.push({ s: { r: 0, c: 0 }, e: { r: 0, c: 2 } }, { s: { r: 0, c: 3 }, e: { r: 0, c: 4 } });
  celdas.push([""]);
  celdas.push([{ t: "s", v: "PARTE DE ACTIVIDADES DIARIAS", s: { font: { bold: true, sz: 16, color: { rgb: AZUL_HEX } }, alignment: { horizontal: "center" } } }]);
  merges.push({ s: { r: 2, c: 0 }, e: { r: 2, c: 4 } });
  celdas.push([{ t: "s", v: "Responsable:", s: { font: { bold: true } } }, "", { t: "s", v: p.usuario.nombre, s: { border: { bottom: borde } } }]);
  celdas.push([{ t: "s", v: "Area:", s: { font: { bold: true } } }, "", { t: "s", v: p.usuario.areaNombre ?? "", s: { border: { bottom: borde } } }]);
  celdas.push([{ t: "s", v: AVISO, s: { font: { bold: true, sz: 9, color: { rgb: "555555" } }, alignment: { wrapText: true, vertical: "top" } } }]);
  merges.push({ s: { r: 5, c: 0 }, e: { r: 5, c: 4 } });
  celdas.push([{ t: "s", v: "INICIO", s: estiloCab }, { t: "s", v: "FINAL", s: estiloCab }, { t: "s", v: "TAREA", s: estiloCab }, { t: "s", v: "%", s: estiloCab }, { t: "s", v: "ESTADO", s: estiloCab }]);

  const tareas = p.tareas.filter((t) => t.estado !== "CANCELADA");
  const n = Math.max(FILAS_MINIMAS, tareas.length);
  for (let i = 0; i < n; i++) {
    const t = tareas[i];
    celdas.push([
      { t: "s", v: t?.horaInicio ?? "", s: centro },
      { t: "s", v: t?.horaFin ?? "", s: centro },
      { t: "s", v: t?.titulo ?? "", s: estiloCelda },
      t ? { t: "n", v: t.avance / 100, z: "0%", s: centro } : vacio(centro),
      { t: "s", v: t ? ESTADO_META[t.estado].label : "", s: centro }
    ]);
  }

  const fSug = celdas.length;
  celdas.push([{ t: "s", v: "SUGERENCIAS", s: estiloCab }, vacio(estiloCab), vacio(estiloCab), { t: "s", v: "OBSERVACIONES", s: estiloCab }, vacio(estiloCab)]);
  merges.push({ s: { r: fSug, c: 0 }, e: { r: fSug, c: 2 } }, { s: { r: fSug, c: 3 }, e: { r: fSug, c: 4 } });
  const fTxt = celdas.length;
  const top = { alignment: { vertical: "top", wrapText: true }, border: todosBordes };
  celdas.push([{ t: "s", v: p.parte.sugerencias, s: top }, vacio(top), vacio(top), { t: "s", v: p.parte.observaciones, s: top }, vacio(top)]);
  merges.push({ s: { r: fTxt, c: 0 }, e: { r: fTxt, c: 2 } }, { s: { r: fTxt, c: 3 }, e: { r: fTxt, c: 4 } });

  const fNota = celdas.length;
  celdas.push([{ t: "s", v: `Nota: ${p.parte.nota}`, s: { alignment: { vertical: "top", wrapText: true }, border: todosBordes } }, vacio(todosBordes), vacio(todosBordes), vacio(todosBordes), vacio(todosBordes)]);
  merges.push({ s: { r: fNota, c: 0 }, e: { r: fNota, c: 4 } });
  celdas.push([""]);
  const marca = (on: boolean) => (on ? "[X]" : "[  ]");
  celdas.push([
    { t: "s", v: `${marca(p.parte.estado !== "BORRADOR")} Entregado` },
    "",
    { t: "s", v: `${marca(p.parte.estado === "ENTREGADO")} Por revisar` },
    { t: "s", v: `${marca(p.parte.estado === "REVISADO")} Revisado` },
    { t: "s", v: p.parte.revisadoPorNombre ? `Por: ${p.parte.revisadoPorNombre}` : "" }
  ]);

  const ws = XLSX.utils.aoa_to_sheet(celdas as never);
  ws["!cols"] = [{ wch: 10 }, { wch: 10 }, { wch: 52 }, { wch: 12 }, { wch: 16 }];
  ws["!merges"] = merges;
  ws["!rows"] = [];
  ws["!rows"][5] = { hpt: 38 };
  ws["!rows"][fTxt] = { hpt: 90 };
  ws["!rows"][fNota] = { hpt: 36 };
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Parte diario");
  XLSX.writeFile(wb, nombreArchivo(`Parte_diario_${p.usuario.nombre}_${p.fecha}`, "xlsx"));
}

// ── Informe de avance (panel) ────────────────────────────────────────────────
export interface FiltroInforme {
  etiqueta: string; // ej. "Área: Almacenes" / "Todas las áreas"
}

export function descargarResumenExcel(r: ResumenTareas, tareas: Tarea[], filtro: FiltroInforme) {
  const cab = { font: { bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: AZUL_HEX } }, alignment: { horizontal: "center" }, border: todosBordes };
  const fila = (vals: Array<string | number>, estilo?: object) =>
    vals.map((v) => ({ t: typeof v === "number" ? "n" : "s", v, s: estilo ?? { border: todosBordes } }) as XLSX.CellObject);
  const encabezado = (vals: string[]) => vals.map((v) => ({ t: "s", v, s: cab }) as XLSX.CellObject);
  const k = r.kpis;

  // Hoja 1: resumen
  const resumen: XLSX.CellObject[][] = [
    [{ t: "s", v: "INFORME DE AVANCE DE TAREAS", s: { font: { bold: true, sz: 14, color: { rgb: AZUL_HEX } } } }],
    [{ t: "s", v: `${filtro.etiqueta} · del ${fechaCorta(r.desde)} al ${fechaCorta(r.hasta)}` }],
    [],
    encabezado(["Indicador", "Valor"]),
    fila(["Tareas totales", k.total]),
    fila(["Completadas", k.completadas]),
    fila(["En proceso", k.enProceso]),
    fila(["Pendientes", k.pendientes]),
    fila(["Canceladas", k.canceladas]),
    fila(["Atrasadas (sin terminar de días anteriores)", k.atrasadas]),
    fila(["Avance promedio (%)", k.avancePromedio]),
    fila(["Cumplimiento (% completadas)", k.cumplimiento]),
    fila(["Partes entregados", k.partesEntregados]),
    fila(["Partes revisados", k.partesRevisados]),
    [],
    encabezado(["Área", "Tareas", "Completadas", "En proceso", "Pendientes", "Avance %", "Cumplimiento %"]),
    ...r.porArea.map((a) => fila([a.nombre, a.total, a.completadas, a.enProceso, a.pendientes, a.avance, a.cumplimiento]))
  ];
  const wsResumen = XLSX.utils.aoa_to_sheet(resumen as never);
  wsResumen["!cols"] = [{ wch: 42 }, { wch: 12 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 16 }];

  // Hoja 2: por persona
  const personas: XLSX.CellObject[][] = [
    encabezado(["Trabajador", "Área", "Tareas", "Completadas", "En proceso", "Pendientes", "Atrasadas", "Avance %", "Cumplimiento %", "Partes entregados", "Partes revisados"]),
    ...r.porPersona.map((p) =>
      fila([p.nombre, p.areaNombre ?? "", p.total, p.completadas, p.enProceso, p.pendientes, p.atrasadas, p.avance, p.cumplimiento, p.partesEntregados, p.partesRevisados])
    )
  ];
  const wsPersonas = XLSX.utils.aoa_to_sheet(personas as never);
  wsPersonas["!cols"] = [{ wch: 30 }, { wch: 16 }, ...Array.from({ length: 9 }, () => ({ wch: 14 }))];

  // Hoja 3: por día
  const dias: XLSX.CellObject[][] = [
    encabezado(["Fecha", "Tareas", "Completadas", "Avance %"]),
    ...r.porDia.map((d) => fila([fechaCorta(d.fecha), d.total, d.completadas, d.avance]))
  ];
  const wsDias = XLSX.utils.aoa_to_sheet(dias as never);
  wsDias["!cols"] = [{ wch: 14 }, { wch: 10 }, { wch: 14 }, { wch: 10 }];

  // Hoja 4: detalle de tareas
  const detalle: XLSX.CellObject[][] = [
    encabezado(["Empieza", "Límite", "Trabajador", "Área", "Tarea", "Prioridad", "Estado", "Avance %", "Asignada por", "Reportes por día (horas, avance, nota)"]),
    ...tareas.map((t) =>
      fila([fechaCorta(t.fecha), t.fechaLimite ? fechaCorta(t.fechaLimite) : "", t.asignadoANombre, t.areaNombre ?? "", t.titulo, PRIORIDAD_META[t.prioridad].label, ESTADO_META[t.estado].label + (t.atrasada ? " (atrasada)" : ""), t.avanceActual, t.creadoPorNombre, t.reportes.map((r) => `${fechaCorta(r.fecha)}${r.horaInicio || r.horaFin ? ` ${r.horaInicio ?? "--:--"}-${r.horaFin ?? "--:--"}` : ""} ${r.avance}%${r.nota ? ` ${r.nota}` : ""}`).join(" | ")])
    )
  ];
  const wsDetalle = XLSX.utils.aoa_to_sheet(detalle as never);
  wsDetalle["!cols"] = [{ wch: 12 }, { wch: 12 }, { wch: 28 }, { wch: 16 }, { wch: 50 }, { wch: 10 }, { wch: 18 }, { wch: 10 }, { wch: 26 }, { wch: 70 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsResumen, "Resumen");
  XLSX.utils.book_append_sheet(wb, wsPersonas, "Por trabajador");
  XLSX.utils.book_append_sheet(wb, wsDias, "Por día");
  XLSX.utils.book_append_sheet(wb, wsDetalle, "Detalle de tareas");
  XLSX.writeFile(wb, nombreArchivo(`Informe_tareas_${r.desde}_a_${r.hasta}`, "xlsx"));
}

export function descargarResumenPdf(r: ResumenTareas, filtro: FiltroInforme) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const k = r.kpis;
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0);
  doc.setFontSize(10);
  doc.text("Empresa Minera MARTE S.R.L.", 12, 14);
  doc.setTextColor(...AZUL);
  doc.setFontSize(16);
  doc.text("INFORME DE AVANCE DE TAREAS", 12, 24);
  doc.setTextColor(...GRIS);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`${filtro.etiqueta}  |  del ${fechaCorta(r.desde)} al ${fechaCorta(r.hasta)}`, 12, 31);

  // Tarjetas de indicadores
  const tarjetas: Array<[string, string]> = [
    ["Tareas", String(k.total)],
    ["Completadas", String(k.completadas)],
    ["En proceso", String(k.enProceso)],
    ["Pendientes", String(k.pendientes)],
    ["Atrasadas", String(k.atrasadas)],
    ["Avance promedio", `${k.avancePromedio}%`]
  ];
  const w = 186 / tarjetas.length;
  tarjetas.forEach(([titulo, valor], i) => {
    const x = 12 + i * w;
    doc.setDrawColor(200);
    doc.setFillColor(245, 248, 253);
    doc.roundedRect(x + 0.8, 36, w - 1.6, 18, 2, 2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.setTextColor(...AZUL);
    doc.text(valor, x + w / 2, 46, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...GRIS);
    doc.text(titulo, x + w / 2, 51.5, { align: "center" });
  });

  // Barras de avance por área
  let y = 64;
  if (r.porArea.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(0);
    doc.text("Avance por area", 12, y);
    y += 5;
    r.porArea.forEach((a) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(0);
      doc.text(`${a.nombre}  (${a.completadas}/${a.total})`, 12, y + 3);
      doc.setFillColor(225, 232, 244);
      doc.rect(70, y, 100, 4, "F");
      doc.setFillColor(...AZUL);
      doc.rect(70, y, Math.max(0, Math.min(100, a.avance)), 4, "F");
      doc.text(`${a.avance}%`, 174, y + 3);
      y += 7;
    });
    y += 3;
  }

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12 },
    head: [["Trabajador", "Area", "Tareas", "Compl.", "En proc.", "Pend.", "Atras.", "Avance", "Partes"]],
    body: r.porPersona.map((p) => [p.nombre, p.areaNombre ?? "", p.total, p.completadas, p.enProceso, p.pendientes, p.atrasadas, `${p.avance}%`, `${p.partesEntregados}`]),
    theme: "grid",
    styles: { font: "helvetica", fontSize: 8.5, cellPadding: 1.8, lineColor: [200, 200, 200], lineWidth: 0.2 },
    headStyles: { fillColor: AZUL, textColor: 255, halign: "center" },
    columnStyles: { 0: { cellWidth: 52 }, 1: { cellWidth: 30 }, 2: { halign: "center" }, 3: { halign: "center" }, 4: { halign: "center" }, 5: { halign: "center" }, 6: { halign: "center" }, 7: { halign: "center" }, 8: { halign: "center" } }
  });

  const hojas = doc.getNumberOfPages();
  for (let i = 1; i <= hojas; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(...GRIS);
    doc.text(`Pagina ${i} de ${hojas}`, 198, 290, { align: "right" });
  }
  doc.save(nombreArchivo(`Informe_tareas_${r.desde}_a_${r.hasta}`, "pdf"));
}
