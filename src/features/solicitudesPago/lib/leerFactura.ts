// Lee una factura (PDF digital o foto) y arma los datos de una solicitud de pago:
// proveedor, NIT, número de factura y cada renglón con su cantidad y precio.
// Todo ocurre en el navegador y no cuesta nada. Siempre se muestra para revisar antes de guardar.
import { leerNumero, leerTextoDeArchivo } from "@/features/pedidosLocales/leerProforma";

export type RenglonFactura = {
  descripcion: string;
  cantidad: number;
  precioUnit: number;
  descuento: number;
  subtotal: number;
  /** La factura dice «(Servicios)» o «(Bienes)» junto al renglón; null si no lo dice */
  esServicio: boolean | null;
};

export type FacturaLeida = {
  proveedor: string | null;
  nit: string | null;
  numero: string | null;
  /** AAAA-MM-DD */
  fecha: string | null;
  total: number | null;
  renglones: RenglonFactura[];
  /** Cosas que la persona debe mirar antes de confiar en lo leído */
  avisos: string[];
};

const casi = (a: number, b: number) => Math.abs(a - b) <= 0.03;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Código del producto que la factura pone al inicio del renglón («MINMC001», «SER-004») */
const CODIGO = /^[A-ZÁÉÍÓÚÑ]{2,}[A-ZÁÉÍÓÚÑ0-9-]*\d[A-Z0-9-]*$/;
// Un renglón es parte del encabezado de columnas solo si TODAS sus palabras son nombres de columna
const PALABRAS_ENCABEZADO = new Set(["codigo", "unidad", "de", "medida", "producto", "/", "servicio", "cantidad", "cant", "cant.", "descripcion", "precio", "unitario", "p.", "unit.", "p.unit", "descuento", "subtotal", "total", "importe", "item", "nro", "n°"]);
const esEncabezado = (l: string) => {
  const palabras = l.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().split(/\s+/).filter(Boolean);
  return palabras.length > 0 && palabras.every((p) => PALABRAS_ENCABEZADO.has(p));
};
const FIN_TABLA = /^(?:sub\s*total|total|descuento|son:|monto|importe)\b/i;

function numerosDeRenglon(texto: string): number[] {
  // El código del producto («MINMC001») no es un número del renglón
  const sinCodigo = texto
    .split(/\s+/)
    .filter((p, i) => !(i === 0 && CODIGO.test(p)))
    .join(" ");
  return (sinCodigo.match(/\d[\d.,]*\d|\d/g) ?? []).map(leerNumero).filter((n): n is number => n != null);
}

/** ¿El renglón trae cantidad, precio y subtotal que cuadran? Devuelve esos valores */
function cuenta(texto: string): { cantidad: number; precioUnit: number; descuento: number; subtotal: number } | null {
  const n = numerosDeRenglon(texto);
  const ultimos4 = n.slice(-4);
  if (ultimos4.length === 4) {
    const [q, p, d, s] = ultimos4 as [number, number, number, number];
    if (q > 0 && p >= 0 && s > 0 && casi(q * p - d, s)) return { cantidad: q, precioUnit: p, descuento: d, subtotal: s };
  }
  const ultimos3 = n.slice(-3);
  if (ultimos3.length === 3) {
    const [q, p, s] = ultimos3 as [number, number, number];
    if (q > 0 && p >= 0 && s > 0 && casi(q * p, s)) return { cantidad: q, precioUnit: p, descuento: 0, subtotal: s };
  }
  return null;
}

/** Lo que queda de un renglón al quitarle códigos, números y las etiquetas de la factura */
function textoDe(renglon: string): { texto: string; servicio: boolean | null } {
  let servicio: boolean | null = null;
  const texto = renglon
    .replace(/\((servicios?|bienes?)\)/gi, (_, tipo: string) => {
      servicio = /^servicio/i.test(tipo);
      return " ";
    })
    .split(/\s+/)
    .filter((p, i) => !(i === 0 && CODIGO.test(p)))
    // Los números sueltos son cantidades y precios, no parte del nombre
    .filter((p) => !/^[\d.,]+$/.test(p))
    // «Unidad» solo es la columna de medida cuando está pegada al principio
    .join(" ")
    .replace(/^unidad\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return { texto, servicio };
}

export function interpretarFactura(lineas: string[]): FacturaLeida {
  const avisos: string[] = [];
  const todo = lineas.join("\n");

  // Quién emite: el primer renglón dice «NOMBRE   NIT 1010383020»
  let proveedor: string | null = null;
  let nit: string | null = null;
  for (const l of lineas.slice(0, 6)) {
    const m = l.match(/^(.*?)\s*\bNIT\b\s*[:.]?\s*(\d{5,})/i);
    if (m) {
      proveedor = m[1]!.trim() || null;
      nit = m[2]!;
      break;
    }
  }
  if (!nit) {
    const m = todo.match(/\bNIT\b\s*[:.]?\s*(\d{5,})/i);
    nit = m?.[1] ?? null;
  }
  if (!proveedor) proveedor = lineas.find((l) => /[A-Za-zÁ-ú]{3}/.test(l) && !/^factura|^nit/i.test(l))?.replace(/\bNIT\b.*$/i, "").trim() || null;

  const numero = todo.match(/FACTURA\s*N[°º.]?\s*[:#]?\s*(\d+)/i)?.[1] ?? null;
  const f = todo.match(/Fecha:?\s*(\d{1,2})[/-](\d{1,2})[/-](\d{4})/i);
  const fecha = f ? `${f[3]}-${f[2]!.padStart(2, "0")}-${f[1]!.padStart(2, "0")}` : null;
  const totalTexto = todo.match(/MONTO A PAGAR\s*(?:Bs\.?)?\s*([\d.,]+)/i)?.[1] ?? todo.match(/\bTOTAL\s*(?:Bs\.?)\s*([\d.,]+)/i)?.[1];
  const total = totalTexto ? leerNumero(totalTexto) : null;

  // La tabla va entre el encabezado de columnas y la fila «SUBTOTAL Bs»
  const iFin = lineas.findIndex((l) => /^sub\s*total\s*bs/i.test(l));
  const hasta = iFin >= 0 ? iFin : lineas.length;
  const primeraAncla = lineas.findIndex((l, i) => i < hasta && cuenta(l) != null);
  let desde = 0;
  lineas.forEach((l, i) => {
    if (i < (primeraAncla >= 0 ? primeraAncla : hasta) && esEncabezado(l)) desde = i + 1;
  });
  const region = lineas.slice(desde, hasta).filter((l) => !FIN_TABLA.test(l));

  // Renglones ancla: los que traen cantidad × precio = subtotal
  const anclas: { i: number; datos: NonNullable<ReturnType<typeof cuenta>> }[] = [];
  region.forEach((l, i) => {
    const datos = cuenta(l);
    if (datos) anclas.push({ i, datos });
  });

  // El nombre puede ir arriba, en el mismo renglón o abajo de los números: cada renglón suelto es del ancla más cercana
  const piezas = anclas.map(() => ({ antes: [] as string[], propio: "", despues: [] as string[], servicio: null as boolean | null }));
  region.forEach((l, i) => {
    const ancla = anclas.findIndex((a) => a.i === i);
    if (ancla >= 0) {
      const t = textoDe(l);
      piezas[ancla]!.propio = t.texto;
      if (t.servicio != null) piezas[ancla]!.servicio = t.servicio;
      return;
    }
    if (anclas.length === 0) return;
    let mejor = 0;
    for (let k = 1; k < anclas.length; k += 1) {
      const dk = Math.abs(anclas[k]!.i - i);
      const dm = Math.abs(anclas[mejor]!.i - i);
      // Con la misma distancia, el renglón de arriba es el nombre del siguiente producto
      if (dk < dm || (dk === dm && anclas[k]!.i > i)) mejor = k;
    }
    const t = textoDe(l);
    if (t.servicio != null && piezas[mejor]!.servicio == null) piezas[mejor]!.servicio = t.servicio;
    if (t.texto) (i < anclas[mejor]!.i ? piezas[mejor]!.antes : piezas[mejor]!.despues).push(t.texto);
  });

  const renglones: RenglonFactura[] = anclas.map((a, k) => {
    const p = piezas[k]!;
    const descripcion = [...p.antes, p.propio, ...p.despues].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
    return {
      descripcion: descripcion || "Sin descripción",
      cantidad: a.datos.cantidad,
      precioUnit: a.datos.precioUnit,
      descuento: a.datos.descuento,
      subtotal: a.datos.subtotal,
      esServicio: p.servicio
    };
  });

  if (renglones.length === 0) avisos.push("No pude leer los renglones de la factura. Agrégalos a mano en el paso siguiente.");
  else if (total != null) {
    const suma = r2(renglones.reduce((a, r) => a + r.subtotal, 0));
    if (!casi(suma, total)) avisos.push(`Los renglones suman Bs ${suma.toFixed(2)} pero la factura dice Bs ${total.toFixed(2)}: revisa si falta alguno.`);
  }
  if (!nit) avisos.push("No encontré el NIT del proveedor.");
  if (!numero) avisos.push("No encontré el número de factura.");
  return { proveedor, nit, numero, fecha, total, renglones, avisos };
}

export async function leerFactura(archivo: File, avisar: (texto: string) => void): Promise<FacturaLeida> {
  const lineas = await leerTextoDeArchivo(archivo, avisar);
  if (lineas.length === 0) throw new Error("No pude leer texto en el archivo. Prueba con el PDF original o una foto más nítida.");
  return interpretarFactura(lineas);
}
