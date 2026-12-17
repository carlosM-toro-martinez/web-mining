// Nota de remisión de un envío: lo que viaja al campamento, con firmas. Sin precios.
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { Envio } from "@/features/envios/api";
import logoMarte from "@/features/solicitudesPago/assets/logo-marte.png?inline";

const fecha = (f: string) => f.slice(0, 10).split("-").reverse().join("/");

export const codigoNota = (e: Envio) => `NR-${String(e.numero).padStart(4, "0")}/${e.fecha.slice(0, 4)}`;

export function descargarNotaRemision(e: Envio) {
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  const ancho = doc.internal.pageSize.getWidth();
  const margen = 15;

  const logo = doc.getImageProperties(logoMarte);
  const altoLogo = 18;
  doc.addImage(logoMarte, "PNG", margen, 10, (logo.width * altoLogo) / logo.height, altoLogo);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("NOTA DE REMISIÓN", ancho / 2, 38, { align: "center" });
  doc.setFontSize(12);
  doc.text(codigoNota(e), ancho - margen, 20, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  const datos = [
    `Fecha de salida: ${fecha(e.fecha)}`,
    "Destino: Campamento Lipeña",
    `Transportado por: ${e.chofer}${e.placa ? `   Placa: ${e.placa}` : ""}`,
    `Preparado por: ${e.enviadoPor}`
  ];
  datos.forEach((t, i) => doc.text(t, margen, 48 + i * 6));

  const conLlegada = !!e.llegada;
  autoTable(doc, {
    startY: 74,
    margin: { left: margen, right: margen },
    head: [["ITEM", "CANTIDAD", "UNIDAD", "DESCRIPCIÓN", "PEDIDO / ÁREA", conLlegada ? "LLEGÓ" : "RECIBIDO"]],
    body: e.lineas.map((l, i) => [
      String(i + 1),
      String(l.cantidad),
      l.unidad,
      l.descripcion,
      l.pedido ? `${l.pedido}\n${l.area ?? ""}` : "Sin pedido",
      l.recibida == null ? "" : String(l.recibida)
    ]),
    styles: { fontSize: 9, cellPadding: 2, valign: "middle", lineColor: [60, 60, 120], lineWidth: 0.2 },
    headStyles: { fillColor: [225, 228, 245], textColor: [20, 30, 90], fontStyle: "bold", halign: "center" },
    columnStyles: {
      0: { halign: "center", cellWidth: 12 },
      1: { halign: "center", cellWidth: 23 },
      2: { halign: "center", cellWidth: 18 },
      4: { cellWidth: 40 },
      5: { halign: "center", cellWidth: 22 }
    }
  });

  let y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  const notas = [e.nota ? `Nota: ${e.nota}` : "", e.llegada?.nota ? `Nota de almacén: ${e.llegada.nota}` : ""].filter(Boolean);
  for (const n of notas) {
    const lineas = doc.splitTextToSize(n, ancho - margen * 2);
    doc.text(lineas, margen, y);
    y += lineas.length * 5 + 2;
  }

  // Firmas
  y += 28;
  if (y > doc.internal.pageSize.getHeight() - 20) {
    doc.addPage();
    y = 50;
  }
  const firmas = [
    { titulo: "ENTREGUÉ CONFORME", nombre: e.enviadoPor },
    { titulo: "TRANSPORTISTA", nombre: e.chofer },
    { titulo: "RECIBÍ CONFORME", nombre: e.llegada?.por ?? "" }
  ];
  const paso = (ancho - margen * 2) / firmas.length;
  doc.setFontSize(9);
  firmas.forEach((f, i) => {
    const x = margen + paso * i + paso / 2;
    doc.line(x - 27, y, x + 27, y);
    doc.setFont("helvetica", "bold");
    doc.text(f.titulo, x, y + 5, { align: "center" });
    doc.setFont("helvetica", "normal");
    if (f.nombre) doc.text(f.nombre, x, y + 10, { align: "center", maxWidth: 56 });
  });

  doc.save(`nota-remision-${String(e.numero).padStart(4, "0")}.pdf`);
}
