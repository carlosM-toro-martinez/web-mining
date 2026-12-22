// Solicitud de cotización para un proveedor, en formato formal con el logo de la empresa.
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import logoMarte from "@/features/solicitudesPago/assets/logo-marte.png?inline";
import firmaSuperintendente from "@/features/pedidosLocales/assets/firma-superintendente.png?inline";
import type { Cotizacion } from "@/features/pedidosLocales/api";
import { cantidadTexto, fechaLarga } from "@/features/pedidosLocales/ui";

export const codigoCotizacion = (c: Pick<Cotizacion, "numero" | "anio">) => `COT-${String(c.numero).padStart(4, "0")}/${c.anio}`;

const AZUL: [number, number, number] = [20, 40, 75];
const GRIS: [number, number, number] = [95, 105, 120];

// La solicitud de cotización sale firmada por el superintendente, lista para enviar sin imprimirla.
const SUPERINTENDENTE = { nombre: "Zenón Canaviri A.", cargo: "Superintendente · Mina Lipeña" };

export function descargarCotizacionPdf(c: Cotizacion) {
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const margen = 18;

  // Encabezado: logo a la izquierda, título y número a la derecha
  const props = doc.getImageProperties(logoMarte);
  const anchoLogo = 58;
  doc.addImage(logoMarte, "PNG", margen, 14, anchoLogo, (anchoLogo * props.height) / props.width);
  doc.setTextColor(...AZUL);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text("SOLICITUD DE COTIZACIÓN", ancho - margen, 21, { align: "right" });
  doc.setFontSize(11);
  doc.text(`N° ${codigoCotizacion(c)}`, ancho - margen, 28, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...GRIS);
  doc.text("NIT 151558022 · Lipeña", ancho - margen, 33, { align: "right" });
  doc.setDrawColor(...AZUL);
  doc.setLineWidth(0.8);
  doc.line(margen, 39, ancho - margen, 39);

  // Destinatario
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(10);
  doc.text(`Lipeña, ${fechaLarga(c.creadoEn)}`, ancho - margen, 47, { align: "right" });
  doc.setFont("helvetica", "bold");
  doc.text("Señores:", margen, 47);
  doc.setFontSize(12);
  doc.text(c.proveedor.nombre.toUpperCase(), margen, 54);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  let y = 54;
  if (c.proveedor.nit) doc.text(`NIT: ${c.proveedor.nit}`, margen, (y += 5.5));
  if (c.proveedor.lugar) doc.text(c.proveedor.lugar, margen, (y += 5.5));
  if (c.proveedor.contacto) doc.text(`Atención: ${c.proveedor.contacto}`, margen, (y += 5.5));
  doc.setFont("helvetica", "bold");
  doc.text("Presente.-", margen, (y += 8));

  doc.setFont("helvetica", "normal");
  const intro = doc.splitTextToSize(
    "De nuestra consideración: agradeceremos cotizarnos los siguientes ítems, indicando el precio unitario, el total, la disponibilidad y el tiempo de entrega. " +
      "Si no puede proveer toda la cantidad, le pedimos señalar cuánta tiene disponible.",
    ancho - margen * 2
  );
  doc.text(intro, margen, (y += 7));
  y += intro.length * 4.6 + 2;

  autoTable(doc, {
    startY: y,
    margin: { left: margen, right: margen, bottom: 60 },
    head: [["ÍTEM", "CANT.", "UNIDAD", "DESCRIPCIÓN", "DISPONIBLE", "P. UNIT. (Bs)", "TOTAL (Bs)"]],
    body: c.lineas.map((l, i) => [String(i + 1), cantidadTexto(l.cantidad), l.unidad, l.descripcion, "", "", ""]),
    foot: [["", "", "", "", "", "TOTAL Bs.", ""]],
    styles: { fontSize: 9, cellPadding: 2.4, valign: "middle", lineColor: [150, 160, 175], lineWidth: 0.2, minCellHeight: 9 },
    headStyles: { fillColor: AZUL, textColor: 255, fontStyle: "bold", halign: "center", lineColor: AZUL, fontSize: 8 },
    footStyles: { fillColor: [235, 239, 246], textColor: AZUL, fontStyle: "bold", halign: "right" },
    columnStyles: {
      0: { halign: "center", cellWidth: 14 },
      1: { halign: "center", cellWidth: 16 },
      2: { halign: "center", cellWidth: 18 },
      4: { cellWidth: 27 },
      5: { cellWidth: 25 },
      6: { cellWidth: 25 }
    },
    showFoot: "lastPage"
  });

  const tabla = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
  let fy = (tabla?.finalY ?? y) + 8;
  if (fy > alto - 62) {
    doc.addPage();
    fy = 24;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...AZUL);
  doc.text("CONDICIONES DE LA OFERTA (a llenar por el proveedor)", margen, fy);
  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "normal");
  doc.setDrawColor(150, 160, 175);
  doc.setLineWidth(0.2);
  const condiciones = ["Validez de la oferta:", "Tiempo de entrega:", "Forma de pago:", "Lugar de entrega:"];
  condiciones.forEach((t, i) => {
    const yy = fy + 8 + i * 8;
    doc.text(t, margen, yy);
    doc.line(margen + 38, yy + 0.8, ancho - margen, yy + 0.8);
  });
  fy += 8 + condiciones.length * 8 + 2;
  if (c.nota) {
    doc.setFontSize(9);
    doc.setTextColor(...GRIS);
    doc.text(doc.splitTextToSize(`Nota: ${c.nota}`, ancho - margen * 2), margen, fy);
    doc.setTextColor(0, 0, 0);
    fy += 8;
  }

  // Firma del superintendente, centrada, con su firma sobre la línea
  const altoFirma = 19;
  const anchoFirma = (altoFirma * 530) / 335;
  if (fy + altoFirma + 22 > alto - 20) {
    doc.addPage();
    fy = 24;
  }
  const yf = Math.min(Math.max(fy + altoFirma + 6, alto - 42), alto - 34);
  const centro = ancho / 2;
  doc.addImage(firmaSuperintendente, "PNG", centro - anchoFirma / 2, yf - altoFirma + 1.5, anchoFirma, altoFirma);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.3);
  doc.line(centro - 31, yf, centro + 31, yf);
  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(SUPERINTENDENTE.nombre, centro, yf + 5, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(SUPERINTENDENTE.cargo, centro, yf + 9.5, { align: "center" });
  doc.text("Empresa Minera MARTE S.R.L.", centro, yf + 14, { align: "center" });

  // Pie con el número de página
  const paginas = doc.getNumberOfPages();
  for (let p = 1; p <= paginas; p += 1) {
    doc.setPage(p);
    doc.setFontSize(8);
    doc.setTextColor(...GRIS);
    doc.text(`Empresa Minera MARTE S.R.L. · ${codigoCotizacion(c)}`, margen, alto - 10);
    doc.text(`Página ${p} de ${paginas}`, ancho - margen, alto - 10, { align: "right" });
  }

  doc.save(`Cotizacion_${codigoCotizacion(c).replace("/", "-")}_${c.proveedor.nombre.replace(/[^\w]+/g, "_").slice(0, 30)}.pdf`);
}
