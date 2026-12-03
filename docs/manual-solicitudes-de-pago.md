# Manual de usuario — Solicitudes de pago

**Elaborado por: Ing. Carlos Mario Toro Martinez**  
Empresa Minera MARTE S.R.L. — Sistema Minero Integral

Para qué sirve: registrar los pagos de montos altos que se piden a presidencia, imprimir el formulario con el diseño de siempre, llevar las firmas, saber qué ya se pagó y qué facturas faltan. Hoy es solo para **Marte**.

Dónde está: menú lateral → **Solicitudes de pago** (ruta `/pagos/solicitudes`).

![Pantalla principal de Solicitudes de pago](manual-solicitudes-img/lista.png)
*Figura 1. Pantalla principal: rango de fechas, contadores y lista de solicitudes.*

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
2. **Pedido de compra relacionado** (opcional): escribe para buscar por proveedor, producto o factura. Si lo eliges, se llenan solos el beneficiario y los ítems.
3. **Beneficiario**: es un **proveedor** del sistema. Escribe nombre o NIT y elige de la lista. Si no existe, pulsa **Nuevo** y créalo ahí mismo.


![Elegir el beneficiario entre los proveedores](manual-solicitudes-img/nueva-beneficiario.png)
*Figura 2. Al escribir en Beneficiario aparecen los proveedores; con “Nuevo” se crea uno.*
4. **Banco y Nº de cuenta**: al elegir el proveedor se completan con su última cuenta. Si tiene varias, aparece “Cuentas guardadas de este proveedor”. Si escribes una cuenta nueva, queda guardada para la próxima vez.
5. **Detalle de lo que se paga**: cada línea puede ser:
   - **Almacén**: buscas un producto de los que ya hay en el sistema.
   - **Servicio / otro**: escribes la descripción a mano (servicios, trabajos, cosas que no pasan por almacén).
   
   Indica cantidad, precio unitario y, si hay, descuento. El total y el “SON: … bolivianos” se calculan solos.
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
**Por entregar** → **En ejecución** → **Ejecutado**, con una nota libre (por ejemplo “Ingreso 7 de noviembre” o “Programado para noviembre”).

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
- Se puede **quitar** una firma mientras no esté pagada.
- **Si se edita la solicitud, las firmas de revisión se borran** y hay que firmar otra vez.

### Pagar
Cuando están las firmas, **Marcar como pagada** (fecha de pago y referencia opcional). Se puede deshacer con el permiso de pago.

### Anular
Pide el motivo. La solicitud queda tachada y **no suma a los totales**.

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

## 6. En los pedidos de compra

El detalle de un **pedido de compra** muestra la sección **Solicitudes de pago** con las que están ligadas a ese pedido; al pulsar una se abre directamente.

*(Crear el pedido de compra desde una solicitud y compartir la factura con Almacén está pendiente para una próxima etapa.)*

---

## 7. Preguntas frecuentes

**No veo solicitudes.** Revisa el rango Desde/Hasta (prueba “Este año”) y que no haya filtro de contador activo (pulsa **Todas**).

**Sale “No se pudieron cargar las solicitudes”.** Es un problema de conexión o del servidor. Debajo del mensaje aparece la causa; pulsa **Reintentar**. Si sigue, avisa al administrador con ese texto.

**No me deja guardar: “Elige el beneficiario de la lista de proveedores”.** El beneficiario debe ser un proveedor. Búscalo en la lista o créalo con **Nuevo**.

**No me deja firmar.** O falta una firma anterior en el orden, o tu rol no tiene ese permiso.

**Cambié algo y desaparecieron las firmas.** Es a propósito: al editar hay que volver a revisar y firmar.

**Una solicitud está mal y ya se pagó.** Primero deshaz el pago (permiso “Registrar el pago”) o anúlala con el motivo.

---

*Manual elaborado por Ing. Carlos Mario Toro Martinez.*
