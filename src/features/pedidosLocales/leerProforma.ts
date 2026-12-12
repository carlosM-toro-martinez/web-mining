// Lee la proforma de un proveedor (foto o PDF) y propone el precio de cada línea de la cotización.
// Todo ocurre en el navegador y no cuesta nada: los PDF digitales se leen directo y las fotos
// con OCR (tesseract.js). Siempre se muestra para revisar antes de guardar.

export type LineaCotizada = { id: string; descripcion: string; unidad: string; cantidad: number };

import { coincidencia, ficha } from "@/features/pedidosLocales/coincidenciaNombres";

/** Desde qué parecido de nombre se propone un precio (0 a 1) */
const MINIMO_COINCIDENCIA = 0.6;

export type Confianza = "alta" | "media" | "baja" | "ninguna";

export type PropuestaPrecio = {
  lineaId: string;
  precioUnit: number | null;
  confianza: Confianza;
  /** Renglón de la proforma del que salió, para que la persona lo compare */
  textoLeido: string | null;
  /** Qué tanto se parece el nombre del producto al renglón leído (0 a 1) */
  coincidencia: number;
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
  avisar("Enderezando la foto…");
  let fuente: File | HTMLCanvasElement = archivo;
  try {
    fuente = await prepararFoto(archivo);
  } catch {
    // Si el navegador no puede preparar la imagen, se lee tal cual
  }
  return ocr(fuente, avisar);
}

/** Agranda la foto si es chica, la pasa a grises y la endereza si la hoja quedó torcida (hasta ±8°) */
async function prepararFoto(archivo: File): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(archivo);
  const escala = Math.min(3, Math.max(1, 2000 / bmp.width));
  const ancho = Math.round(bmp.width * escala);
  const alto = Math.round(bmp.height * escala);
  const base = document.createElement("canvas");
  base.width = ancho;
  base.height = alto;
  const ctx = base.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, ancho, alto);
  ctx.filter = "grayscale(1)";
  ctx.drawImage(bmp, 0, 0, ancho, alto);
  ctx.filter = "none";

  // El ángulo se mide en una copia en blanco y negro; la foto en grises es la que se gira (así no se pierden puntos ni comas)
  const copia = document.createElement("canvas");
  copia.width = ancho;
  copia.height = alto;
  const cctx = copia.getContext("2d", { willReadFrequently: true })!;
  cctx.drawImage(base, 0, 0);
  blancoYNegro(cctx, ancho, alto);
  const angulo = estimarInclinacion(copia);
  if (Math.abs(angulo) < 0.8) {
    blancoYNegro(ctx, ancho, alto);
    return quitarLineas(base);
  }
  const rad = (-angulo * Math.PI) / 180;
  const w = Math.abs(ancho * Math.cos(rad)) + Math.abs(alto * Math.sin(rad));
  const h = Math.abs(ancho * Math.sin(rad)) + Math.abs(alto * Math.cos(rad));
  const recto = document.createElement("canvas");
  recto.width = Math.round(w);
  recto.height = Math.round(h);
  const c2 = recto.getContext("2d")!;
  c2.fillStyle = "#fff";
  c2.fillRect(0, 0, recto.width, recto.height);
  c2.translate(recto.width / 2, recto.height / 2);
  c2.rotate(rad);
  c2.drawImage(base, -ancho / 2, -alto / 2);
  blancoYNegro(c2, recto.width, recto.height);
  return quitarLineas(recto);
}

/** Deja solo tinta negra sobre fondo blanco comparando cada punto con su vecindario: quita sombras y fondos oscuros */
function blancoYNegro(ctx: CanvasRenderingContext2D, ancho: number, alto: number) {
  const img = ctx.getImageData(0, 0, ancho, alto);
  const d = img.data;
  const w1 = ancho + 1;
  const integral = new Float64Array(w1 * (alto + 1));
  for (let y = 1; y <= alto; y += 1) {
    let fila = 0;
    for (let x = 1; x <= ancho; x += 1) {
      fila += d[((y - 1) * ancho + (x - 1)) * 4]!;
      integral[y * w1 + x] = integral[(y - 1) * w1 + x]! + fila;
    }
  }
  const r = Math.max(12, Math.round(ancho / 40));
  const oscuro = new Uint8Array(ancho * alto);
  for (let y = 0; y < alto; y += 1) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(alto, y + r + 1);
    for (let x = 0; x < ancho; x += 1) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(ancho, x + r + 1);
      const media = (integral[y1 * w1 + x1]! - integral[y0 * w1 + x1]! - integral[y1 * w1 + x0]! + integral[y0 * w1 + x0]!) / ((x1 - x0) * (y1 - y0));
      const i = (y * ancho + x) * 4;
      oscuro[y * ancho + x] = d[i]! < media * 0.93 ? 1 : 0;
      // Fondo parejo y claro; la tinta conserva sus grises (así no se pierden puntos ni comas diminutos)
      const v = Math.min(255, (d[i]! / Math.max(1, media)) * 240);
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
    }
  }
  const manchas = quitarManchas(oscuro, ancho, alto);
  if (manchas) for (let k = 0; k < manchas.length; k += 1) if (manchas[k]) { d[k * 4] = 255; d[k * 4 + 1] = 255; d[k * 4 + 2] = 255; }
  ctx.putImageData(img, 0, 0);
}

/** Borra las rayas largas de las tablas (rectas, horizontales y verticales) para que no se peguen a las letras */
function quitarLineas(lienzo: HTMLCanvasElement): HTMLCanvasElement {
  const ancho = lienzo.width;
  const alto = lienzo.height;
  const ctx = lienzo.getContext("2d", { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, ancho, alto);
  const d = img.data;
  const oscuro = (i: number) => d[i * 4]! < 170;
  const largo = Math.max(40, Math.round(ancho / 28));
  const marcar = new Uint8Array(ancho * alto);
  for (let y = 0; y < alto; y += 1) {
    let x = 0;
    while (x < ancho) {
      if (!oscuro(y * ancho + x)) { x += 1; continue; }
      let x2 = x;
      while (x2 < ancho && oscuro(y * ancho + x2)) x2 += 1;
      if (x2 - x >= largo) for (let k = x; k < x2; k += 1) marcar[y * ancho + k] = 1;
      x = x2;
    }
  }
  for (let x = 0; x < ancho; x += 1) {
    let y = 0;
    while (y < alto) {
      if (!oscuro(y * ancho + x)) { y += 1; continue; }
      let y2 = y;
      while (y2 < alto && oscuro(y2 * ancho + x)) y2 += 1;
      if (y2 - y >= largo) for (let k = y; k < y2; k += 1) marcar[k * ancho + x] = 1;
      y = y2;
    }
  }
  // Se borra la raya y un punto a cada lado (su borde difuminado); el resto de la imagen queda como estaba
  for (let y = 0; y < alto; y += 1) {
    for (let x = 0; x < ancho; x += 1) {
      const i = y * ancho + x;
      const raya = marcar[i] || (x > 0 && marcar[i - 1]) || (x < ancho - 1 && marcar[i + 1]) || (y > 0 && marcar[i - ancho]) || (y < alto - 1 && marcar[i + ancho]);
      if (raya && d[i * 4]! < 235) {
        d[i * 4] = 255;
        d[i * 4 + 1] = 255;
        d[i * 4 + 2] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return lienzo;
}

/** Borra lo negro muy grueso (bordes de la hoja, sombras que quedaron): el texto y las líneas de tabla son finos */
function quitarManchas(oscuro: Uint8Array, ancho: number, alto: number): Uint8Array | null {
  const w1 = ancho + 1;
  const suma = (a: Uint32Array, x0: number, y0: number, x1: number, y1: number) => a[y1 * w1 + x1]! - a[y0 * w1 + x1]! - a[y1 * w1 + x0]! + a[y0 * w1 + x0]!;
  const negro = new Uint32Array(w1 * (alto + 1));
  for (let y = 1; y <= alto; y += 1) {
    let fila = 0;
    for (let x = 1; x <= ancho; x += 1) {
      if (oscuro[(y - 1) * ancho + (x - 1)]) fila += 1;
      negro[y * w1 + x] = negro[(y - 1) * w1 + x]! + fila;
    }
  }
  const g = 7; // un punto es «grueso» si todo su alrededor de 15×15 es negro
  const grueso = new Uint32Array(w1 * (alto + 1));
  let hay = false;
  for (let y = 1; y <= alto; y += 1) {
    let fila = 0;
    for (let x = 1; x <= ancho; x += 1) {
      const px = x - 1;
      const py = y - 1;
      if (px >= g && py >= g && px + g < ancho && py + g < alto && suma(negro, px - g, py - g, px + g + 1, py + g + 1) === (2 * g + 1) ** 2) {
        fila += 1;
        hay = true;
      }
      grueso[y * w1 + x] = grueso[(y - 1) * w1 + x]! + fila;
    }
  }
  if (!hay) return null;
  const mancha = new Uint8Array(ancho * alto);
  const r = 2 * g;
  for (let y = 0; y < alto; y += 1) {
    for (let x = 0; x < ancho; x += 1) {
      if (!oscuro[y * ancho + x]) continue;
      if (suma(grueso, Math.max(0, x - r), Math.max(0, y - r), Math.min(ancho, x + r + 1), Math.min(alto, y + r + 1)) > 0) mancha[y * ancho + x] = 1;
    }
  }
  return mancha;
}

/** Ángulo (grados) en que el texto queda en renglones más definidos: el de mayor contraste entre filas */
function estimarInclinacion(lienzo: HTMLCanvasElement): number {
  const ancho = 500;
  const alto = Math.max(1, Math.round((lienzo.height * ancho) / lienzo.width));
  const chico = document.createElement("canvas");
  chico.width = ancho;
  chico.height = alto;
  const c = chico.getContext("2d", { willReadFrequently: true })!;
  c.drawImage(lienzo, 0, 0, ancho, alto);
  const px = c.getImageData(0, 0, ancho, alto).data;
  const umbral = 160;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let y = 0; y < alto; y += 1) for (let x = 0; x < ancho; x += 1) if (px[(y * ancho + x) * 4]! < umbral) { xs.push(x); ys.push(y); }
  if (xs.length < 200) return 0;
  const puntaje = (grados: number) => {
    const a = (grados * Math.PI) / 180;
    const seno = Math.sin(a);
    const coseno = Math.cos(a);
    const cubos = new Float64Array(alto + ancho + 2);
    for (let i = 0; i < xs.length; i += 1) cubos[Math.round(ys[i]! * coseno - xs[i]! * seno + ancho)] += 1;
    let s = 0;
    for (let i = 1; i < cubos.length; i += 1) s += (cubos[i]! - cubos[i - 1]!) ** 2;
    return s;
  };
  let mejor = 0;
  let mejorPuntaje = -1;
  for (let g = -8; g <= 8.001; g += 0.5) {
    const p = puntaje(g);
    if (p > mejorPuntaje) { mejorPuntaje = p; mejor = g; }
  }
  const centro = mejor;
  for (let g = centro - 0.5; g <= centro + 0.501; g += 0.1) {
    const p = puntaje(g);
    if (p > mejorPuntaje) { mejorPuntaje = p; mejor = g; }
  }
  return mejor;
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
            // Restos de rayas de la tabla («——», «|») no son texto
            if (t && /[A-Za-z0-9ÁÉÍÓÚáéíóúÑñ]/.test(t)) palabras.push({ t, x: w.bbox.x0, y: (w.bbox.y0 + w.bbox.y1) / 2, alto: w.bbox.y1 - w.bbox.y0 });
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
    const exacto = valor.total != null && Math.abs(valor.punit * cant - valor.total) <= 0.005;
    if (valor.total != null && !exacto) {
      // Las fotos a veces pierden la coma decimal («3175» por «31,75»): se devuelve si así sí cuadra la cuenta
      for (const u of [valor.punit / 100, valor.punit / 10]) {
        if (Number.isInteger(valor.punit) && casi(u * cant, valor.total)) return { precio: u, seguro: false };
      }
      // Si el unitario no cuadra pero el total dividido entre la cantidad da un precio limpio (centavos exactos), se prefiere ese:
      // en una foto es más fácil leer mal un unitario («46,00» → «100») que acertar un total limpio por casualidad
      if (cant > 0) {
        const u = valor.total / cant;
        if (u > 0 && Math.abs(u * 100 - Math.round(u * 100)) < 1e-6) return { precio: Math.round(u * 100) / 100, seguro: false };
      }
    }
    return { precio: valor.punit, seguro: cuadra || (valor.cant != null && valor.total == null) };
  }
  if (valor.total != null && valor.total > 0 && cant > 0) return { precio: Math.round((valor.total / cant) * 10000) / 10000, seguro: false };
  return null;
}

const casi = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.02, Math.abs(b) * 0.01);

// ── Renglones de precio: «ítem · cantidad · … · precio unitario · total» ─────────
// En una tabla, el renglón con los números no siempre trae el nombre completo: una descripción larga se parte en
// varios renglones (arriba y abajo). El renglón de precio se reconoce porque termina en «unitario total» y
// unitario × cantidad = total; las especificaciones del producto («1000 DPI», «104 teclas») nunca cumplen eso.
type FilaPrecio = { ri: number; cant: number; unitario: number; total: number };

function filaDePrecio(texto: string): Omit<FilaPrecio, "ri"> | null {
  const nums = (texto.match(/\d[\d.,]*\d|\d/g) ?? []).map(leerNumero).filter((n): n is number => n != null);
  if (nums.length < 3) return null;
  const total = nums[nums.length - 1]!;
  const unitario = nums[nums.length - 2]!;
  if (!(unitario > 0) || !(total > 0)) return null;
  // La cantidad es el primer número del renglón que cuadra (ignorando el número de ítem cuando hay otro que cuadra)
  const antes = nums.slice(0, -2);
  const cuadra = (q: number) => q > 0 && Math.abs(unitario * q - total) <= Math.max(0.02, total * 0.005);
  const cant = antes.length >= 2 && cuadra(antes[1]!) ? antes[1]! : antes.find(cuadra);
  return cant == null ? null : { cant, unitario, total };
}

/**
 * Qué renglones de texto completan la descripción de cada renglón de precio.
 * Cada renglón va con el de precio más cercano. Si queda justo en medio de dos, se mira cómo está acomodado
 * el texto: cuando la descripción se centra en la celda tiene tantos renglones arriba como abajo, y el que
 * todavía necesita renglones se queda con el del medio.
 */
function bloquesDePrecio(texto: string[], filas: FilaPrecio[], esCorte: (t: string) => boolean): Map<number, number[]> {
  const bloques = new Map<number, number[]>(filas.map((f) => [f.ri, []]));
  const esPrecio = new Set(filas.map((f) => f.ri));
  const arriba = new Map<number, number>(filas.map((f) => [f.ri, 0]));
  const abajo = new Map<number, number>(filas.map((f) => [f.ri, 0]));
  const dudosos: { i: number; a: FilaPrecio | null; b: FilaPrecio | null }[] = [];
  texto.forEach((t, i) => {
    if (esPrecio.has(i) || esCorte(t)) return;
    const previa = [...filas].reverse().find((f) => f.ri < i) ?? null;
    const siguiente = filas.find((f) => f.ri > i) ?? null;
    const da = previa ? i - previa.ri : Infinity;
    const db = siguiente ? siguiente.ri - i : Infinity;
    if (Math.min(da, db) > 3) return;
    if (da === db) dudosos.push({ i, a: previa, b: siguiente });
    else if (da < db) {
      bloques.get(previa!.ri)!.push(i);
      abajo.set(previa!.ri, abajo.get(previa!.ri)! + 1);
    } else {
      bloques.get(siguiente!.ri)!.push(i);
      arriba.set(siguiente!.ri, arriba.get(siguiente!.ri)! + 1);
    }
  });
  for (const d of dudosos) {
    const A = d.a!;
    const B = d.b!;
    // El de arriba la necesita abajo si tiene más renglones arriba que abajo; el de abajo la necesita arriba si
    // (contando los dudosos que le siguen) tendrá más abajo que arriba
    const dudososBajoB = dudosos.filter((x) => x.a?.ri === B.ri).length;
    if (arriba.get(A.ri)! > abajo.get(A.ri)!) {
      bloques.get(A.ri)!.push(d.i);
      abajo.set(A.ri, abajo.get(A.ri)! + 1);
    } else if (abajo.get(B.ri)! + dudososBajoB > arriba.get(B.ri)!) {
      bloques.get(B.ri)!.push(d.i);
      arriba.set(B.ri, arriba.get(B.ri)! + 1);
    } else {
      bloques.get(A.ri)!.push(d.i);
      abajo.set(A.ri, abajo.get(A.ri)! + 1);
    }
  }
  return bloques;
}

// ── Proponer el precio de cada línea ────────────────────────────────────────
export function proponerPrecios(texto: string[], lineas: LineaCotizada[]): PropuestaPrecio[] {
  // Un producto con descripción larga ocupa varios renglones del PDF y el precio queda en uno solo:
  // para reconocer el nombre, el renglón con dinero se junta con los de texto que lo rodean (arriba y abajo)
  const conDinero = texto.map((t) => montosDe(t).length > 0);
  const esCorte = (t: string) => /^\s*(?:sub\s*)?total\b|condiciones|validez|forma de pago/i.test(sinTildes(t)) || leerEncabezado(t) != null;
  const vecinos = (i: number) => {
    const extra: string[] = [];
    for (let k = i - 1; k >= 0 && i - k <= 4 && !conDinero[k] && !esCorte(texto[k]!); k -= 1) extra.push(texto[k]!);
    for (let k = i + 1; k < texto.length && k - i <= 4 && !conDinero[k] && !esCorte(texto[k]!); k += 1) extra.push(texto[k]!);
    return extra;
  };
  const filasPrecio: FilaPrecio[] = [];
  texto.forEach((t, ri) => {
    const f = filaDePrecio(t);
    if (f && !esCorte(t)) filasPrecio.push({ ri, ...f });
  });
  // Con al menos dos renglones de precio se lee la tabla por ítems; si no (fotos desordenadas), se usa el método general
  const porItems = filasPrecio.length >= 2;
  const bloques = porItems ? bloquesDePrecio(texto, filasPrecio, esCorte) : new Map<number, number[]>();
  const textoDeBloque = (ri: number) =>
    [...(bloques.get(ri) ?? []), ri].sort((a, b) => a - b).map((k) => texto[k]!).join(" ");
  const renglones = texto.map((t, i) => ({ t, f: ficha(porItems ? (bloques.has(i) ? textoDeBloque(i) : "") : conDinero[i] ? [t, ...vecinos(i)].join(" ") : t) }));
  // Encabezado de tabla vigente para cada renglón (el último que apareció antes)
  const encabezados: (Rol[] | null)[] = [];
  let vigente: Rol[] | null = null;
  for (const r of renglones) {
    encabezados.push(vigente);
    vigente = leerEncabezado(r.t) ?? vigente;
  }

  // Qué tanto se parece cada producto a cada renglón; se asignan de mayor a menor parecido,
  // para que dos productos parecidos (barreno de 0.80 m y de 1.60 m) no se queden con el mismo renglón
  const fichas = lineas.map((l) => ficha(l.descripcion));
  const candidatos: { li: number; ri: number; s: number }[] = [];
  lineas.forEach((_, li) => {
    renglones.forEach((r, ri) => {
      const base = coincidencia(fichas[li]!, r.f);
      if (base < MINIMO_COINCIDENCIA) return;
      // A igualdad de nombre gana el renglón que trae números (un título o encabezado no trae precios)
      // Si dos renglones se parecen igual, gana el que trae la cantidad pedida (1 Pza no es 2 Rollos)
      const cuenta = new RegExp(`(?:^|\\s)${String(lineas[li]!.cantidad).replace(".", "[.,]")}(?:\\s|$)`).test(r.t) ? 0.03 : 0;
      const s = base + (numerosDe(r.t).length >= 2 ? 0.02 : 0) + ((porItems ? bloques.has(ri) : conDinero[ri]) ? cuenta : 0);
      candidatos.push({ li, ri, s });
    });
  });
  // Si a un producto no le salió ningún renglón (su descripción quedó repartida entre dos ítems), se prueba con los
  // renglones de texto de alrededor de cada ítem; entre los que empaten gana el que trae la cantidad pedida
  if (porItems) {
    lineas.forEach((l, li) => {
      if (candidatos.some((c) => c.li === li)) return;
      for (const f of filasPrecio) {
        const vecinosTexto = texto.filter((t, k) => !esCorte(t) && !bloques.has(k) && Math.abs(k - f.ri) <= 3 && !filasPrecio.some((o) => o.ri === k));
        const extendida = ficha([...vecinosTexto, texto[f.ri]!, ...(bloques.get(f.ri) ?? []).map((k) => texto[k]!)].join(" "));
        const base = coincidencia(fichas[li]!, extendida);
        if (base < MINIMO_COINCIDENCIA) continue;
        const cuenta = Math.abs(f.cant - l.cantidad) < 0.0001 ? 0.03 : 0;
        candidatos.push({ li, ri: f.ri, s: base - 0.02 + cuenta });
      }
    });
  }
  candidatos.sort((a, b) => b.s - a.s);
  const asignado = new Map<number, { ri: number; s: number }>();
  const usados = new Set<number>();
  for (const c of candidatos) {
    if (asignado.has(c.li) || usados.has(c.ri)) continue;
    asignado.set(c.li, { ri: c.ri, s: c.s });
    usados.add(c.ri);
  }

  return lineas.map((l, li) => {
    const elegido = asignado.get(li);
    if (!elegido) return { lineaId: l.id, precioUnit: null, confianza: "ninguna" as Confianza, textoLeido: null, coincidencia: 0 };
    const mejor = elegido.ri;
    const puntaje = Math.min(1, elegido.s);

    const delItem = porItems ? filasPrecio.find((f) => f.ri === mejor) : undefined;
    if (delItem) {
      const mismaCantidad = Math.abs(delItem.cant - l.cantidad) < 0.0001;
      let confianza: Confianza = puntaje >= 0.85 && mismaCantidad ? "alta" : "media";
      if (puntaje < 0.72) confianza = "baja";
      return { lineaId: l.id, precioUnit: Math.round(delItem.unitario * 10000) / 10000, confianza, textoLeido: textoDeBloque(mejor), coincidencia: puntaje };
    }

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
          // «62» × 2 casi cuadra con «125» por el margen de 1 %: si el total dividido da un precio limpio («62,50»), ese es el bueno
          if (Math.abs(precio * l.cantidad - posibles[j]!) > 0.005) {
            const u = posibles[j]! / l.cantidad;
            if (Math.abs(u * 100 - Math.round(u * 100)) < 1e-6) precio = Math.round(u * 100) / 100;
            confianza = "media";
          }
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
    if (precio == null) return { lineaId: l.id, precioUnit: null, confianza: "ninguna" as Confianza, textoLeido: leido, coincidencia: puntaje };
    // Un nombre poco parecido nunca da confianza alta aunque el precio se vea claro
    if (puntaje < 0.85 && confianza === "alta") confianza = "media";
    if (puntaje < 0.72) confianza = "baja";
    return { lineaId: l.id, precioUnit: Math.round(precio * 10000) / 10000, confianza, textoLeido: leido, coincidencia: puntaje };
  });
}
