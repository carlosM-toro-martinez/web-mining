// Pone los precios de una factura a las cosas de un documento armado con pedidos:
// cada renglón de la factura se empareja con la cosa que más se le parece por el nombre.
import { coincidencia, ficha, similitudPalabra, type Ficha } from "@/features/pedidosLocales/coincidenciaNombres";
import type { FacturaLeida, RenglonFactura } from "@/features/solicitudesPago/lib/leerFactura";

const MINIMO = 0.6;
const r2 = (n: number) => Math.round(n * 100) / 100;

// «Análisis de oro» y «ORO (M.C.)»: si todas las palabras del nombre más corto están en el otro, es lo mismo
function parecido(a: Ficha, b: Ficha) {
  const base = coincidencia(a, b);
  const [corto, largo] = a.palabras.length <= b.palabras.length ? [a, b] : [b, a];
  const contenido = corto.palabras.length > 0 && corto.palabras.every((p) => p.length >= 3 && largo.palabras.some((q) => similitudPalabra(p, q) >= 0.85));
  return contenido && corto.numeros.every((n) => largo.numeros.includes(n)) ? Math.max(base, 0.7) : base;
}

export type PrecioPuesto = { lineaId: string; renglon: RenglonFactura; monto: number; precioUnit: number };

export function ponerPreciosDeFactura(factura: FacturaLeida, lineas: { id: string; descripcion: string; cantidad: number }[]) {
  const fr = factura.renglones.map((r) => ficha(r.descripcion));
  const fl = lineas.map((l) => ficha(l.descripcion));
  const candidatos: { li: number; ri: number; s: number }[] = [];
  lineas.forEach((_, li) => factura.renglones.forEach((__, ri) => {
    const s = parecido(fl[li]!, fr[ri]!);
    if (s >= MINIMO) candidatos.push({ li, ri, s });
  }));
  candidatos.sort((a, b) => b.s - a.s);
  const porLinea = new Map<number, number>();
  const usados = new Set<number>();
  for (const c of candidatos) {
    if (porLinea.has(c.li) || usados.has(c.ri)) continue;
    porLinea.set(c.li, c.ri);
    usados.add(c.ri);
  }
  // Una sola cosa y un solo renglón: es lo mismo aunque los nombres no se parezcan (típico de un servicio)
  if (lineas.length === 1 && factura.renglones.length === 1) porLinea.set(0, 0);

  const precios: PrecioPuesto[] = [];
  lineas.forEach((l, li) => {
    const ri = porLinea.get(li);
    if (ri == null) return;
    const renglon = factura.renglones[ri]!;
    // Si se compra la misma cantidad que dice la factura, vale su subtotal; si no, se calcula con el precio unitario
    const monto = Math.abs(renglon.cantidad - l.cantidad) < 0.0001 ? renglon.subtotal : r2(renglon.precioUnit * l.cantidad - (renglon.cantidad ? (renglon.descuento / renglon.cantidad) * l.cantidad : 0));
    precios.push({ lineaId: l.id, renglon, monto, precioUnit: renglon.precioUnit });
  });
  const sinPareja = factura.renglones.filter((_, ri) => ![...porLinea.values()].includes(ri));
  return { precios, sinPareja };
}
