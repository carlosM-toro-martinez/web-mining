// Pedido local en PDF, con la forma de la hoja de papel de siempre.
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { Pedido } from "@/features/pedidosLocales/api";
import { cantidadTexto, fechaHora, fechaLarga, numeroPedido } from "@/features/pedidosLocales/ui";

const ESTADO: Record<string, string> = {
  PENDIENTE: "Por aprobar",
  APROBADA: "Aprobado",
  RECHAZADA: "Rechazado",
  CERRADA: "No se comprará"
};

export function descargarPedidoPdf(p: Pedido) {
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  const ancho = doc.internal.pageSize.getWidth();
  const margen = 15;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("EMPRESA MINERA", margen, 18);
  doc.setFontSize(16);
  doc.text("MARTE S.R.L.", margen, 25);
  doc.setFontSize(20);
  doc.text("PEDIDO LOCAL", ancho / 2, 36, { align: "center" });
  doc.setFontSize(12);
  doc.text(numeroPedido(p.numero), ancho - margen, 22, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Lugar y fecha: Lipeña, ${fechaLarga(p.creadoEn)}`, margen, 46);
  doc.text(`Solicitado por el departamento de: ${p.area.nombre}`, margen, 52);
  doc.text(`Hecho por: ${p.solicitante.nombre} (${fechaHora(p.creadoEn)})`, margen, 58);
  if (p.estado === "CANCELADO") {
    doc.setTextColor(200, 0, 0);
    doc.setFont("helvetica", "bold");
    doc.text("CANCELADO", ancho - margen, 46, { align: "right" });
    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "normal");
  }

  autoTable(doc, {
    startY: 63,
    margin: { left: margen, right: margen },
    head: [["ITEM", "CANTIDAD", "UNIDAD", "DESCRIPCIÓN", "APROBADO", "ESTADO"]],
    body: p.lineas.map((l, i) => [
      String(i + 1),
      cantidadTexto(l.cantidad),
      l.unidad,
      l.descripcion + (l.producto ? `\n${l.producto.codigo}` : "") + (l.motivo ? `\nMotivo: ${l.motivo}` : ""),
      l.cantidadAprobada == null ? "" : cantidadTexto(l.cantidadAprobada),
      ESTADO[l.estado] ?? l.estado
    ]),
    styles: { fontSize: 9, cellPadding: 2, valign: "middle", lineColor: [60, 60, 120], lineWidth: 0.2 },
    headStyles: { fillColor: [225, 228, 245], textColor: [20, 30, 90], fontStyle: "bold", halign: "center" },
    columnStyles: {
      0: { halign: "center", cellWidth: 12 },
      1: { halign: "center", cellWidth: 20 },
      2: { halign: "center", cellWidth: 18 },
      4: { halign: "center", cellWidth: 22 },
      5: { halign: "center", cellWidth: 26 }
    }
  });

  let y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  if (p.nota) {
    const lineas = doc.splitTextToSize(`Nota: ${p.nota}`, ancho - margen * 2);
    doc.text(lineas, margen, y);
    y += lineas.length * 5 + 4;
  }

  // Firmas
  const revisor = p.lineas.find((l) => l.revisadoPor)?.revisadoPor?.nombre ?? "";
  y = Math.max(y + 25, 200);
  if (y > doc.internal.pageSize.getHeight() - 20) {
    doc.addPage();
    y = 60;
  }
  const columnas = [
    { titulo: "SOLICITADO POR", nombre: p.solicitante.nombre, x: margen + 35 },
    { titulo: "SUPERINTENDENTE GENERAL", nombre: revisor, x: ancho - margen - 35 }
  ];
  doc.setFontSize(9);
  for (const c of columnas) {
    doc.line(c.x - 32, y, c.x + 32, y);
    doc.setFont("helvetica", "bold");
    doc.text(c.titulo, c.x, y + 5, { align: "center" });
    doc.setFont("helvetica", "normal");
    if (c.nombre) doc.text(c.nombre, c.x, y + 10, { align: "center" });
  }

  doc.save(`pedido-local-${String(p.numero).padStart(4, "0")}.pdf`);
}
