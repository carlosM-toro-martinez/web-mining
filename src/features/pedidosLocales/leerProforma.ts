// Lee la proforma de un proveedor (foto o PDF) y propone el precio de cada línea de la cotización.
// Todo ocurre en el navegador y no cuesta nada: los PDF digitales se leen directo y las fotos
// con OCR (tesseract.js). Siempre se muestra para revisar antes de guardar.

export type LineaCotizada = { id: string; descripcion: string; unidad: string; cantidad: number };

export type Confianza = "alta" | "media" | "baja" | "ninguna";

export type PropuestaPrecio = {
  lineaId: string;
  precioUnit: number | null;
  confianza: Confianza;
  /** Renglón de la proforma del que salió, para que la persona lo compare */
  textoLeido: string | null;
};

type Progreso = (texto: string) => void;

// ── Leer el archivo ─────────────────────────────────────────────────────────
export async function leerTextoDeArchivo(archivo: File, avisar: Progreso): Promise<string[]> {
  if (archivo.type === "application/pdf" || archivo.name.toLowerCase().endsWith(".pdf")) return leerPdf(archivo, avisar);
  if (archivo.type.startsWith("image/")) return leerImagen(archivo, avisar);
  throw new Error("Sube una foto (JPG o PNG) o un PDF.");
}

async function leerPdf(archivo: File, avisar: Progreso): Promise<string[]> {
  avisar("Abriendo el PDF…");
  const pdfjs = await import("pdfjs-dist");
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  let pdf;
  try {
    // El worker sale empaquetado como .js (el servidor no entrega bien los .mjs)
    const Worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?worker")).default;
    if (!pdfjs.GlobalWorkerOptions.workerPort) pdfjs.GlobalWorkerOptions.workerPort = new Worker();
    pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  } catch (primero) {
    // Plan B: leer el PDF en la misma página, sin worker aparte (más lento, pero funciona en cualquier servidor)
    console.warn("PDF con worker falló, se reintenta sin él:", primero);
    pdfjs.GlobalWorkerOptions.workerPort = null;
    await import(/* @vite-ignore */ "pdfjs-dist/build/pdf.worker.min.mjs" as string);
    pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  }
  const lineas: string[] = [];
  let sinTexto = 0;
  for (let n = 1; n <= Math.min(pdf.numPages, 10); n += 1) {
    avisar(`Leyendo página ${n} de ${Math.min(pdf.numPages, 10)}…`);
    const pagina = await pdf.getPage(n);
    const contenido = await pagina.getTextContent();
    // Agrupa los pedazos de texto por su altura para rearmar cada renglón de la tabla
    const filas = new Map<number, { x: number; t: string }[]>();
    for (const it of contenido.items) {
      if (!("str" in it) || !it.str.trim()) continue;
      const y = Math.round(it.transform[5] / 3) * 3;
      const fila = filas.get(y) ?? [];
      fila.push({ x: it.transform[4], t: it.str });
      filas.set(y, fila);
    }
    const ordenadas = [...filas.entries()].sort((a, b) => b[0] - a[0]);
    if (ordenadas.length === 0) {
      sinTexto += 1;
      // PDF escaneado: es una imagen, se lee con OCR
      const viewport = pagina.getViewport({ scale: 2.2 });
      const lienzo = document.createElement("canvas");
      lienzo.width = viewport.width;
      lienzo.height = viewport.height;
      await pagina.render({ canvas: lienzo, viewport }).promise;
      lineas.push(...(await ocr(lienzo, avisar)));
      continue;
    }
    for (const [, fila] of ordenadas) lineas.push(fila.sort((a, b) => a.x - b.x).map((p) => p.t).join(" "));
  }
  void sinTexto;
  return lineas.map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
}

async function leerImagen(archivo: File, avisar: Progreso): Promise<string[]> {
  return ocr(archivo, avisar);
}

async function ocr(fuente: File | HTMLCanvasElement, avisar: Progreso): Promise<string[]> {
  avisar("Preparando el lector de fotos (la primera vez tarda un poco)…");
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("spa", 1, {
    logger: (m) => {
      if (m.status === "recognizing text") avisar(`Leyendo la foto… ${Math.round(m.progress * 100)}%`);
    }
  });
  try {
    // Modo «texto suelto»: lee bien las celdas de una tabla aunque tenga líneas; los renglones se rearman por posición
    await worker.setParameters({ tessedit_pageseg_mode: "11" as never, preserve_interword_spaces: "1" });
    const { data } = await worker.recognize(fuente, {}, { blocks: true });
    const palabras: { t: string; x: number; y: number; alto: number }[] = [];
    for (const b of data.blocks ?? [])
      for (const p of b.paragraphs)
        for (const l of p.lines)
          for (const w of l.words) {
            const t = w.text.trim();
            if (t) palabras.push({ t, x: w.bbox.x0, y: (w.bbox.y0 + w.bbox.y1) / 2, alto: w.bbox.y1 - w.bbox.y0 });
          }
    if (palabras.length === 0) return [];
    const altos = palabras.map((w) => w.alto).sort((a, b) => a - b);
    const tolerancia = Math.max(6, (altos[Math.floor(altos.length / 2)] ?? 12) * 0.6);
    const filas: { y: number; ps: typeof palabras }[] = [];
    for (const w of palabras.sort((a, b) => a.y - b.y)) {
      const fila = filas.find((f) => Math.abs(f.y - w.y) <= tolerancia);
      if (fila) {
        fila.ps.push(w);
        fila.y = fila.ps.reduce((a, x) => a + x.y, 0) / fila.ps.length;
      } else filas.push({ y: w.y, ps: [w] });
    }
    return filas.sort((a, b) => a.y - b.y).map((f) => f.ps.sort((a, b) => a.x - b.x).map((w) => w.t).join(" "));
  } finally {
    await worker.terminate();
  }
}

// ── Entender números y renglones ────────────────────────────────────────────
const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function palabras(s: string): string[] {
  return sinTildes(s)
    .replace(/[^a-z0-9ñ]+/g, " ")
    .split(" ")
    .filter((p) => p.length >= 3 || /\d/.test(p))
    .map((p) => (p.length > 4 && p.endsWith("s") ? p.slice(0, -1) : p));
}

/** Pasa «1.234,50», «1,234.50», «12.5» o «12,5» a número */
export function leerNumero(crudo: string): number | null {
  let s = crudo.replace(/[^\d.,]/g, "");
  if (!s || !/\d/.test(s)) return null;
  const punto = s.lastIndexOf(".");
  const coma = s.lastIndexOf(",");
  if (punto >= 0 && coma >= 0) {
    // El último separador es el decimal
    s = punto > coma ? s.replace(/,/g, "") : s.replace(/\./g, "").replace(",", ".");
  } else if (coma >= 0) {
    s = /,\d{1,2}$/.test(s) ? `${s.slice(0, coma).replace(/,/g, "")}.${s.slice(coma + 1)}` : s.replace(/,/g, "");
  } else if (punto >= 0 && ((s.match(/\./g)?.length ?? 0) > 1 || /\.\d{3}$/.test(s))) {
    s = s.replace(/\./g, "");
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function limpiar(texto: string, quitarItem = true): string {
  return (
    (quitarItem
      ? // Número de ítem al inicio del renglón («1 Guantes…», «2) Casco…», «3 24 Par…»)
        texto.replace(/^\s*\d{1,3}\s*[.)\-]?\s+(?=[A-Za-zÁ-ú])/, "").replace(/^\s*\d{1,3}\s+(?=\d+\s+[A-Za-zÁ-ú])/, "")
      : texto
    )
      // Medidas y calibres que son parte del nombre («2x12», «3/4"», «12 AWG», «500ml», «1.20 m», «1 TB»)
      .replace(/\b\d+(?:[.,]\d+)?\s*[x×]\s*\d+(?:[.,]\d+)?\b/gi, " ")
      .replace(/\b\d+(?:[.,]\d+)?\s*(?:awg|mm|cm|kg|gr|ml|lts?|pulg|kv|hp|amp|tb|gb|mts?|m|l|"|”)(?![a-z])/gi, " ")
      .replace(/\d+\/\d+/g, " ")
  );
}

function numerosDe(texto: string): number[] {
  const encontrados = limpiar(texto).match(/\d[\d.,]*\d|\d/g) ?? [];
  return encontrados.map(leerNumero).filter((n): n is number => n != null);
}

/** Solo los que se escriben como dinero: con dos decimales («38.00», «1,450.00») o junto a «Bs» / «$» («Bs 38», «38 Bs») */
function montosDe(texto: string): number[] {
  const limpio = limpiar(texto);
  const leer = (re: RegExp) =>
    [...limpio.matchAll(re)].map((m) => leerNumero(m[1] ?? m[2] ?? "")).filter((n): n is number => n != null);
  const montos = leer(/(?:bs\.?\s*)?(\d[\d.,]*[.,]\d{2}(?!\d))|(?:bs\.?|\$us?|usd|\$)\s*(\d[\d.,]*\d|\d)/gi);
  // «38 Bs» solo vale si no hay otros montos claros (en «x10 Bs 25» el 10 no es dinero)
  return montos.length > 0 ? montos : leer(/(\d[\d.,]*\d|\d)\s*bs\b/gi);
}

// ── Encabezados de la tabla («CANT. · DESCRIPCIÓN · P. UNIT. (Bs) · TOTAL») ─────
type Rol = "item" | "cant" | "unidad" | "desc" | "punit" | "total";
const NUMERICOS: Rol[] = ["item", "cant", "punit", "total"];

function leerEncabezado(texto: string): Rol[] | null {
  if (numerosDe(texto).length >= 3) return null; // es un renglón con datos, no un encabezado
  let s = sinTildes(texto);
  const definiciones: [Rol, RegExp][] = [
    ["total", /\b(?:precio\s+total|p\.?\s*total|sub\s*total|total|importe|monto|valor\s+total)\b/g],
    ["punit", /\b(?:p\.?\s*u\.?(?=\s|$)|p\.?\s*unit\w*\.?|precio(?:\s+unit\w*)?|unitario|costo(?:\s+unit\w*)?|c\/u)/g],
    ["cant", /\bcant(?:idad|\.)?/g],
    ["unidad", /\b(?:unid(?:ad)?\.?|und\.?|u\/m)(?=\s|$)/g],
    ["desc", /\b(?:descripcion|detalle|producto|articulo|concepto|material)\b/g],
    ["item", /(?:\bitem\b|\bnro\b|\bn[°º]|#|\bcod(?:igo)?\b)/g]
  ];
  const hallados: { i: number; rol: Rol }[] = [];
  for (const [rol, re] of definiciones) {
    for (const m of s.matchAll(re)) hallados.push({ i: m.index ?? 0, rol });
    // Lo ya reconocido se tapa para que «precio total» no cuente también como «precio»
    s = s.replace(re, (m) => " ".repeat(m.length));
  }
  hallados.sort((a, b) => a.i - b.i);
  const roles: Rol[] = [];
  for (const h of hallados) if (roles[roles.length - 1] !== h.rol) roles.push(h.rol);
  const tienePrecio = roles.includes("punit") || roles.includes("total");
  if (!tienePrecio || !(roles.includes("cant") || roles.includes("desc"))) return null;
  return roles;
}

/** Con el encabezado a la vista, saca del renglón la cantidad, el precio unitario y el total por su columna */
function precioPorColumnas(renglon: string, roles: Rol[], l: LineaCotizada): { precio: number; seguro: boolean } | null {
  const nums = (limpiar(renglon, false).match(/\d[\d.,]*\d|\d/g) ?? []).map(leerNumero).filter((n): n is number => n != null);
  const iDesc = roles.indexOf("desc");
  const antes = (iDesc >= 0 ? roles.slice(0, iDesc) : roles).filter((r) => NUMERICOS.includes(r));
  const despues = (iDesc >= 0 ? roles.slice(iDesc + 1) : []).filter((r) => NUMERICOS.includes(r));
  const hacen = antes.length + despues.length;
  // Si sobran números son del nombre del producto («cat 6», «24 puertos»): quedan en el medio
  if (nums.length < hacen || (iDesc < 0 && nums.length !== hacen)) return null;
  const valor: Partial<Record<Rol, number>> = {};
  antes.forEach((r, k) => (valor[r] = nums[k]));
  despues.forEach((r, k) => (valor[r] = nums[nums.length - despues.length + k]));
  // Si la columna de cantidad no coincide con lo pedido, el encabezado no era de este renglón
  if (valor.cant != null && !casi(valor.cant, l.cantidad)) return null;
  const cant = valor.cant ?? l.cantidad;
  if (valor.punit != null && valor.punit > 0) {
    const cuadra = valor.total != null && casi(valor.punit * cant, valor.total);
    if (valor.total != null && !cuadra) {
      // Las fotos a veces pierden la coma decimal («3175» por «31,75»): se devuelve si así sí cuadra la cuenta
      for (const u of [valor.punit / 100, valor.punit / 10]) {
        if (Number.isInteger(valor.punit) && casi(u * cant, valor.total)) return { precio: u, seguro: false };
      }
    }
    return { precio: valor.punit, seguro: cuadra || (valor.cant != null && valor.total == null) };
  }
  if (valor.total != null && valor.total > 0 && cant > 0) return { precio: Math.round((valor.total / cant) * 10000) / 10000, seguro: false };
  return null;
}

const casi = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.02, Math.abs(b) * 0.01);

// ── Proponer el precio de cada línea ────────────────────────────────────────
export function proponerPrecios(texto: string[], lineas: LineaCotizada[]): PropuestaPrecio[] {
  const renglones = texto.map((t) => ({ t, p: new Set(palabras(t)) }));
  const usados = new Set<number>();
  // Encabezado de tabla vigente para cada renglón (el último que apareció antes)
  const encabezados: (Rol[] | null)[] = [];
  let vigente: Rol[] | null = null;
  for (const r of renglones) {
    encabezados.push(vigente);
    vigente = leerEncabezado(r.t) ?? vigente;
  }

  return lineas.map((l) => {
    const buscadas = palabras(l.descripcion);
    if (buscadas.length === 0) return { lineaId: l.id, precioUnit: null, confianza: "ninguna" as Confianza, textoLeido: null };

    let mejor = -1;
    let puntaje = 0;
    renglones.forEach((r, i) => {
      if (usados.has(i)) return;
      const coinciden = buscadas.filter((b) => r.p.has(b)).length;
      // A igualdad de palabras gana el renglón que trae números (un título o encabezado no trae precios)
      const s = coinciden / buscadas.length + (coinciden > 0 && numerosDe(r.t).length >= 2 ? 0.05 : 0);
      if (s > puntaje) {
        puntaje = s;
        mejor = i;
      }
    });
    if (mejor < 0 || puntaje < 0.5) return { lineaId: l.id, precioUnit: null, confianza: "ninguna" as Confianza, textoLeido: null };
    usados.add(mejor);

    // La descripción a veces ocupa dos renglones y los números van en el segundo
    let leido = renglones[mejor]!.t;
    let nums = numerosDe(leido);
    const siguiente = renglones[mejor + 1];
    if (nums.length < 2 && montosDe(leido).length === 0 && siguiente) {
      const juntos = numerosDe(`${leido} ${siguiente.t}`);
      if (juntos.length > nums.length) {
        nums = juntos;
        leido = `${leido} ${siguiente.t}`;
      }
    }
    // Los números que ya forman parte de lo que se pidió (cantidad, medidas) no son el precio
    const posibles = nums.filter((n) => n > 0);
    let precio: number | null = null;
    let confianza: Confianza = "baja";

    // Primera opción: las columnas que dice el encabezado de la tabla (Cant., P. Unit., Total…)
    const roles = encabezados[mejor];
    const porColumna = roles ? precioPorColumnas(leido, roles, l) : null;
    if (porColumna) {
      precio = porColumna.precio;
      confianza = porColumna.seguro && puntaje >= 0.7 ? "alta" : "media";
    }

    // Mejor señal: un número × la cantidad = otro número del renglón (unitario × cantidad = total)
    for (let i = 0; i < posibles.length && precio == null; i += 1) {
      for (let j = 0; j < posibles.length; j += 1) {
        if (i !== j && posibles[i]! !== l.cantidad && posibles[j]! !== l.cantidad && casi(posibles[i]! * l.cantidad, posibles[j]!)) {
          precio = posibles[i]!;
          confianza = puntaje >= 0.8 ? "alta" : "media";
          break;
        }
      }
    }
    if (precio == null) {
      // Las fotos a veces pierden la coma decimal («3175» por «31,75»): se prueba devolverla si así sí cuadra la cuenta
      const variantes = (n: number) => (Number.isInteger(n) && n >= 100 ? [n / 100, n / 10] : []);
      for (let i = 0; i < posibles.length && precio == null; i += 1) {
        for (const u of variantes(posibles[i]!)) {
          const total = posibles.find((t, j) => j !== i && t !== l.cantidad && (casi(u * l.cantidad, t) || casi(u * l.cantidad, t / 100) || casi(u * l.cantidad, t / 10)));
          if (total != null) {
            precio = u;
            confianza = "media";
            break;
          }
        }
      }
    }
    if (precio == null) {
      // Sin comprobación matemática: si hay números escritos como dinero («38.00»), el precio es uno de ellos
      const dinero = montosDe(leido).filter((n) => n > 0);
      if (dinero.length >= 2) {
        precio = dinero[dinero.length - 2]!;
        confianza = "media";
      } else if (dinero.length === 1) {
        precio = dinero[0]!;
        confianza = "media";
      }
    }
    if (precio == null) {
      // Sin números de dinero: se descarta la cantidad y se toma el penúltimo número (… precio unitario, total)
      const sinCantidad = posibles.filter((n, k) => !(casi(n, l.cantidad) && posibles.indexOf(n) === k));
      if (sinCantidad.length >= 2) {
        precio = sinCantidad[sinCantidad.length - 2]!;
        confianza = "media";
      } else if (sinCantidad.length === 1) {
        precio = sinCantidad[0]!;
        confianza = "baja";
      }
    }
    if (precio == null) return { lineaId: l.id, precioUnit: null, confianza: "ninguna" as Confianza, textoLeido: leido };
    if (puntaje < 0.7 && confianza === "alta") confianza = "media";
    return { lineaId: l.id, precioUnit: Math.round(precio * 10000) / 10000, confianza, textoLeido: leido };
  });
}
