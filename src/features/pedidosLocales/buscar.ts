// Buscador de productos para el pedido: tolera tildes, mayúsculas, palabras en
// otro orden, palabras a medias y errores de escritura ("cemneto" → cemento).
import type { ProductoCatalogo } from "@/features/pedidosLocales/api";

export function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ.,/"-]+/g, " ")
    .trim();
}

const palabras = (texto: string) => normalizar(texto).split(/[\s/,-]+/).filter(Boolean);

// Distancia de edición, cortando apenas supera el máximo
function distancia(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let previa = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const actual = [i];
    let minimo = i;
    for (let j = 1; j <= b.length; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      actual[j] = Math.min(previa[j] + 1, actual[j - 1] + 1, previa[j - 1] + costo);
      minimo = Math.min(minimo, actual[j]);
    }
    if (minimo > max) return max + 1;
    previa = actual;
  }
  return previa[b.length];
}

// Qué tan bien una palabra buscada calza con una palabra del producto (0 = nada)
function calce(buscada: string, palabra: string) {
  if (palabra === buscada) return 10;
  if (palabra.startsWith(buscada)) return 8;
  if (buscada.length >= 3 && palabra.includes(buscada)) return 5;
  if (buscada.length >= 4) {
    const max = buscada.length >= 7 ? 2 : 1;
    // Comparar también con el comienzo de la palabra (palabra a medias y con error)
    const d = Math.min(distancia(buscada, palabra, max), distancia(buscada, palabra.slice(0, buscada.length), max));
    if (d <= max) return 4 - d;
  }
  return 0;
}

export interface ProductoIndexado {
  producto: ProductoCatalogo;
  palabras: string[];
  codigo: string;
}

export function indexar(productos: ProductoCatalogo[]): ProductoIndexado[] {
  return productos.map((producto) => ({
    producto,
    palabras: palabras(producto.nombre),
    codigo: normalizar(producto.codigo)
  }));
}

export function buscarProductos(indice: ProductoIndexado[], consulta: string, limite = 8) {
  const q = normalizar(consulta);
  if (q.length < 2) return [];
  const buscadas = palabras(consulta);
  const resultados: { producto: ProductoCatalogo; puntaje: number }[] = [];

  for (const item of indice) {
    let puntaje = 0;
    if (item.codigo === q) puntaje += 100;
    else if (item.codigo.startsWith(q)) puntaje += 40;

    let todas = true;
    for (const b of buscadas) {
      let mejor = 0;
      for (const p of item.palabras) {
        const c = calce(b, p);
        if (c > mejor) mejor = c;
        if (mejor === 10) break;
      }
      if (mejor === 0) {
        todas = false;
        break;
      }
      puntaje += mejor;
    }
    if (!todas && puntaje < 40) continue;
    // Si el nombre empieza como lo buscado, va primero
    if (item.palabras[0] && calce(buscadas[0] ?? "", item.palabras[0]) >= 8) puntaje += 3;
    // Entre iguales, el nombre más corto (más general) primero
    resultados.push({ producto: item.producto, puntaje: puntaje - item.palabras.length * 0.1 });
  }

  return resultados
    .sort((a, b) => b.puntaje - a.puntaje)
    .slice(0, limite)
    .map((r) => r.producto);
}
