import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList, Plus, Trash2, UserPlus, X } from "lucide-react";
import { pedidosApi } from "@/features/pedidosLocales/api";
import { DocumentoPedidos, descripcionAutomatica, totalDocumento, type LineaDocumento } from "@/features/solicitudesPago/ui/DocumentoPedidos";
import { documentoDeCompra, fechaDeCompra, formatBs as formatBsCompra, formatCantidad, formatFecha, llegadaDeEstado, valorItem } from "@/features/compras/lib/compraResumen";
import { useProductosQuery } from "@/features/productos/hooks/useProductos";
import { useComprasQuery } from "@/features/compras/hooks/useCompras";
import {
  useBeneficiariosQuery,
  useCreateSolicitudMutation,
  useDefaultsSolicitudQuery,
  useUpdateSolicitudMutation
} from "@/features/solicitudesPago/hooks/useSolicitudesPago";
import { ETIQUETA_FIRMA, TIPOS_FIRMA, formatBs, firmaDe } from "@/features/solicitudesPago/lib/etiquetas";
import type { Empresa } from "@/features/solicitudesPago/lib/empresas";
import { empresaDe } from "@/features/solicitudesPago/lib/empresas";
import { montoEnLetras } from "@/features/solicitudesPago/lib/montoEnLetras";
import type { SolicitudPago, SolicitudPayload, TipoFirma } from "@/features/solicitudesPago/model/solicitudesPago.schema";
import { ApiError } from "@/shared/api/core/apiError";
import { CreateProveedorModal } from "@/shared/ui/CreateProveedorModal";
import { VistaPreviaFormularioModal } from "@/features/solicitudesPago/ui/VistaPreviaFormularioModal";
import { SearchSelect, type SearchSelectOption } from "@/shared/ui/SearchSelect";
import { useToast } from "@/shared/ui/toast/ToastProvider";

const inputClassName =
  "w-full rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-highest)] px-3 py-2 text-sm text-[var(--color-on-surface)] outline-none transition focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] disabled:opacity-60";
const labelClassName = "mb-1 block text-xs font-bold uppercase tracking-wider text-[var(--color-on-surface-variant)]";

interface ItemForm {
  // LIBRE: una línea escrita a mano. DOCUMENTO: una factura o cotización que paga
  // cosas aprobadas en pedidos locales (solo Marte).
  tipo: "LIBRE" | "DOCUMENTO";
  documento: string;
  lineas: LineaDocumento[];
  // PRODUCTO: se elige un producto del almacén. MANUAL: servicio u otro, se escribe a mano.
  modo: "PRODUCTO" | "MANUAL";
  productoTexto: string;
  referencia: string;
  descripcion: string;
  cantidad: string;
  precioUnit: string;
  descuento: string;
}

const itemVacio = (): ItemForm => ({
  tipo: "LIBRE",
  documento: "",
  lineas: [],
  modo: "PRODUCTO",
  productoTexto: "",
  referencia: "",
  descripcion: "",
  cantidad: "1",
  precioUnit: "",
  descuento: "0"
});
const documentoVacio = (): ItemForm => ({ ...itemVacio(), tipo: "DOCUMENTO", modo: "MANUAL" });

const totalItem = (item: ItemForm) =>
  item.tipo === "DOCUMENTO"
    ? totalDocumento(item.lineas)
    : Math.max(0, aNumeroForm(item.cantidad) * aNumeroForm(item.precioUnit) - aNumeroForm(item.descuento));

// Nº de ítem que se imprime: con documentos de pedidos la numeración corre seguida (1-9, 10-12, 13…)
function referenciasAutomaticas(items: ItemForm[]) {
  let siguiente = 1;
  return items.map((item) => {
    const n = item.tipo === "DOCUMENTO" ? Math.max(1, item.lineas.length) : 1;
    const desde = siguiente;
    siguiente += n;
    return n === 1 ? String(desde) : `${desde}-${desde + n - 1}`;
  });
}

const aNumero = (texto: string) => {
  const valor = Number(texto.replace(",", "."));
  return Number.isFinite(valor) ? valor : 0;
};
function aNumeroForm(texto: string) {
  return aNumero(texto);
}

function useRetardo<T>(valor: T, ms = 300): T {
  const [retardado, setRetardado] = useState(valor);
  useEffect(() => {
    const id = window.setTimeout(() => setRetardado(valor), ms);
    return () => window.clearTimeout(id);
  }, [valor, ms]);
  return retardado;
}

const hoyIso = () => {
  const ahora = new Date();
  return `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}-${String(ahora.getDate()).padStart(2, "0")}`;
};

interface Props {
  isOpen: boolean;
  onClose: () => void;
  // Con solicitud: se edita. Sin solicitud: se crea.
  solicitud?: SolicitudPago | null;
  // Mes que se está viendo, para sugerir el siguiente número
  anio: number;
  mes: number;
  // Empresa que se está viendo: una solicitud nueva se crea en ella
  empresa: Empresa;
}

export function SolicitudFormModal({ isOpen, onClose, solicitud, anio, mes, empresa: empresaVista }: Props) {
  const { showError, showSuccess } = useToast();
  const crear = useCreateSolicitudMutation();
  const actualizar = useUpdateSolicitudMutation();
  const editando = Boolean(solicitud);
  const guardando = crear.isPending || actualizar.isPending;
  const empresa = solicitud ? empresaDe(solicitud.empresa) : empresaVista;

  const [fecha, setFecha] = useState(hoyIso());
  const [numero, setNumero] = useState("");
  const [solicitadoPor, setSolicitadoPor] = useState("");
  const [beneficiario, setBeneficiario] = useState("");
  const [nit, setNit] = useState("");
  const [banco, setBanco] = useState("");
  const [cuenta, setCuenta] = useState("");
  const [proveedorId, setProveedorId] = useState<number | null>(null);
  const [compraId, setCompraId] = useState<string>("");
  const [paraAlmacen, setParaAlmacen] = useState(false);
  const [guardarFirmantes, setGuardarFirmantes] = useState(false);
  const [borradorVista, setBorradorVista] = useState<SolicitudPago | null>(null);
  const [cotizacion, setCotizacion] = useState("");
  const [destino, setDestino] = useState("");
  const [informeUso, setInformeUso] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [items, setItems] = useState<ItemForm[]>([itemVacio()]);
  const [firmas, setFirmas] = useState<Record<TipoFirma, { nombre: string; cargo: string }>>({
    ELABORADO: { nombre: "", cargo: "" },
    REVISADO: { nombre: "", cargo: "" },
    VISTO_BUENO: { nombre: "", cargo: "" },
    ADMINISTRADOR: { nombre: "", cargo: "" }
  });

  const defaults = useDefaultsSolicitudQuery(anio, mes, empresa, isOpen && !editando);
  const [pedidoTexto, setPedidoTexto] = useState("");
  const [proveedorModalAbierto, setProveedorModalAbierto] = useState(false);
  // Qué completó el pedido elegido: si se quita el pedido, se vuelve a vaciar eso
  const [rellenoPorPedido, setRellenoPorPedido] = useState({ beneficiario: false, items: false });
  const beneficiarioBuscado = useRetardo(beneficiario.trim());
  const beneficiarios = useBeneficiariosQuery(beneficiarioBuscado);
  // Pedidos de compra que se pueden vincular (los anulados no); la búsqueda la hace el servidor
  const pedidoBuscado = useRetardo(compraId ? "" : pedidoTexto.trim());
  const pedidos = useComprasQuery({ page: 1, limit: 40, busqueda: pedidoBuscado || undefined }, isOpen);
  const pedidosVigentes = useMemo(
    () => (pedidos.data?.data ?? []).filter((c) => c.estado !== "ANULADA"),
    [pedidos.data]
  );
  // Cuentas que ya se usaron con este proveedor (se guardan solas al registrar la solicitud)
  const cuentasProveedor = useMemo(
    () => (proveedorId ? (beneficiarios.data?.data.find((b) => b.proveedorId === proveedorId)?.cuentas ?? []) : []),
    [beneficiarios.data, proveedorId]
  );
  // Proveedor traído desde un pedido: si no hay cuenta escrita, se completa con la última usada
  useEffect(() => {
    if (!isOpen || editando || banco || cuenta || cuentasProveedor.length === 0) return;
    setBanco(cuentasProveedor[0]!.banco);
    setCuenta(cuentasProveedor[0]!.cuenta);
  }, [isOpen, editando, banco, cuenta, cuentasProveedor]);
  // Productos del almacén (el código interno no se muestra, pero se puede buscar por él)
  const productosQuery = useProductosQuery({ page: 1, limit: 5000, search: "" });
  const opcionesProducto = useMemo<SearchSelectOption[]>(
    () =>
      (productosQuery.data?.data ?? []).map((producto) => ({
        key: String(producto.id),
        label: producto.nombre,
        detail: producto.unidad,
        searchText: producto.codigo
      })),
    [productosQuery.data]
  );
  // Lo aprobado en pedidos locales que falta comprar (al editar, cuenta también lo de esta solicitud)
  const porComprar = useQuery({
    queryKey: ["pedidos-locales", "por-comprar", solicitud?.id ?? null],
    queryFn: () => pedidosApi.porComprar(solicitud?.id),
    enabled: isOpen && empresa === "MARTE",
    staleTime: 0,
    retry: false
  });
  const disponibles = useMemo(() => porComprar.data ?? [], [porComprar.data]);
  // Cuánto se puede comprar de una línea en un documento: lo que falta menos lo puesto en los otros documentos
  const libreEn = useCallback(
    (indiceItem: number) => (pedidoLineaId: string) => {
      const libre = disponibles.find((d) => d.id === pedidoLineaId)?.libre ?? 0;
      const enOtros = items.reduce(
        (suma, item, i) =>
          i === indiceItem || item.tipo !== "DOCUMENTO"
            ? suma
            : suma + item.lineas.filter((l) => l.pedidoLineaId === pedidoLineaId).reduce((a, l) => a + aNumero(l.cantidad), 0),
        0
      );
      return Math.max(0, Math.round((libre - enOtros) * 100) / 100);
    },
    [disponibles, items]
  );
  const hayDocumentos = items.some((item) => item.tipo === "DOCUMENTO");
  // Lo aprobado para el proveedor elegido que todavía no está en ningún documento de esta solicitud
  const delProveedor = useMemo(() => {
    if (!proveedorId) return [];
    const usadas = new Set(items.flatMap((item) => (item.tipo === "DOCUMENTO" ? item.lineas.map((l) => l.pedidoLineaId) : [])));
    return disponibles.filter((d) => d.proveedor?.id === proveedorId && d.libre > 0 && !usadas.has(d.id));
  }, [disponibles, items, proveedorId]);
  // Cotizaciones hechas a proveedores que todavía tienen cosas por comprar (ya aprobadas)
  const cotizacionesQuery = useQuery({
    queryKey: ["pedidos-locales", "cotizaciones", "para-solicitud"],
    queryFn: () => pedidosApi.cotizaciones(),
    enabled: isOpen && empresa === "MARTE" && !editando,
    staleTime: 0,
    retry: false
  });
  const [buscarCot, setBuscarCot] = useState("");
  const cotizacionesAbiertas = useMemo(() => {
    const usadas = new Set(items.flatMap((item) => (item.tipo === "DOCUMENTO" ? item.lineas.map((l) => l.pedidoLineaId) : [])));
    return (cotizacionesQuery.data ?? [])
      .filter((c) => c.aprobada)
      .map((c) => {
        const lineas = c.lineas.flatMap((l) => {
          const d = l.pedidoLineaId ? disponibles.find((x) => x.id === l.pedidoLineaId) : undefined;
          return d && d.libre > 0 && !usadas.has(d.id) ? [{ cot: l, d }] : [];
        });
        return { cot: c, lineas };
      })
      .filter((x) => x.lineas.length > 0);
  }, [cotizacionesQuery.data, disponibles, items]);
  const agregarDelProveedor = () =>
    setItems((actuales) => {
      const documento: ItemForm = {
        ...documentoVacio(),
        lineas: delProveedor.map((d) => ({
          pedidoLineaId: d.id,
          descripcion: d.descripcion,
          unidad: d.unidad,
          pedidoNumero: d.pedido.numero,
          area: d.pedido.area.nombre,
          solicitante: d.pedido.solicitante.nombre,
          cantidad: String(d.libre),
          monto: ""
        }))
      };
      const vacia = actuales.length === 1 && actuales[0]!.tipo === "LIBRE" && !actuales[0]!.descripcion.trim() && !actuales[0]!.precioUnit;
      return vacia ? [documento] : [...actuales, documento];
    });
  const opcionesBeneficiario = useMemo<SearchSelectOption[]>(
    () =>
      (beneficiarios.data?.data ?? []).map((b, indice) => ({
        key: String(indice),
        label: b.nombre,
        detail: [b.nit ? `NIT ${b.nit}` : null, b.banco, b.cuenta].filter(Boolean).join(" · ") || undefined,
        badge: b.origen === "proveedor" ? "Proveedor" : "Anterior"
      })),
    [beneficiarios.data]
  );
  const opcionesPedido = useMemo<SearchSelectOption[]>(
    () =>
      pedidosVigentes.map((c) => {
        const total = c.items.reduce((suma, i) => suma + valorItem(i, i.cantidadPedida), 0);
        const productos = c.items
          .slice(0, 3)
          .map((i) => `${i.producto?.nombre ?? "Producto"} × ${formatCantidad(i.cantidadPedida)}`)
          .join(", ");
        const documento = documentoDeCompra(c);
        return {
          key: c.id,
          label: `${formatFecha(fechaDeCompra(c))} · ${c.proveedor?.nombre ?? "Sin proveedor"}`,
          detail: `${productos}${c.items.length > 3 ? ` y ${c.items.length - 3} más` : ""} · ${formatBsCompra(total)} · ${llegadaDeEstado(c.estado).etiqueta} · ${documento.etiqueta}${c.numeroFactura ? ` ${c.numeroFactura}` : ""}`
        };
      }),
    [pedidosVigentes]
  );

  // Cada vez que se abre, parte de la solicitud (o de los valores sugeridos si es nueva)
  useEffect(() => {
    if (!isOpen) return;
    if (solicitud) {
      setFecha(solicitud.fecha.slice(0, 10));
      setNumero(String(solicitud.numero));
      setSolicitadoPor(solicitud.solicitadoPor);
      setBeneficiario(solicitud.beneficiarioNombre);
      setNit(solicitud.beneficiarioNit ?? "");
      setBanco(solicitud.banco ?? "");
      setCuenta(solicitud.cuenta ?? "");
      setProveedorId(solicitud.proveedorId ?? null);
      setCompraId(solicitud.compraId ?? "");
      setParaAlmacen(solicitud.paraAlmacen ?? false);
      setGuardarFirmantes(false);
      setPedidoTexto(solicitud.compraId ? `Pedido vinculado${solicitud.compra?.proveedor?.nombre ? ` · ${solicitud.compra.proveedor.nombre}` : ""}` : "");
      setCotizacion(solicitud.cotizacion ?? "");
      setDestino(solicitud.destino ?? "");
      setInformeUso(solicitud.informeUso ?? "");
      setObservaciones(solicitud.observaciones ?? "");
      setItems(
        solicitud.items.length
          ? solicitud.items.map((item): ItemForm => {
              if (item.asignaciones.length > 0) {
                const lineas: LineaDocumento[] = item.asignaciones.map((a) => ({
                  pedidoLineaId: a.pedidoLineaId,
                  descripcion: a.pedidoLinea.descripcion,
                  unidad: a.pedidoLinea.unidad,
                  pedidoNumero: a.pedidoLinea.pedido.numero,
                  area: a.pedidoLinea.pedido.area.nombre,
                  solicitante: a.pedidoLinea.pedido.solicitante.nombre,
                  cantidad: String(a.cantidad),
                  monto: String(a.montoBs)
                }));
                return {
                  ...documentoVacio(),
                  documento: item.documento ?? "",
                  lineas,
                  // Si era la armada sola, se deja vacía para que se vuelva a armar si cambian las líneas
                  descripcion: item.descripcion === descripcionAutomatica(lineas) ? "" : item.descripcion
                };
              }
              return {
                ...itemVacio(),
                modo: "MANUAL" as const,
                referencia: item.referencia ?? "",
                documento: item.documento ?? "",
                descripcion: item.descripcion,
                cantidad: String(item.cantidad),
                precioUnit: String(item.precioUnit),
                descuento: String(item.descuento)
              };
            })
          : [itemVacio()]
      );
      const siguiente = {} as Record<TipoFirma, { nombre: string; cargo: string }>;
      for (const tipo of TIPOS_FIRMA) {
        const firma = firmaDe(solicitud, tipo);
        siguiente[tipo] = { nombre: firma?.nombre ?? "", cargo: firma?.cargo ?? "" };
      }
      setFirmas(siguiente);
    } else {
      // Fecha dentro del mes que se está viendo si hoy cae en otro mes
      const hoy = hoyIso();
      setFecha(hoy.startsWith(`${anio}-${String(mes).padStart(2, "0")}`) ? hoy : `${anio}-${String(mes).padStart(2, "0")}-01`);
      setNumero("");
      setBeneficiario("");
      setNit("");
      setBanco("");
      setCuenta("");
      setProveedorId(null);
      setCompraId("");
      setParaAlmacen(false);
      setPedidoTexto("");
      setRellenoPorPedido({ beneficiario: false, items: false });
      setCotizacion("");
      setDestino("");
      setInformeUso("");
      setObservaciones("");
      setItems([itemVacio()]);
    }
  }, [isOpen, solicitud, anio, mes]);

  // Valores sugeridos de la última solicitud (solo para una nueva)
  useEffect(() => {
    if (!isOpen || editando || !defaults.data) return;
    const d = defaults.data.data;
    setNumero(String(d.siguienteNumero));
    setSolicitadoPor(d.solicitadoPor);
    // La primera vez se ofrece dejar estos nombres como predeterminados; después ya quedan guardados
    setGuardarFirmantes(!d.predeterminadosGuardados);
    const siguiente = {} as Record<TipoFirma, { nombre: string; cargo: string }>;
    for (const tipo of TIPOS_FIRMA) {
      siguiente[tipo] = { nombre: d.firmas[tipo]?.nombre ?? "", cargo: d.firmas[tipo]?.cargo ?? "" };
    }
    setFirmas(siguiente);
  }, [isOpen, editando, defaults.data]);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !guardando && !proveedorModalAbierto && !borradorVista) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, guardando, onClose, proveedorModalAbierto, borradorVista]);

  const total = useMemo(() => items.reduce((suma, item) => suma + totalItem(item), 0), [items]);

  if (!isOpen) return null;

  function escribirBeneficiario(texto: string) {
    setBeneficiario(texto);
    // Si cambia el nombre ya no es el proveedor que se había elegido
    setProveedorId(null);
  }

  function elegirBeneficiario(opcion: SearchSelectOption) {
    const elegido = beneficiarios.data?.data[Number(opcion.key)];
    if (!elegido) return;
    // Al elegir uno de la lista se traen sus datos conocidos
    setBeneficiario(elegido.nombre);
    setNit(elegido.nit ?? "");
    setBanco(elegido.banco ?? "");
    setCuenta(elegido.cuenta ?? "");
    setProveedorId(elegido.proveedorId);
  }

  // Elegir una cotización llena el proveedor y arma la factura con lo cotizado: solo faltan los precios
  function elegirCotizacion(indice: number) {
    const abierta = cotizacionesAbiertas[indice];
    if (!abierta) return;
    const { cot, lineas } = abierta;
    if (proveedorId && proveedorId !== cot.proveedor.id) {
      showError("Esa cotización es de otro proveedor. Una solicitud se paga a un solo beneficiario.");
      return;
    }
    if (!proveedorId) {
      setBeneficiario(cot.proveedor.nombre);
      setNit(cot.proveedor.nit ?? "");
      setProveedorId(cot.proveedor.id);
    }
    const codigo = `COT-${String(cot.numero).padStart(4, "0")}/${cot.anio}`;
    setCotizacion((actual) => (actual.includes(codigo) ? actual : actual ? `${actual}, ${codigo}` : codigo));
    const documento: ItemForm = {
      ...documentoVacio(),
      lineas: lineas.map(({ cot: l, d }) => {
        const cantidad = Math.min(l.cantidad, d.libre);
        return {
          pedidoLineaId: d.id,
          descripcion: d.descripcion,
          unidad: d.unidad,
          pedidoNumero: d.pedido.numero,
          area: d.pedido.area.nombre,
          solicitante: d.pedido.solicitante.nombre,
          cantidad: String(cantidad),
          // Si ya se cargó la proforma del proveedor, el monto viene calculado
          monto: l.precioUnit != null ? String(Math.round(l.precioUnit * cantidad * 100) / 100) : ""
        };
      })
    };
    setItems((actuales) => {
      const vacia = actuales.length === 1 && actuales[0]!.tipo === "LIBRE" && !actuales[0]!.descripcion.trim() && !actuales[0]!.precioUnit;
      return vacia ? [documento] : [...actuales, documento];
    });
  }

  function quitarPedido(texto: string) {
    setPedidoTexto(texto);
    if (!compraId) return;
    setCompraId("");
    // Al vaciar el campo se deshace también lo que el pedido había completado
    if (texto === "") {
      if (rellenoPorPedido.beneficiario) {
        setBeneficiario("");
        setNit("");
        setProveedorId(null);
      }
      if (rellenoPorPedido.items) setItems([itemVacio()]);
      setRellenoPorPedido({ beneficiario: false, items: false });
    }
  }

  function vaciarFormulario() {
    setCompraId("");
    setPedidoTexto("");
    setRellenoPorPedido({ beneficiario: false, items: false });
    setBeneficiario("");
    setNit("");
    setBanco("");
    setCuenta("");
    setProveedorId(null);
    setCotizacion("");
    setDestino("");
    setInformeUso("");
    setObservaciones("");
    setItems([itemVacio()]);
  }

  function proveedorCreado(proveedor: { id: number; nombre: string; nit?: string | null }) {
    setBeneficiario(proveedor.nombre);
    setNit(proveedor.nit ?? "");
    setProveedorId(proveedor.id);
  }

  function elegirPedido(opcion: SearchSelectOption) {
    const pedido = pedidosVigentes.find((c) => c.id === opcion.key);
    if (!pedido) return;
    setCompraId(pedido.id);
    setPedidoTexto(opcion.label);
    // Trae del pedido lo que aún está vacío: proveedor y detalle
    const llenaBeneficiario = Boolean(pedido.proveedor?.nombre) && !beneficiario.trim();
    const llenaItems = items.length === 1 && !items[0]!.descripcion.trim() && !items[0]!.precioUnit && pedido.items.length > 0;
    setRellenoPorPedido({ beneficiario: llenaBeneficiario, items: llenaItems });
    if (llenaBeneficiario) {
      setBeneficiario(pedido.proveedor!.nombre ?? "");
      setNit(pedido.proveedor!.nit ?? "");
      setProveedorId(pedido.proveedorId ?? null);
    }
    if (llenaItems) {
      setItems(
        pedido.items.map((item) => ({
          ...itemVacio(),
          modo: "PRODUCTO" as const,
          productoTexto: item.producto?.nombre ?? "",
          referencia: "",
          descripcion: item.producto?.nombre ?? "Producto",
          cantidad: String(item.cantidadPedida),
          precioUnit: String(item.precioUnit),
          descuento: "0"
        }))
      );
    }
  }

  function elegirProducto(indice: number, opcion: SearchSelectOption) {
    // El producto completa la descripción; el ítem (Nº) queda como estaba
    cambiarItem(indice, { productoTexto: opcion.label, descripcion: opcion.label });
  }

  function escribirProducto(indice: number, texto: string) {
    // Solo es el texto de búsqueda: no toca la referencia ni la descripción ya escritas
    cambiarItem(indice, { productoTexto: texto });
  }

  function quitarItem(indice: number) {
    // Si es la única línea, se vacía en vez de borrarla
    setItems((actuales) => (actuales.length === 1 ? [itemVacio()] : actuales.filter((_, i) => i !== indice)));
  }

  function cambiarModo(indice: number, modo: ItemForm["modo"]) {
    cambiarItem(indice, { modo, productoTexto: "" });
  }

  function cambiarItem(indice: number, cambio: Partial<ItemForm>) {
    setItems((actuales) => actuales.map((item, i) => (i === indice ? { ...item, ...cambio } : item)));
  }

  // Arma, con lo que hay en pantalla, la solicitud tal como se imprimiría (sin guardar nada)
  function abrirVistaPrevia() {
    const fechaIso = fecha.length >= 10 ? fecha : hoyIso();
    const usados = itemsConContenido();
    const referencias = referenciasAutomaticas(usados);
    const lineas = usados.map((item, indice) => {
      if (item.tipo === "DOCUMENTO") {
        const subtotal = totalDocumento(item.lineas);
        return {
          id: `borrador-${indice}`,
          orden: indice + 1,
          referencia: referencias[indice]!,
          documento: item.documento.trim() || null,
          descripcion: item.descripcion.trim() || descripcionAutomatica(item.lineas),
          cantidad: 1,
          precioUnit: subtotal,
          descuento: 0,
          total: subtotal,
          asignaciones: []
        };
      }
      const cantidad = aNumero(item.cantidad);
      const precioUnit = aNumero(item.precioUnit);
      const descuento = aNumero(item.descuento);
      return {
        id: `borrador-${indice}`,
        orden: indice + 1,
        referencia: hayDocumentos ? referencias[indice]! : item.referencia.trim() || null,
        documento: null,
        descripcion: item.descripcion.trim(),
        cantidad,
        precioUnit,
        descuento,
        total: Math.max(0, cantidad * precioUnit - descuento),
        asignaciones: []
      };
    });
    const numeroBorrador = Number(numero);
    setBorradorVista({
      id: solicitud?.id ?? "borrador",
      empresa,
      anio: Number(fechaIso.slice(0, 4)),
      mes: Number(fechaIso.slice(5, 7)),
      numero: Number.isInteger(numeroBorrador) && numeroBorrador > 0 ? numeroBorrador : (solicitud?.numero ?? 1),
      fecha: `${fechaIso}T00:00:00.000Z`,
      solicitadoPor: solicitadoPor.trim(),
      cotizacion: cotizacion.trim() || null,
      destino: destino.trim() || null,
      informeUso: informeUso.trim() || null,
      observaciones: observaciones.trim() || null,
      total: lineas.reduce((suma, linea) => suma + linea.total, 0),
      proveedorId,
      compraId: compraId || null,
      beneficiarioNombre: beneficiario.trim(),
      beneficiarioNit: nit.trim() || null,
      banco: banco.trim() || null,
      cuenta: cuenta.trim() || null,
      estado: "BORRADOR",
      estadoEntrega: "PENDIENTE",
      createdAt: new Date().toISOString(),
      items: lineas,
      firmas: TIPOS_FIRMA.map((tipo) => ({
        id: `borrador-${tipo}`,
        tipo,
        nombre: firmas[tipo].nombre.trim(),
        cargo: firmas[tipo].cargo.trim() || null
      }))
    });
  }

  // Las líneas vacías no se guardan; los documentos de pedidos siempre (se validan aparte)
  function itemsConContenido() {
    return items.filter((item) => item.tipo === "DOCUMENTO" || item.descripcion.trim() || item.precioUnit);
  }

  // Revisa los documentos de pedidos antes de enviar; devuelve el error o null
  function errorDocumentos(): string | null {
    let n = 0;
    for (const [indice, item] of items.entries()) {
      if (item.tipo !== "DOCUMENTO") continue;
      n += 1;
      const nombre = item.documento.trim() ? `Documento ${n} (Nº ${item.documento.trim()})` : `Documento ${n}`;
      if (item.lineas.length === 0) return `${nombre}: elige lo aprobado que paga, o quítalo.`;
      const libre = libreEn(indice);
      for (const l of item.lineas) {
        const cantidad = aNumero(l.cantidad);
        if (!(cantidad > 0)) return `${nombre}, «${l.descripcion}»: la cantidad debe ser mayor a cero.`;
        if (cantidad > libre(l.pedidoLineaId) + 0.0001) return `${nombre}, «${l.descripcion}»: solo faltan comprar ${libre(l.pedidoLineaId)} ${l.unidad}.`;
        if (!l.monto.trim() || aNumero(l.monto) < 0) return `${nombre}, «${l.descripcion}»: escribe cuánto cuesta.`;
      }
    }
    return null;
  }

  function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!proveedorId) {
      showError("Elige el beneficiario de la lista de proveedores o créalo con el botón Nuevo.");
      return;
    }
    const problema = errorDocumentos();
    if (problema) {
      showError(problema);
      return;
    }
    if (hayDocumentos && compraId) {
      showError("Una solicitud con pedidos locales no se liga a un pedido de compra: quita el pedido de compra relacionado.");
      return;
    }
    const numeroEntero = Number(numero);
    const payload: SolicitudPayload = {
      empresa,
      fecha,
      numero: Number.isInteger(numeroEntero) && numeroEntero > 0 ? numeroEntero : undefined,
      solicitadoPor: solicitadoPor.trim(),
      cotizacion: cotizacion.trim() || null,
      destino: destino.trim() || null,
      informeUso: informeUso.trim() || null,
      observaciones: observaciones.trim() || null,
      proveedorId,
      compraId: compraId || null,
      // Ligada a un pedido existente, se recibe por ese pedido. Con pedidos locales va siempre a almacén.
      paraAlmacen: hayDocumentos || (paraAlmacen && !compraId),
      beneficiarioNombre: beneficiario.trim(),
      beneficiarioNit: nit.trim() || null,
      banco: banco.trim() || null,
      cuenta: cuenta.trim() || null,
      items: itemsConContenido().map((item) =>
        item.tipo === "DOCUMENTO"
          ? {
              // Nº de ítem y total los arma el servidor
              referencia: null,
              descripcion: item.descripcion.trim(),
              documento: item.documento.trim() || null,
              pedidos: item.lineas.map((l) => ({
                pedidoLineaId: l.pedidoLineaId,
                cantidad: Math.round(aNumero(l.cantidad) * 100) / 100,
                montoBs: Math.round(aNumero(l.monto) * 100) / 100,
                ...(l.cerrarFaltante ? { cerrarFaltante: true } : {})
              })),
              cantidad: 1,
              precioUnit: totalDocumento(item.lineas),
              descuento: 0
            }
          : {
              // Con documentos la numeración es automática y seguida
              referencia: hayDocumentos ? null : item.referencia.trim() || null,
              descripcion: item.descripcion.trim(),
              documento: null,
              cantidad: aNumero(item.cantidad),
              precioUnit: aNumero(item.precioUnit),
              descuento: aNumero(item.descuento)
            }
      ),
      guardarFirmantes,
      firmas: Object.fromEntries(
        TIPOS_FIRMA.map((tipo) => [tipo, { nombre: firmas[tipo].nombre.trim(), cargo: firmas[tipo].cargo.trim() || null }])
      )
    };

    const alTerminar = {
      onSuccess: () => {
        showSuccess(editando ? "Solicitud actualizada." : "Solicitud registrada.");
        onClose();
      },
      onError: (error: unknown) => showError(error instanceof ApiError ? error.message : "No se pudo guardar la solicitud.")
    };
    if (solicitud) actualizar.mutate({ id: solicitud.id, payload }, alTerminar);
    else crear.mutate(payload, alTerminar);
  }

  const hayFirmasPrevias = Boolean(solicitud?.firmas.some((f) => f.tipo !== "ELABORADO" && f.firmadoAt));

  return (
    <>
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      // Sin cierre al hacer clic afuera: se perdía todo lo escrito. Se cierra con la X, Cancelar o Esc.
    >
      <div className="relative max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-xl bg-[var(--color-surface-container-high)] p-6 shadow-lg">
        <button
          type="button"
          onClick={onClose}
          disabled={guardando}
          aria-label="Cerrar"
          className="absolute right-4 top-4 rounded-lg p-1 text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container-highest)]"
        >
          <X size={18} />
        </button>
        <h2 className="mb-1 text-lg font-bold">{editando ? `Editar solicitud Nº ${solicitud?.numero}` : "Nueva solicitud de pago"} · {empresa}</h2>
        <p className="mb-5 text-sm text-[var(--color-on-surface-variant)]">
          {hayFirmasPrevias
            ? "Al guardar cambios se quitan las firmas de Revisó, VºBº y Administración: deben firmar de nuevo."
            : "Llena lo que sepas; después puedes completar o corregir antes de firmar."}
        </p>
        {!editando ? (
          <button
            type="button"
            onClick={vaciarFormulario}
            className="mb-4 text-xs font-semibold text-[var(--color-on-surface-variant)] underline-offset-2 hover:text-[var(--color-error)] hover:underline"
          >
            Vaciar todo el formulario
          </button>
        ) : null}

        <form onSubmit={enviar} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className={labelClassName}>Fecha</label>
              <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={inputClassName} required />
            </div>
            <div>
              <label className={labelClassName}>Nº de solicitud</label>
              <input type="number" min={1} value={numero} onChange={(e) => setNumero(e.target.value)} className={inputClassName} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClassName}>Solicitado por</label>
              <input value={solicitadoPor} onChange={(e) => setSolicitadoPor(e.target.value)} className={inputClassName} />
            </div>
          </div>

          {cotizacionesAbiertas.length > 0 ? (
            <div className="space-y-2 rounded-xl border-2 border-[var(--color-success)] p-3">
              <p className="text-sm font-bold text-[var(--color-success)]">Elige una cotización aprobada y se llena todo: proveedor y lo cotizado. Solo falta poner los precios.</p>
              {cotizacionesAbiertas.length > 4 ? (
                <input value={buscarCot} onChange={(e) => setBuscarCot(e.target.value)} placeholder="Buscar por número o proveedor" className={inputClassName} />
              ) : null}
              <div className="grid max-h-64 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {cotizacionesAbiertas.map(({ cot, lineas }, indice) => ({ cot, lineas, indice })).filter(({ cot }) => !buscarCot.trim() || `COT-${String(cot.numero).padStart(4, "0")}/${cot.anio} ${cot.proveedor.nombre}`.toLowerCase().includes(buscarCot.trim().toLowerCase())).map(({ cot, lineas, indice }) => (
                  <button
                    key={cot.id}
                    type="button"
                    onClick={() => elegirCotizacion(indice)}
                    className="rounded-lg border border-[var(--color-outline-variant)] bg-[var(--color-surface-container)] px-3 py-2 text-left text-sm hover:border-[var(--color-success)]"
                  >
                    <span className="block font-bold">
                      COT-{String(cot.numero).padStart(4, "0")}/{cot.anio} · {cot.proveedor.nombre}
                    </span>
                    <span className="block text-xs text-[var(--color-on-surface-variant)]">
                      {lineas.length} {lineas.length === 1 ? "cosa" : "cosas"} por pagar{lineas.length < cot.lineas.length ? ` (de ${cot.lineas.length} cotizadas)` : ""}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div>
            <label className={labelClassName}>Pedido de compra relacionado (opcional)</label>
            <SearchSelect
              text={pedidoTexto}
              onTextChange={quitarPedido}
              options={opcionesPedido}
              onSelect={elegirPedido}
              filterLocally={false}
              loading={pedidos.isFetching}
              placeholder="Buscar por proveedor, producto o factura..."
              emptyText="No hay pedidos que coincidan."
            />
            <p className="mt-1 text-xs text-[var(--color-on-surface-variant)]">
              Al elegirlo se completan el proveedor y el detalle si aún están vacíos.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className={labelClassName}>
                Beneficiario (a quién se paga) <span className="text-[var(--color-error)]">*</span>
              </label>
              <div className="flex gap-2">
                <div className="min-w-0 flex-1">
                <SearchSelect
                  text={beneficiario}
                  onTextChange={escribirBeneficiario}
                  options={opcionesBeneficiario}
                  onSelect={elegirBeneficiario}
                  filterLocally={false}
                  loading={beneficiarios.isFetching}
                  placeholder="Buscar proveedor (nombre o NIT)"
                  emptyText="No hay proveedores con ese nombre. Usa el botón Nuevo para registrarlo."
                  required
                  ariaLabel="Beneficiario"
                />
                </div>
                <button
                  type="button"
                  onClick={() => setProveedorModalAbierto(true)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--color-primary)]/55 px-3 text-xs font-semibold text-[var(--color-primary)] transition hover:bg-[var(--color-primary)]/10"
                  title="Registrar un proveedor nuevo"
                >
                  <UserPlus size={15} /> Nuevo
                </button>
              </div>
            </div>
            <div>
              <label className={labelClassName}>NIT o C.I.</label>
              <input value={nit} onChange={(e) => setNit(e.target.value)} className={inputClassName} />
            </div>
            <div>
              <label className={labelClassName}>Cotización Nº</label>
              <input value={cotizacion} onChange={(e) => setCotizacion(e.target.value)} className={inputClassName} />
            </div>
            <div className="sm:col-span-4">
              <label className={labelClassName}>Destino</label>
              <input value={destino} onChange={(e) => setDestino(e.target.value)} maxLength={120} placeholder="Para dónde es lo que se compra" className={inputClassName} />
            </div>
            {cuentasProveedor.length > 0 ? (
              <div className="sm:col-span-4">
                <label className={labelClassName}>Cuentas guardadas de este proveedor</label>
                <select
                  value=""
                  onChange={(e) => {
                    const elegida = cuentasProveedor.find((c) => String(c.id) === e.target.value);
                    if (elegida) {
                      setBanco(elegida.banco);
                      setCuenta(elegida.cuenta);
                    }
                  }}
                  className={inputClassName}
                >
                  <option value="">Elegir una cuenta guardada...</option>
                  {cuentasProveedor.map((c) => (
                    <option key={c.id} value={c.id}>{`${c.banco} · ${c.cuenta}`}</option>
                  ))}
                </select>
              </div>
            ) : null}
            <div className="sm:col-span-2">
              <label className={labelClassName}>Banco</label>
              <input value={banco} onChange={(e) => setBanco(e.target.value)} className={inputClassName} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClassName}>Nº de cuenta</label>
              <input value={cuenta} onChange={(e) => setCuenta(e.target.value)} className={inputClassName} />
            </div>
          </div>

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold">Detalle de lo que se paga</h3>
              <div className="flex flex-wrap gap-2">
                {empresa === "MARTE" ? (
                  <button
                    type="button"
                    onClick={() =>
                      setItems((actuales) => {
                        // Si solo hay una línea vacía, el documento la reemplaza
                        const vacia = actuales.length === 1 && actuales[0]!.tipo === "LIBRE" && !actuales[0]!.descripcion.trim() && !actuales[0]!.precioUnit;
                        return vacia ? [documentoVacio()] : [...actuales, documentoVacio()];
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--color-on-primary)]"
                  >
                    <ClipboardList size={14} /> Agregar factura de pedidos locales
                    {disponibles.length > 0 ? <span className="rounded-full bg-[var(--color-on-primary)]/20 px-1.5">{disponibles.length}</span> : null}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setItems((actuales) => [...actuales, itemVacio()])}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-outline-variant)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--color-primary)]"
                >
                  <Plus size={14} /> {hayDocumentos ? "Agregar otro gasto (flete, etc.)" : "Agregar ítem"}
                </button>
              </div>
            </div>
            {delProveedor.length > 0 ? (
              <button
                type="button"
                onClick={agregarDelProveedor}
                className="mb-2 flex w-full items-center gap-2 rounded-lg border-2 border-dashed border-[var(--color-success)] px-3 py-2 text-left text-sm font-semibold text-[var(--color-success)]"
              >
                <ClipboardList size={16} className="shrink-0" />
                <span>
                  Hay {delProveedor.length} {delProveedor.length === 1 ? "cosa aprobada" : "cosas aprobadas"} para este proveedor. Toca para agregarlas en una factura: solo falta poner cantidades y montos reales.
                </span>
              </button>
            ) : null}
            {hayDocumentos ? (
              <p className="mb-2 text-xs text-[var(--color-on-surface-variant)]">
                Cada documento es una factura o cotización: elige lo aprobado que paga y cuánto cuesta cada cosa. Lo de pedidos va a almacén;
                los otros gastos (flete, etc.) no.
              </p>
            ) : null}
            <div className="space-y-2">
              <div className={`${hayDocumentos ? "hidden" : "hidden sm:grid"} grid-cols-12 gap-2 px-1 text-[11px] font-bold uppercase tracking-wider text-[var(--color-on-surface-variant)]`}>
                <span className="col-span-2">Ítem</span>
                <span className="col-span-4">Descripción</span>
                <span className="col-span-1">Cant.</span>
                <span className="col-span-2">Precio Bs</span>
                <span className="col-span-1">Desc.</span>
                <span className="col-span-1 text-right">Total</span>
              </div>
              {items.map((item, indice) => {
                if (item.tipo === "DOCUMENTO") {
                  return (
                    <DocumentoPedidos
                      key={indice}
                      numero={items.slice(0, indice + 1).filter((x) => x.tipo === "DOCUMENTO").length}
                      documento={item.documento}
                      onDocumento={(texto) => cambiarItem(indice, { documento: texto })}
                      descripcion={item.descripcion}
                      onDescripcion={(texto) => cambiarItem(indice, { descripcion: texto })}
                      lineas={item.lineas}
                      onLineas={(lineas) => cambiarItem(indice, { lineas })}
                      onQuitar={() => quitarItem(indice)}
                      disponibles={disponibles}
                      libreDe={libreEn(indice)}
                      cargando={porComprar.isLoading}
                      errorCarga={porComprar.isError}
                      proveedorId={proveedorId}
                    />
                  );
                }
                const totalLinea = totalItem(item);
                return (
                  <div key={indice} className="space-y-1.5 rounded-lg border border-[var(--color-border-soft)] p-2">
                    <div className="flex items-center gap-2">
                      <div className="flex shrink-0 overflow-hidden rounded-lg border border-[var(--color-border-soft)] text-[11px] font-semibold">
                        {(["PRODUCTO", "MANUAL"] as const).map((modo) => (
                          <button
                            key={modo}
                            type="button"
                            onClick={() => item.modo !== modo && cambiarModo(indice, modo)}
                            className={`px-2.5 py-2 transition ${
                              item.modo === modo
                                ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                                : "text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-container-highest)]"
                            }`}
                          >
                            {modo === "PRODUCTO" ? "Almacén" : "Servicio / otro"}
                          </button>
                        ))}
                      </div>
                      {item.modo === "PRODUCTO" ? (
                        <div className="min-w-0 flex-1">
                          <SearchSelect
                            text={item.productoTexto}
                            onTextChange={(texto) => escribirProducto(indice, texto)}
                            options={opcionesProducto}
                            onSelect={(opcion) => elegirProducto(indice, opcion)}
                            loading={productosQuery.isLoading}
                            placeholder="Buscar un producto del almacén por nombre o código para completar la descripción"
                            emptyText="No hay productos con ese nombre o código."
                            ariaLabel="Producto del almacén"
                          />
                        </div>
                      ) : (
                        <p className="text-xs text-[var(--color-on-surface-variant)]">Escribe la descripción a mano.</p>
                      )}
                    </div>
                    <div className="grid grid-cols-12 items-center gap-2">
                    <input className={`${inputClassName} col-span-6 sm:col-span-2`} placeholder={hayDocumentos ? "Auto" : "Nº"} title={hayDocumentos ? "Con documentos de pedidos los ítems se numeran solos" : "Número de ítem (corto). Si lo dejas vacío se numera solo."} maxLength={8} disabled={hayDocumentos} value={hayDocumentos ? "" : item.referencia} onChange={(e) => cambiarItem(indice, { referencia: e.target.value })} />
                    <input className={`${inputClassName} col-span-6 sm:col-span-4`} placeholder="Descripción" value={item.descripcion} onChange={(e) => cambiarItem(indice, { descripcion: e.target.value })} />
                    <input className={`${inputClassName} col-span-3 sm:col-span-1`} inputMode="decimal" placeholder="Cant." value={item.cantidad} onChange={(e) => cambiarItem(indice, { cantidad: e.target.value })} />
                    <input className={`${inputClassName} col-span-4 sm:col-span-2`} inputMode="decimal" placeholder="Precio" value={item.precioUnit} onChange={(e) => cambiarItem(indice, { precioUnit: e.target.value })} />
                    <input className={`${inputClassName} col-span-3 sm:col-span-1`} inputMode="decimal" placeholder="Desc." value={item.descuento} onChange={(e) => cambiarItem(indice, { descuento: e.target.value })} />
                    <div className="col-span-2 flex items-center justify-end gap-1 text-xs font-semibold sm:col-span-2">
                      <span className="tabular-nums">{totalLinea.toFixed(2)}</span>
                      <button
                        type="button"
                        onClick={() => quitarItem(indice)}
                        aria-label="Quitar ítem"
                        className="rounded p-1 text-[var(--color-on-surface-variant)] hover:text-[var(--color-error)]"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 rounded-lg bg-[var(--color-surface-container-highest)] px-4 py-3 text-sm">
              <div className="flex items-center justify-between font-bold">
                <span>Total</span>
                <span className="tabular-nums">{formatBs(total)}</span>
              </div>
              <p className="mt-1 text-xs text-[var(--color-on-surface-variant)]">{montoEnLetras(total)}</p>
            </div>
          </div>

          <label className="flex items-start gap-2 rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-surface-container-high)] p-3 text-sm">
            <input type="checkbox" className="mt-1" checked={hayDocumentos || (paraAlmacen && !compraId)} disabled={Boolean(compraId) || hayDocumentos} onChange={(e) => setParaAlmacen(e.target.checked)} />
            <span>
              <strong>Es para almacén</strong>
              <span className="block text-xs text-[var(--color-on-surface-variant)]">
                {hayDocumentos
                  ? "Lleva cosas de pedidos locales: almacén registra la llegada de cada una y avisa a quien pidió."
                  : compraId
                  ? "Ya está ligada a un pedido de compra: se recibe por ese pedido."
                  : empresa === "EMUSA"
                    ? "Almacén lo verá y registrará lo que llegue, sin cambiar el stock."
                    : "Aparecerá en Pedidos de compra y Recepción; almacén elige el producto al recibir. No hace falta elegirlo aquí."}
              </span>
            </span>
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClassName}>Informe de uso</label>
              <textarea rows={2} value={informeUso} onChange={(e) => setInformeUso(e.target.value)} className={inputClassName} />
            </div>
            <div>
              <label className={labelClassName}>Observaciones</label>
              <textarea rows={2} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} className={inputClassName} />
            </div>
          </div>

          <div>
            <h3 className="mb-1 text-sm font-bold">Nombres que salen en las firmas</h3>
            <p className="mb-3 text-xs text-[var(--color-on-surface-variant)]">
              Se imprimen en el formulario. La firma en sí se da desde el detalle de la solicitud.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {TIPOS_FIRMA.map((tipo) => (
                <div key={tipo} className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelClassName}>{ETIQUETA_FIRMA[tipo]}</label>
                    <input
                      value={firmas[tipo].nombre}
                      onChange={(e) => setFirmas((actual) => ({ ...actual, [tipo]: { ...actual[tipo], nombre: e.target.value } }))}
                      className={inputClassName}
                      placeholder="Nombre"
                    />
                  </div>
                  <div>
                    <label className={labelClassName}>Cargo</label>
                    <input
                      value={firmas[tipo].cargo}
                      onChange={(e) => setFirmas((actual) => ({ ...actual, [tipo]: { ...actual[tipo], cargo: e.target.value } }))}
                      className={inputClassName}
                      placeholder="Cargo"
                    />
                  </div>
                </div>
              ))}
            </div>
            <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-[var(--color-on-surface-variant)]">
              <input type="checkbox" checked={guardarFirmantes} onChange={(e) => setGuardarFirmantes(e.target.checked)} />
              Usar estos nombres (y “Solicitado por”) como predeterminados para las próximas solicitudes
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} disabled={guardando} className="rounded-lg border border-[var(--color-outline-variant)] px-4 py-2 text-sm font-semibold">
              Cancelar
            </button>
            <button type="button" onClick={abrirVistaPrevia} disabled={guardando} className="rounded-lg border border-[var(--color-primary)]/55 px-4 py-2 text-sm font-semibold text-[var(--color-primary)] transition hover:bg-[var(--color-primary)]/10">
              Vista previa (PDF)
            </button>
            <button type="submit" disabled={guardando} className="rounded-lg bg-[var(--color-primary)] px-5 py-2 text-sm font-semibold text-[var(--color-on-primary)] disabled:opacity-60">
              {guardando ? "Guardando..." : editando ? "Guardar cambios" : "Registrar solicitud"}
            </button>
          </div>
        </form>
      </div>
    </div>
    <VistaPreviaFormularioModal solicitud={borradorVista} esBorrador onClose={() => setBorradorVista(null)} />
    <CreateProveedorModal isOpen={proveedorModalAbierto} onClose={() => setProveedorModalAbierto(false)} onCreated={proveedorCreado} />
    </>
  );
}
