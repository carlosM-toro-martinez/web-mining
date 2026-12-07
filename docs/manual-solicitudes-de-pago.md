# Manual de usuario — Solicitudes de pago

**Elaborado por: Ing. Carlos Mario Toro Martinez**  
Empresa Minera MARTE S.R.L. — Sistema Minero Integral

Para qué sirve: registrar los pagos de montos altos que se piden a presidencia, imprimir el formulario con el diseño de siempre, llevar las firmas, saber qué ya se pagó y qué facturas faltan. Se usa para **MARTE** y para **EMUSA**.

Dónde está: menú lateral → **Solicitudes de pago** (ruta `/pagos/solicitudes`).

![Pantalla principal de Solicitudes de pago](manual-solicitudes-img/lista.png)
*Figura 1. Pantalla principal: rango de fechas, contadores y lista de solicitudes.*

---

## Elegir la empresa: MARTE o EMUSA

Arriba de la pantalla están los botones **MARTE** y **EMUSA**. Al entrar se ve MARTE. Todo lo que se ve y se hace (lista, contadores, planilla, formularios y solicitudes nuevas) es de la empresa elegida.

- Cada empresa tiene su **propia numeración** por mes y sus propios nombres predeterminados.
- El formulario de EMUSA sale con su logo y **sin bloque de firmas impreso**, salvo que se escriba algún nombre en las firmas. Las firmas dentro del sistema funcionan igual en las dos.
- En Excel, el formulario de EMUSA lleva el nombre de la empresa escrito en lugar del logo.
- Una solicitud no cambia de empresa al editarla. Los permisos son los mismos para las dos.

---

## 1. Quién puede hacer qué

El acceso se da en **Sistema → Roles y permisos → Solicitudes de pago**. Cada acción se asigna por separado:

| Permiso | Qué permite |
|---|---|
| Ver | Entrar al módulo, ver la lista, los contadores y descargar/imprimir |
| Crear | Registrar solicitudes nuevas |
| Editar | Modificar una solicitud, anotar la factura o la entrega |
| Firmar como Revisó | Poner la firma de “Revisó” |
| Firmar el VºBº | Poner la firma de “VºBº” |
| Firmar como Administración | Poner la firma final de Administración |
| Registrar el pago | Marcar como pagada (y deshacerlo) |
| Anular | Anular una solicitud |

El administrador (ADMIN) puede todo. Quien no tenga “Ver” no verá la opción en el menú.

---

## 2. La pantalla principal

- **Desde / Hasta**: rango de fechas que se está viendo. Al entrar muestra todo el año en curso. Atajos: *Este mes, Mes anterior, Últimos 3 meses, Este año*.
- **Buscador**: por beneficiario, Nº de solicitud, número de factura o texto del detalle.
- **Contadores** (se pueden pulsar para filtrar la lista):
  - **Todas**.
  - **Por pedir**: borradores, aún sin pedir a presidencia.
  - **Pedidas · falta pago**: ya firmadas y pedidas, todavía sin pagar.
  - **Pagadas**.
  - **Pagadas sin factura** (en rojo si hay): ya se pagó y falta registrar factura o recibo.
  - **Pagadas por entregar** (en rojo si hay): ya se pagó pero lo comprado aún no llegó o el trabajo no terminó.
- **Tabla**: Nº, fecha, beneficiario y detalle, total, firmas (“2 de 4”), y tres insignias: **Pago**, **Factura** y **Entrega**.
- Botones **Planilla PDF / Planilla Excel**: la planilla de control del rango elegido.

---

## 3. Registrar una solicitud

1. Pulsa **Nueva solicitud**.
2. **Pedido de compra relacionado** (opcional): escribe para buscar por proveedor, producto o factura. Si lo eliges, se llenan solos el beneficiario y los ítems. Con la **X** del campo se quita el pedido y se vacía lo que había llenado.
3. **Beneficiario**: es un **proveedor** del sistema. Escribe nombre o NIT y elige de la lista. Si no existe, pulsa **Nuevo** y créalo ahí mismo.


![Elegir el beneficiario entre los proveedores](manual-solicitudes-img/nueva-beneficiario.png)
*Figura 2. Al escribir en Beneficiario aparecen los proveedores; con “Nuevo” se crea uno.*
4. **Banco y Nº de cuenta**: al elegir el proveedor se completan con su última cuenta. Si tiene varias, aparece “Cuentas guardadas de este proveedor”. Si escribes una cuenta nueva, queda guardada para la próxima vez.
5. **Detalle de lo que se paga**: cada línea puede ser:
   - **Almacén**: buscas un producto de los que ya hay en el sistema.
   - **Servicio / otro**: escribes la descripción a mano (servicios, trabajos, cosas que no pasan por almacén).
   
   Indica cantidad, precio unitario y, si hay, descuento. El total y el “SON: … bolivianos” se calculan solos. La casilla **Ítem** es el número corto de la línea (si se deja vacía, el formulario numera solo). La papelera quita la línea; si es la única, la vacía. El enlace **Vaciar todo el formulario** (solo en solicitudes nuevas) empieza de cero.
6. **Informe de uso**, **Observaciones**, **Cotización** y **Fecha**.
7. **Firmas**: nombre y cargo de quien Elaboró, Revisó, da el VºBº y de la Administración, y el campo **Solicitado por**. Los nombres que usaste la última vez vienen ya puestos. Marca *“Usar estos nombres como predeterminados para las próximas solicitudes”* para guardarlos.
8. **Vista previa (PDF)** para ver cómo saldrá impreso antes de guardar. No guarda nada.
9. **Registrar solicitud**.


![Detalle de lo que se paga y firmas](manual-solicitudes-img/nueva-detalle-firmas.png)
*Figura 3. Detalle de lo que se paga, informe de uso, firmas y botones Vista previa / Registrar.*

El número (Nº) se asigna solo y es correlativo **por mes**: cada mes empieza en 1. Si cambias la fecha a otro mes al editar, toma el siguiente número de ese mes.

---

## 4. El ciclo de una solicitud

Cada solicitud tiene **tres estados independientes**:

### Pago
**Por pedir** → **Pedida · falta pago** → **Pagada** (o **Anulada**).

### Factura
Con factura (se anota el número), con recibo, **sin documento** (cuando no hay y se acepta así) o **falta factura**.

### Entrega
**Por entregar** → **En ejecución** → **Recibido / ejecutado**, con una nota libre (por ejemplo “Ingreso 7 de noviembre” o “Programado para noviembre”).

Abre una solicitud pulsando su fila para ver el detalle y operar.


![Detalle de una solicitud](manual-solicitudes-img/detalle.png)
*Figura 4. Detalle de una solicitud: firmas, pago, factura y entrega.*

### Firmas (en orden estricto)
1. **Elaboró**: queda al crear la solicitud.
2. **Revisó**.
3. **VºBº**.
4. **Administración**.

Reglas:
- No se puede saltar el orden.
- Cada firma tiene su propio permiso: quien revisa no es necesariamente quien da el VºBº.
- Se puede **quitar** una firma mientras no esté pagada ni anulada; al quitarla se quitan también las siguientes.
- **Si se edita la solicitud, las firmas de revisión se borran** y hay que firmar otra vez.

### Pagar
Con las cuatro firmas la solicitud pasa a **Pedida · falta pago**. Después se pulsa **Marcar como pagada** (fecha de pago y referencia opcional). El sistema también permite registrar el pago aunque falten firmas (por ejemplo, si se pagó antes de terminar el papeleo). Se puede deshacer con el permiso de pago.

### Editar
Solo se puede editar una solicitud que **no esté pagada ni anulada**. La factura y la entrega se anotan desde el detalle, sin editar ni perder firmas.

### Anular
Pide el motivo. La solicitud queda tachada y **no suma a los totales**. Su número no se vuelve a usar.

### Eliminar definitivamente (solo administrador)
Para pruebas o cargas equivocadas. En el detalle, abajo: **Eliminar definitivamente** y confirmar. Se borra por completo, sin quedar en la lista ni en la planilla, y **no se puede deshacer**. No modifica el pedido de compra ni el proveedor. Si era la última del mes, su número queda libre para la siguiente; si era una intermedia, queda el hueco y se puede reutilizar escribiendo ese número al crear otra.

---

## 5. Imprimir y exportar

Todo botón de PDF abre primero la **vista previa**, desde ahí se descarga o se imprime.


![Vista previa del formulario](manual-solicitudes-img/vista-previa.png)
*Figura 5. Vista previa: desde aquí se imprime o se descarga el PDF o el Excel.*

- **Formulario de una solicitud**: botón **PDF** de su fila o *Vista previa* dentro del detalle. Sale con el diseño y los colores del formulario original, y se puede bajar también en Excel.
- **Formularios mostrados**: todos los de la lista filtrada, en un solo archivo (PDF o Excel). Las anuladas no se incluyen.
- **Planilla de control**: una fila por solicitud con Nº, fecha, cotización, descripción, nombre, NIT, factura, banco, cuenta, total, observaciones y estado, y el total al final. Si el rango es un mes completo el título dice “MES: OCTUBRE”; si no, “DEL 10/10/2026 AL 20/10/2026”.


![Planilla de control](manual-solicitudes-img/planilla.png)
*Figura 6. Planilla de control del mes.*

---

## 6. Relación con otras pantallas

**Pedidos de compra (Inventario).** El detalle de un pedido muestra la sección **Solicitudes de pago** con las que están ligadas a ese pedido; al pulsar una se abre directamente.

**Proveedores.** El beneficiario sale de la lista de proveedores, y cada proveedor guarda sus cuentas bancarias.

**Facturas SIAT** (menú *Facturas SIAT*). Muestra las facturas electrónicas y anulaciones que llegan por correo, agrupadas por proveedor, con su PDF. Tiene sus propios permisos (ver, leer el correo ahora, ligar y crear proveedores).

**Lo que todavía NO está conectado** (se debe anotar a mano):

- El número de factura de la solicitud no se toma de Facturas SIAT ni del pedido de compra.
- Pagar una solicitud no marca como pagado el pedido de compra.
- La solicitud no genera ni descuenta nada en Caja Chica ni en el banco.
- Crear el pedido de compra desde una solicitud.

---

## 7. Preguntas frecuentes

**No veo solicitudes.** Revisa el rango Desde/Hasta (prueba “Este año”) y que no haya filtro de contador activo (pulsa **Todas**).

**Sale “No se pudieron cargar las solicitudes”.** Es un problema de conexión o del servidor. Debajo del mensaje aparece la causa; pulsa **Reintentar**. Si sigue, avisa al administrador con ese texto.

**No me deja guardar: “Elige el beneficiario de la lista de proveedores”.** El beneficiario debe ser un proveedor. Búscalo en la lista o créalo con **Nuevo**.

**No me deja firmar.** O falta una firma anterior en el orden, o tu rol no tiene ese permiso.

**Cambié algo y desaparecieron las firmas.** Es a propósito: al editar hay que volver a revisar y firmar.

**Una solicitud está mal y ya se pagó.** Primero deshaz el pago (permiso “Registrar el pago”) y luego edítala; o anúlala con el motivo.

---

*Manual elaborado por Ing. Carlos Mario Toro Martinez.*
