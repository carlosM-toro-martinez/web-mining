// Qué tanto se parece el nombre de un producto pedido al renglón de una proforma.
// No exige que sea igual: ignora tildes, mayúsculas, plurales, abreviaturas comunes, faltas de ortografía
// y el orden de las palabras. Las medidas (0.80 m, 1.20 m, 5x10) SÍ tienen que coincidir.

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Palabras que no ayudan a reconocer un producto
const RELLENO = new Set([
  "de", "del", "la", "el", "los", "las", "con", "para", "por", "y", "e", "en", "un", "una", "al", "a", "o", "x",
  "pza", "pzas", "pz", "pieza", "piezas", "unid", "und", "unidad", "unidades", "c", "u", "cu", "bs", "m"
]);

export type Ficha = { palabras: string[]; numeros: string[]; todos: string[] };

export function ficha(texto: string): Ficha {
  const t = sinTildes(texto)
    .replace(/\bp\s*\/\s*/g, "para ")
    .replace(/(\d)\s*[,.]\s*(?=\d)/g, "$1.") // 1,20 → 1.20
    .replace(/\b(mtrs?|mts?|metros?|mtr)\b/g, " m ")
    .replace(/(\d)\s*(x|×)\s*(\d)/g, "$1 x $3") // 5x10 → 5 x 10
    .replace(/(\d)([a-z])/g, "$1 $2") // 85a → 85 a ; 1tb → 1 tb
    .replace(/([a-z])(\d)/g, "$1 $2") // cat6 → cat 6 ; g3110 → g 3110 ; hp85 → hp 85
    .replace(/\.(?!\d)|(?<!\d)\./g, " ")
    .replace(/[^a-z0-9.ñ]+/g, " ");
  const piezas = t.split(" ").filter(Boolean);
  const palabras: string[] = [];
  const numeros: string[] = [];
  for (const p of piezas) {
    if (/^\d+(\.\d+)?$/.test(p)) numeros.push(String(Number(p)));
    else if (p.length >= 2 && !RELLENO.has(p)) palabras.push(p);
  }
  return { palabras, numeros, todos: piezas };
}

function distancia(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let previa2: number[] = [];
  let previa = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i += 1) {
    const actual = [i];
    for (let j = 1; j <= n; j += 1) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      actual[j] = Math.min(actual[j - 1]! + 1, previa[j]! + 1, previa[j - 1]! + costo);
      // Letras cambiadas de lugar («telcado» por «teclado»)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) actual[j] = Math.min(actual[j]!, previa2[j - 2]! + 1);
    }
    previa2 = previa;
    previa = actual;
  }
  return previa[n]!;
}

/** Solo los dígitos, sin ceros de los extremos: «1.20» y «120» dan 12; «0.80» y «080» dan 8 */
const digitos = (n: string) => n.replace(".", "").replace(/^0+/, "").replace(/0+$/, "");

const raiz = (p: string) => (p.length > 4 && p.endsWith("es") ? p.slice(0, -2) : p.length > 3 && p.endsWith("s") ? p.slice(0, -1) : p);

/** 0 a 1: qué tanto se parecen dos palabras */
export function similitudPalabra(a: string, b: string): number {
  if (a === b) return 1;
  const ra = raiz(a);
  const rb = raiz(b);
  if (ra === rb) return 0.96;
  const corta = Math.min(ra.length, rb.length);
  // Abreviaturas: «hidraul» / «hidraulico»
  if (corta >= 4 && (ra.startsWith(rb) || rb.startsWith(ra))) return 0.88;
  const d = distancia(ra, rb);
  const largo = Math.max(ra.length, rb.length);
  if (largo <= 3) return 0;
  const r = 1 - d / largo;
  if (largo <= 5) return d <= 1 ? 0.78 : 0;
  return r >= 0.72 ? Math.min(0.94, r) : 0;
}

/**
 * Qué tanto el renglón (texto de la proforma) corresponde al producto buscado: 0 a 1.
 * Cuenta qué parte de las palabras del producto aparece en el renglón (aunque venga un poco distinta),
 * y baja mucho si una medida del producto no está.
 */
export function coincidencia(buscado: Ficha, renglon: Ficha): number {
  if (buscado.palabras.length === 0 && buscado.numeros.length === 0) return 0;
  let suma = 0;
  let peso = 0;
  for (const p of buscado.palabras) {
    const w = Math.min(8, p.length);
    let mejor = 0;
    for (const q of renglon.palabras) mejor = Math.max(mejor, similitudPalabra(p, q));
    suma += mejor * w;
    peso += w;
  }
  let faltan = 0;
  for (const n of buscado.numeros) {
    let mejor = 0;
    if (renglon.numeros.includes(n)) mejor = 1;
    // «G3110» pegado, «1.2m», códigos con letras
    else if (n.length >= 3 && renglon.todos.some((t) => t.includes(n))) mejor = 0.9;
    // Una foto puede confundir «0.80» con «080» o perder el punto
    // Una foto pierde el punto decimal: «1.20» sale «120», «0.80» sale «080»
    else if (renglon.numeros.some((q) => digitos(q) === digitos(n) && digitos(n).length >= 1 && (n.includes(".") || q.includes(".")  || q.length >= 2))) mejor = 0.75;
    if (mejor < 0.7) faltan += 1;
    suma += mejor * 4;
    peso += 4;
  }
  if (peso === 0) return 0;
  let puntaje = suma / peso;
  // Una medida distinta es otro producto (barreno de 0.80 m ≠ barreno de 1.60 m)
  if (faltan > 0) puntaje *= Math.pow(0.55, faltan);
  return Math.max(0, Math.min(1, puntaje));
}
