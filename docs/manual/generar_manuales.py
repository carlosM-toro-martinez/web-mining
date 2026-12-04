# -*- coding: utf-8 -*-
"""Genera los 3 manuales de usuario del módulo Tareas (HTML). El PDF se obtiene con
`node tests/visual/manual-pdf.mjs`. Las capturas salen de `tests/visual/capturas-manual.mjs`."""
import os

AUTOR = "Ing. Carlos Mario Toro Martinez"
VERSION = "Diciembre de 2026"
AQUI = os.path.dirname(os.path.abspath(__file__))

CSS = """
@page { size: A4; margin: 16mm 14mm 18mm; }
* { box-sizing: border-box; }
body { font-family: "Segoe UI", Arial, sans-serif; color: #1f2937; line-height: 1.55; font-size: 13.5px; max-width: 900px; margin: 0 auto; padding: 24px; }
h2 { font-size: 21px; margin: 30px 0 10px; padding-bottom: 6px; border-bottom: 3px solid #0f7a55; color: #0f3d2e; break-after: avoid; }
h3 { font-size: 16px; margin: 20px 0 6px; color: #115e43; break-after: avoid; }
p, li { margin: 6px 0; }
figure { margin: 12px 0; break-inside: avoid; text-align: center; }
figure img { max-width: 100%; max-height: 175mm; width: auto; height: auto; border: 1px solid #d1d5db; border-radius: 6px; }
figcaption { font-size: 12px; color: #6b7280; font-style: italic; margin-top: 3px; }
.portada { height: 250mm; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; break-after: page; }
.portada .marca { font-size: 15px; letter-spacing: 3px; color: #0f7a55; font-weight: 700; text-transform: uppercase; }
.portada h1 { font-size: 34px; margin: 14px 0 6px; color: #0f3d2e; }
.portada .quien { font-size: 20px; color: #0f7a55; font-weight: 700; }
.portada .para { margin-top: 26px; max-width: 520px; color: #4b5563; font-size: 15px; }
.portada .autor { margin-top: 60px; font-size: 15px; color: #374151; }
.portada .autor b { display: block; font-size: 18px; color: #0f3d2e; margin-top: 2px; }
.portada .ver { margin-top: 18px; color: #6b7280; }
.nota, .aviso { padding: 9px 13px; border-radius: 6px; margin: 10px 0; break-inside: avoid; }
.nota { background: #ecfdf5; border-left: 4px solid #10b981; }
.aviso { background: #fffbeb; border-left: 4px solid #f59e0b; }
table { border-collapse: collapse; width: 100%; margin: 10px 0; break-inside: avoid; }
th, td { border: 1px solid #d1d5db; padding: 6px 9px; text-align: left; vertical-align: top; }
th { background: #f0fdf4; }
code { background: #f3f4f6; padding: 1px 5px; border-radius: 4px; font-size: 12.5px; }
ol.toc { columns: 2; column-gap: 30px; } .toc li { margin: 3px 0; break-inside: avoid; }
ol.pasos { list-style: none; padding-left: 0; counter-reset: paso; }
ol.pasos li { counter-increment: paso; padding-left: 34px; position: relative; break-inside: avoid; }
ol.pasos li::before { content: counter(paso); position: absolute; left: 0; top: 0; width: 24px; height: 24px; border-radius: 50%; background: #0f7a55; color: #fff; text-align: center; font-weight: 700; font-size: 13px; line-height: 24px; }
"""


class Manual:
    def __init__(self, archivo, titulo, quien, para):
        self.archivo, self.titulo, self.quien, self.para = archivo, titulo, quien, para
        self.secciones = []   # (titulo, html)
        self.fig = 0

    def f(self, imagen, texto):
        self.fig += 1
        return (f'<figure><img src="img/{imagen}.png" alt="{texto}">'
                f'<figcaption>Figura {self.fig}. {texto}</figcaption></figure>')

    def sec(self, titulo, html):
        self.secciones.append((titulo, html))

    def html(self):
        toc = "\n".join(f"<li>{t}</li>" for t, _ in self.secciones)
        cuerpo = "\n".join(f"<h2>{i}. {t}</h2>\n{h}" for i, (t, h) in enumerate(self.secciones, 1))
        return f"""<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8">
<title>{self.titulo} · Minera Marte</title>
<style>{CSS}</style></head><body>
<div class="portada">
  <div class="marca">Minera Marte · Sistema minero integral</div>
  <h1>Manual de usuario</h1>
  <div class="quien">{self.titulo}</div>
  <div class="para">{self.para}</div>
  <div class="autor">Elaborado por<b>{AUTOR}</b></div>
  <div class="ver">Módulo Tareas y Parte diario · {VERSION}</div>
</div>
<h2 style="margin-top:0">Contenido</h2>
<ol class="toc">
{toc}
</ol>
{cuerpo}
<p style="margin-top:34px;color:#6b7280;text-align:center">— Fin del manual —<br>Elaborado por {AUTOR}</p>
</body></html>"""

    def guardar(self):
        with open(os.path.join(AQUI, self.archivo), "w", encoding="utf-8") as fh:
            fh.write(self.html())


MENU = ("<p>Todo el módulo está en el menú lateral, en la opción <b>Tareas</b>, que se despliega con: "
        "<b>Mi parte del día</b>, <b>Historial y revisión</b> y <b>Avance de tareas</b>.</p>")

# ════════════════════════════════════════════════════════════════════════════
# MANUAL 1 — TRABAJADOR
# ════════════════════════════════════════════════════════════════════════════
m1 = Manual("manual-1-trabajador.html", "Manual 1 · Trabajador",
            "Personal que llena su parte diario",
            "Para quien crea su parte diario de actividades y espera a que su jefe lo revise. "
            "No tiene personas a su cargo.")

m1.sec("¿Qué es el parte diario y quién eres tú en el sistema?", f"""
<p>El <b>parte diario</b> reemplaza al formulario en papel (INICIO · FINAL · TAREA · %, Sugerencias, Observaciones, Nota
y las casillas <i>Entregado – Por revisar – Revisado</i>). Cada día anotas <b>qué tareas trabajaste, de qué hora a qué hora
y cuánto avanzaste</b>; al terminar lo <b>entregas</b> y tu jefe lo <b>revisa</b>.</p>
<p>Este manual es para ti si <b>llenas tu parte y esperas la revisión</b>. Tú solo ves lo tuyo: tu parte, tus tareas y tu avance.
Quienes están por encima de ti en el organigrama pueden leer tu parte, aprobarlo o devolverlo con un mensaje.</p>
{MENU}
<div class="nota">Todas las personas con usuario tienen acceso al módulo Tareas. Lo que cada una ve más allá de lo suyo
depende de su lugar en el organigrama.</div>""")

m1.sec("Tu día en 5 pasos", """
<ol class="pasos">
  <li>Entra a <b>Tareas → Mi parte del día</b>. Siempre abre en el día de hoy.</li>
  <li>Revisa tus tareas (las que creaste y las que te asignó tu jefe) o agrega nuevas.</li>
  <li>Por cada tarea que trabajaste, anota la hora de <b>Inicio</b> y de <b>Final</b>, qué hiciste y el <b>avance %</b>.</li>
  <li>Escribe, si corresponde, tus <b>Sugerencias</b>, <b>Observaciones</b> y <b>Nota</b>.</li>
  <li>Pulsa <b>Entregar parte</b>. Tu jefe recibe un aviso para revisarlo.</li>
</ol>
<p>Si tu jefe lo devuelve, la campanita te avisa con el motivo: corriges y vuelves a entregar.</p>""")

m1.sec("La pantalla «Mi parte del día»", f"""
{m1.f("t01-mi-parte-del-dia", "Mi parte del día: resumen, actividades, sugerencias y entrega.")}
<ul>
  <li><b>Día:</b> flechas ‹ › y calendario para cambiar de fecha; el botón <i>Hoy</i> te regresa al día actual (hora de Bolivia).</li>
  <li><b>Imprimir, PDF y Excel:</b> sacan tu parte del día en el formato del formulario.</li>
  <li><b>Resumen:</b> avance del día, tareas, listas, abiertas y las <b>horas trabajadas</b>.</li>
  <li><b>Actividades del día:</b> la tabla que llenas (ver sección 5).</li>
  <li><b>Entrega y revisión:</b> al final, el estado de tu parte y los mensajes de tu jefe.</li>
</ul>
<p>El aviso amarillo «tareas sin terminar de días anteriores» te ofrece <b>Traerlas a este día</b> para continuarlas hoy.</p>""")

m1.sec("Crear tareas", f"""
<p>Puedes asignarte tus propias tareas de dos formas:</p>
<ul>
  <li><b>Rápida:</b> escribe el título en la barra «Escribe una tarea y presiona Enter» y pulsa Enter.</li>
  <li><b>Completa:</b> botón <b>Nueva tarea</b>, donde puedes poner descripción, prioridad, fecha de inicio y fecha límite.</li>
</ul>
{m1.f("t02-nueva-tarea", "Ventana «Nueva tarea». Solo el título es obligatorio; no se piden horas.")}
<div class="nota"><b>Tareas de varios días:</b> pon una fecha de inicio y una fecha límite. La tarea aparece en tu parte de cada día
del periodo, con el avance acumulado. <b>Las horas no se ponen en la tarea</b>: se anotan cada día, en la tabla de actividades.</div>
<p>Las tareas que te asigna tu jefe aparecen con «Asignada por …». De ellas solo puedes reportar horas y avance; no puedes cambiarles el título ni borrarlas.</p>""")

m1.sec("Llenar las actividades del día (horas y avance)", f"""
<p>Esta tabla <b>es tu parte</b>: es lo que tu jefe lee. Cada fila es una tarea y se llena allí mismo, sin ventanas; se guarda sola al salir de cada casilla.</p>
{m1.f("t03-actividades-del-dia", "Actividades del día: inicio, final, qué hice y avance.")}
<ol class="pasos">
  <li><b>Inicio y Final:</b> la hora en que empezaste y terminaste de trabajar hoy en esa tarea (por ejemplo 08:00 y 12:30). Verás «4 h hoy».</li>
  <li><b>¿Qué hice hoy en esta tarea?</b> Una frase de lo realizado (opcional, pero muy útil para quien revisa).</li>
  <li><b>Avance:</b> mueve la barra al porcentaje <u>acumulado</u> de la tarea (ayer 70 %, hoy 95 %). Verás «Ayer: 70 %».</li>
  <li>Si la terminaste, marca el <b>círculo</b> de la izquierda (queda al 100 %).</li>
</ol>
<ul>
  <li>Si la hora final es menor que la de inicio, la casilla se marca en rojo y no se guarda.</li>
  <li>Cada día tiene sus propias horas, nota y avance, aunque sea la misma tarea.</li>
  <li>Mientras tu parte no esté <i>Revisado</i> puedes corregir lo que escribiste.</li>
</ul>""")

m1.sec("Sugerencias, observaciones y nota", f"""
{m1.f("t04-sugerencias-observaciones-nota", "Los tres cuadros de texto libre del parte.")}
<ul>
  <li><b>Sugerencias:</b> ideas o mejoras que propones.</li>
  <li><b>Observaciones:</b> novedades, problemas o pendientes del día (por ejemplo, «falla eléctrica de 40 minutos»).</li>
  <li><b>Nota:</b> cualquier aclaración adicional.</li>
</ul>
<p>Escribe y pulsa <b>Guardar</b>. El botón se activa cuando hay cambios sin guardar.</p>""")

m1.sec("Entregar tu parte", f"""
<p>Cuando terminaste la jornada, baja a <b>Entrega y revisión</b> y pulsa <b>Entregar parte</b>. Necesitas tener al menos una tarea ese día.</p>
{m1.f("t05-entrega-borrador", "Tu parte en «Llenando», con el botón Entregar parte. Se indica quién lo revisa.")}
{m1.f("t06-confirmar-entrega", "Confirmación: se avisará a quien revisa tu parte.")}
{m1.f("t07-parte-entregado", "Parte entregado: queda «Por revisar».")}
<p>El estado pasa por tres pasos: <b>Llenando → Entregado (por revisar) → Revisado</b>. Tu jefe recibe un aviso en su campanita.</p>""")

m1.sec("Después de entregar: aprobado o devuelto", f"""
<p>Quien revisa tu parte puede <b>aprobarlo</b> (queda <i>Revisado</i>, con su nombre y un comentario opcional) o <b>devolverlo</b>
para que lo corrijas. Revisa cualquiera de tus superiores en el organigrama, no solo tu jefe directo.</p>
<h3>Si te lo devuelven</h3>
<p>Te llega un aviso en la campanita 🔔 con el motivo. Al pulsarlo se abre tu parte.</p>
{m1.f("t08-campanita-aviso-de-devolucion", "La campanita avisa que te devolvieron el parte y el motivo.")}
{m1.f("t09-parte-devuelto-con-motivo", "En tu parte aparece el recuadro «Tu parte fue devuelto para corregir» con el mensaje.")}
<ol class="pasos">
  <li>Lee el motivo y corrige las tareas, horas o textos que se pidieron.</li>
  <li>Si quieres, <b>responde</b> en el cuadro de mensajes (Enviar, o Ctrl + Enter).</li>
  <li>Pulsa <b>Volver a entregar</b>.</li>
</ol>
{m1.f("t10-respuesta-y-nueva-entrega", "Tu respuesta queda en la conversación y el parte vuelve a «Por revisar».")}
<div class="nota">Los mensajes quedan guardados dentro del parte: tú y tus superiores pueden seguir escribiendo en él.</div>""")

m1.sec("La campanita y su sonido", """
<p>La campanita 🔔 del encabezado muestra cuántos avisos tienes sin leer y se actualiza sola cada 30 segundos. Recibes un aviso cuando:</p>
<ul>
  <li>te <b>devuelven</b> o <b>aprueban</b> tu parte;</li>
  <li>alguien te <b>escribe</b> en tu parte;</li>
  <li>te <b>asignan una tarea</b>.</li>
</ul>
<p>Al pulsar un aviso se abre el parte correspondiente y se marca como leído. También puedes usar <i>Marcar todas como leídas</i>.</p>
<div class="nota"><b>Sonido:</b> si al iniciar sesión o abrir el sistema tienes avisos sin leer, suena una campanita de dos tonos, y también cuando llega uno nuevo.
Algunos navegadores no permiten sonido hasta que toques la página: sonará en tu primer clic. Para silenciarla usa el icono del parlante dentro del panel de la campanita.</div>""")

m1.sec("Tu historial y tu avance", f"""
<h3>Historial</h3>
<p><b>Tareas → Historial y revisión</b> muestra, en una tabla, todos tus partes: fecha, estado (Sin entregar, Por revisar, Devuelto, Revisado), tareas, avance y el último mensaje de quien te revisó. Pulsa una fila para abrir ese día. Los cuadros de arriba (<i>Por revisar, Devueltos, Revisados, Sin entregar</i>) filtran la tabla.</p>
{m1.f("t11-mis-partes", "Historial de tus partes.")}
<h3>Mi avance</h3>
<p><b>Tareas → Avance de tareas</b> muestra tus indicadores y gráficas por periodo (Hoy, Semana, Mes, Mes anterior u otro rango): tareas completadas, en proceso, pendientes, atrasadas y tu cumplimiento. Con <b>PDF</b> y <b>Excel</b> descargas tu informe.</p>
{m1.f("t12-mi-avance", "Tu tablero de avance.")}""")

m1.sec("Preguntas frecuentes", """
<table>
  <tr><th>Situación</th><th>Qué hacer</th></tr>
  <tr><td>No puedo cambiar el título de una tarea.</td><td>Fue asignada por tu jefe: solo puedes reportar horas, avance y lo que hiciste.</td></tr>
  <tr><td>Se puso en rojo la hora.</td><td>La hora final debe ser posterior a la de inicio, ambas del mismo día.</td></tr>
  <tr><td>La tarea de ayer no aparece hoy.</td><td>Si no era de varios días y quedó sin terminar, usa «Traerlas a este día».</td></tr>
  <tr><td>No puedo editar mi parte.</td><td>Ya está <i>Revisado</i>. Pide a quien lo revisó que lo devuelva.</td></tr>
  <tr><td>No me deja entregar.</td><td>Necesitas al menos una tarea en ese día.</td></tr>
  <tr><td>No veo el menú Organigrama ni Áreas.</td><td>Es normal: son para administración.</td></tr>
  <tr><td>Mi parte dice que no tengo jefe asignado.</td><td>Pide al administrador que te ubique en el organigrama.</td></tr>
  <tr><td>La campanita no suena.</td><td>Toca cualquier parte de la página una vez (el navegador lo exige) y revisa que el parlante del panel no esté silenciado.</td></tr>
</table>""")

# ════════════════════════════════════════════════════════════════════════════
# MANUAL 2 — JEFE
# ════════════════════════════════════════════════════════════════════════════
m2 = Manual("manual-2-jefe.html", "Manual 2 · Jefe de área y responsables",
            "Personal con personas a su cargo",
            "Para quien llena su propio parte diario y además revisa los partes de las personas que tiene a cargo.")

m2.sec("Tu doble función", f"""
<p>Si tienes personas a tu cargo en el organigrama (jefe de área, subjefe, supervisor…), en este módulo haces <b>dos cosas distintas</b>:</p>
<table>
  <tr><th>Tu propio parte</th><th>El parte de tu equipo</th></tr>
  <tr><td>Lo llenas como cualquier trabajador: tareas, horas, avance, sugerencias, y lo entregas. Está explicado en el <b>Manual 1 · Trabajador</b>.</td>
      <td>Solo lo <b>lees y revisas</b>: lo apruebas o lo devuelves con un mensaje. <u>No se edita</u>. Además puedes asignar tareas y ver el avance de tu gente.</td></tr>
</table>
{MENU}
<div class="nota"><b>Regla de oro:</b> ves y revisas únicamente a <b>las personas que están debajo de ti</b> en el organigrama, a cualquier nivel
(las de tus subjefes también). Una persona puede tener <b>dos o más jefes</b>; todos ellos la ven y pueden revisar su parte.</div>""")

m2.sec("Quién es tu equipo", """
<ul>
  <li>El organigrama lo arma el administrador: tú ves a quienes <b>cuelgan de ti</b> directa o indirectamente.</li>
  <li>Si una persona no tiene jefe elegido a mano, su jefe es el <b>jefe de su área</b>.</li>
  <li>Las personas con rol <i>Trabajador</i> genérico no se incluyen en el organigrama.</li>
  <li>Si crees que falta alguien en tu equipo, pide al administrador que lo ubique bajo tu cargo.</li>
</ul>""")

m2.sec("Ver el parte de alguien de tu equipo (solo lectura)", f"""
<p>En <b>Tareas → Mi parte del día</b> aparece el selector <b>Trabajador</b> con las personas a tu cargo. Elige una (y el día) para ver su parte.</p>
{m2.f("j01-mi-parte-y-selector-de-trabajador", "Tu parte del día con el selector «Trabajador» de tu equipo.")}
{m2.f("j02-parte-de-un-subordinado", "El parte de una persona de tu equipo: modo solo lectura.")}
<p>El parte se muestra como un conjunto de datos fácil de leer; <u>no hay casillas editables</u>:</p>
{m2.f("j03-actividades-declaradas-solo-lectura", "Actividades declaradas: horario, tarea, qué hizo, avance y estado.")}
<ul>
  <li><b>Horario:</b> de qué hora a qué hora trabajó y cuánto tiempo.</li>
  <li><b>Tarea / Qué hizo:</b> la tarea y lo que escribió de ella ese día.</li>
  <li><b>Avance:</b> el porcentaje y cuánto era antes («Antes: 70 %»).</li>
  <li><b>Estado</b> de la tarea, y abajo sus <b>sugerencias, observaciones y nota</b>.</li>
</ul>
<p>Si algo debe corregirse, no lo cambias tú: lo <b>devuelves con un mensaje</b> y la persona lo corrige.</p>""")

m2.sec("Tu bandeja: Historial y revisión", f"""
<p><b>Tareas → Historial y revisión</b> reúne los partes de tu equipo en una tabla. Tiene dos pestañas: <b>De mi equipo</b> y <b>Mis partes</b>.</p>
{m2.f("j08-historial-y-revision-equipo", "Partes del equipo: estado, tareas, avance, último mensaje y acción.")}
<ul>
  <li><b>Contadores</b> (Por revisar, Devueltos, Revisados, Sin entregar): al pulsar uno, la tabla se filtra; vuelve a pulsarlo para quitar el filtro.</li>
  <li><b>Periodo:</b> esta semana, este mes, mes anterior o últimos 3 meses.</li>
  <li><b>Persona</b> y <b>Buscar</b> por nombre.</li>
  <li>Las filas «Por revisar» tienen el botón naranja <b>Revisar</b>; pulsa cualquier fila para abrir ese parte.</li>
</ul>
{m2.f("j09-bandeja-por-revisar", "Filtrada por «Por revisar»: tu bandeja de trabajo.")}""")

m2.sec("Revisar: aprobar o devolver", f"""
<p>Al abrir un parte entregado, abajo está el cuadro <b>Entrega y revisión</b>, con la conversación y dos botones:</p>
{m2.f("j04-panel-de-revision", "Panel de revisión: mensajes y los botones Devolver para corregir / Aprobar parte.")}
<h3>Aprobar</h3>
<ol class="pasos">
  <li>Lee el parte completo.</li>
  <li>Pulsa <b>Aprobar parte</b>; puedes dejar un comentario opcional.</li>
  <li>El parte queda <i>Revisado</i>, con tu nombre, y la persona recibe un aviso.</li>
</ol>
{m2.f("j10-aprobar-parte", "Ventana para aprobar, con comentario opcional.")}
{m2.f("j11-parte-aprobado", "Parte aprobado: quién lo revisó y cuándo.")}
<h3>Devolver para corregir</h3>
<ol class="pasos">
  <li>Pulsa <b>Devolver para corregir</b>.</li>
  <li>Escribe <b>qué debe corregir</b> (es obligatorio).</li>
  <li>Pulsa <b>Devolver parte</b>: el parte vuelve a borrador y la persona recibe un aviso con tu mensaje.</li>
</ol>
{m2.f("j05-devolver-con-motivo", "Devolver: el motivo es obligatorio.")}
{m2.f("j06-parte-devuelto", "El parte queda devuelto con tu mensaje, esperando que la persona lo corrija y lo vuelva a entregar.")}
<div class="nota">Revisa <b>cualquiera de los superiores</b> de la persona, no solo su jefe directo. También puedes escribir mensajes sueltos en el parte (sin aprobar ni devolver) y la persona los recibe en su campanita.</div>
<div class="aviso">Un parte <b>revisado</b> ya no se modifica, salvo que lo devuelvan.</div>""")

m2.sec("La campanita", f"""
<p>Recibes un aviso cuando alguien de tu equipo <b>entrega su parte</b>, cuando <b>responde</b> a un mensaje tuyo o cuando te <b>asignan</b> una tarea. Al pulsar el aviso se abre el parte.</p>
{m2.f("j07-campanita-parte-entregado", "Aviso: una persona de tu equipo entregó su parte.")}
<p>Si al iniciar sesión tienes avisos sin leer, suena una campanita de dos tonos (se puede silenciar con el icono del parlante del panel).</p>""")

m2.sec("Asignar tareas a tu equipo", """
<ol class="pasos">
  <li>En <b>Mi parte del día</b>, elige a la persona en el selector <b>Trabajador</b>.</li>
  <li>Pulsa <b>Asignarle una tarea</b>.</li>
  <li>Escribe el título (lo único obligatorio), y opcionalmente descripción, prioridad, fecha de inicio y fecha límite (para tareas de varios días).</li>
  <li>Guarda: la persona recibe un aviso y la tarea aparece en su parte, con «Asignada por …».</li>
</ol>
<p>La persona solo puede reportar horas y avance de esa tarea; tú no puedes llenar sus horas: eso lo declara ella.</p>""")

m2.sec("Avance de tu equipo", f"""
<p><b>Tareas → Avance de tareas</b> muestra el tablero de tu equipo: indicadores, distribución por estado y prioridad, evolución diaria y una tabla por persona con tareas asignadas, completadas, % de avance y partes entregados.</p>
{m2.f("j12-avance-del-equipo", "Tablero de avance de tu equipo.")}
<ul>
  <li><b>Periodos:</b> Hoy, Esta semana, Este mes, Mes anterior u Otro período (rango a medida).</li>
  <li><b>Exportar:</b> botones <b>PDF</b> y <b>Excel</b> descargan el informe del periodo.</li>
</ul>""")

m2.sec("Rutina diaria sugerida", """
<ol class="pasos">
  <li>Al iniciar, revisa la campanita (y su sonido te recuerda los avisos pendientes).</li>
  <li>Entra a <b>Historial y revisión → De mi equipo</b> y pulsa el contador <b>Por revisar</b>.</li>
  <li>Abre cada parte, léelo y <b>apruébalo</b> o <b>devuélvelo con un motivo claro</b>.</li>
  <li>Revisa <b>Sin entregar</b> para recordar a quienes olvidaron entregar.</li>
  <li>Completa tu propio parte y entrégalo.</li>
  <li>Una vez a la semana, revisa el <b>Avance de tareas</b> de tu equipo.</li>
</ol>""")

m2.sec("Preguntas frecuentes", """
<table>
  <tr><th>Situación</th><th>Qué hacer</th></tr>
  <tr><td>¿Puedo corregir yo las horas de mi subordinado?</td><td>No. El parte lo llena su dueño; devuélvelo con un mensaje indicando qué corregir.</td></tr>
  <tr><td>No veo a una persona en mi selector.</td><td>No está a tu cargo en el organigrama (o tiene rol Trabajador genérico). Pide al administrador que la ubique.</td></tr>
  <tr><td>Una persona tiene dos jefes, ¿quién la revisa?</td><td>Cualquiera de los dos (y los superiores de ellos). Lo que uno decide se ve para todos en la conversación del parte.</td></tr>
  <tr><td>¿Quién revisa mi parte?</td><td>Tus superiores en el organigrama. Se indica arriba del cuadro «Entrega y revisión».</td></tr>
  <tr><td>Devolví un parte por error.</td><td>Escribe un mensaje en el parte aclarándolo; la persona lo vuelve a entregar y lo apruebas.</td></tr>
  <tr><td>No me aparece el menú Organigrama ni Áreas.</td><td>Son para administración; tú no los necesitas para revisar a tu equipo.</td></tr>
</table>""")

# ════════════════════════════════════════════════════════════════════════════
# MANUAL 3 — DIRECCIÓN
# ════════════════════════════════════════════════════════════════════════════
m3 = Manual("manual-3-direccion.html", "Manual 3 · Dirección y administración",
            "Superintendente y Administrador",
            "Para la dirección: tienen sus propias tareas, nadie revisa su parte, y ven y revisan los partes de todas las áreas. "
            "Incluye la configuración del organigrama, las áreas y los permisos.")

m3.sec("Tu lugar en el sistema", f"""
<p>La dirección (<b>Superintendente</b> y <b>Administrador</b>) ocupa lo más alto del organigrama. Esto significa:</p>
<ul>
  <li><b>Tienes tu propio parte</b> y tus propias tareas, como cualquier persona (ver Manual 1).</li>
  <li><b>Nadie revisa tu parte:</b> no tienes jefe, así que al entregarlo queda registrado y no espera aprobación.</li>
  <li><b>Revisas todo:</b> con el permiso <code>tareas.global</code> ves y revisas los partes de <u>todas las áreas</u> y puedes asignar tareas a cualquier persona.</li>
  <li><b>Configuras la estructura</b> (organigrama, áreas y permisos) si tienes los permisos de administración.</li>
</ul>
{MENU}
<table>
  <tr><th>Rol</th><th>Qué recibe por defecto</th></tr>
  <tr><td><b>ADMIN</b></td><td>Todo: revisar todas las áreas, Organigrama, Áreas de trabajo y permisos.</td></tr>
  <tr><td><b>Superintendente</b> y <b>Administrador</b></td><td>Ver y asignar en todas las áreas (<code>tareas.global</code>). El Organigrama y las Áreas son solo del rol ADMIN, hasta que se los den.</td></tr>
  <tr><td>Demás roles</td><td>Ven lo suyo y lo de las personas que tengan a cargo en el organigrama.</td></tr>
</table>""")

m3.sec("Tu propio parte (sin revisor)", f"""
{m3.f("d01-mi-parte-direccion", "Mi parte del día de la dirección.")}
<p>Se llena igual que el de cualquier persona: tareas, horas de inicio y final, qué hiciste, avance y sugerencias/observaciones. Al final, en <b>Entrega y revisión</b> se indica que no tienes jefe asignado.</p>
{m3.f("d02-direccion-sin-revisor", "Sin jefe asignado: el parte queda registrado y no espera revisión.")}""")

m3.sec("Revisar los partes de todas las áreas", f"""
<p><b>Tareas → Historial y revisión</b> abre en la pestaña <b>De mi equipo</b>, que para la dirección incluye <b>a todas las personas</b> de todas las áreas.</p>
{m3.f("d03-historial-y-revision-todos", "Partes de todas las áreas, con contadores y filtros.")}
<ul>
  <li><b>Contadores</b> (Por revisar, Devueltos, Revisados, Sin entregar) para filtrar.</li>
  <li><b>Periodo</b>, <b>Persona</b> (cualquiera) y <b>Buscar</b> por nombre.</li>
  <li>Pulsa una fila para abrir el parte; las «Por revisar» tienen el botón <b>Revisar</b>.</li>
</ul>
{m3.f("d04-por-revisar-de-todas-las-areas", "Bandeja «Por revisar» con partes de varias áreas.")}
<h3>Cómo se revisa un parte</h3>
<p>El parte de otra persona se muestra siempre en <b>solo lectura</b>: tabla clara con horario, tarea, qué hizo, avance y estado, más sugerencias, observaciones y nota. Abajo, en <b>Entrega y revisión</b>:</p>
<ul>
  <li><b>Aprobar parte</b> (con comentario opcional): queda <i>Revisado</i> con tu nombre.</li>
  <li><b>Devolver para corregir</b>: el motivo es obligatorio; la persona recibe un aviso con tu mensaje y el parte vuelve a borrador.</li>
  <li>También puedes escribir mensajes sueltos en la conversación del parte.</li>
</ul>
{m3.f("d07-parte-de-cualquier-persona", "El parte de cualquier persona, visto por la dirección (solo lectura).")}
<div class="nota">Aunque la dirección pueda revisar todo, lo normal es que cada parte lo revise su jefe directo. Interviene la dirección cuando hace falta supervisar, o cuando una persona no tiene jefe asignado.</div>""")

m3.sec("Asignar tareas a cualquier persona", """
<p>Desde el parte de cualquier persona, el botón <b>Asignarle una tarea</b> abre la ventana de nueva tarea (título obligatorio; descripción, prioridad, fecha de inicio y fecha límite opcionales). La persona recibe un aviso en su campanita y la tarea aparece en su parte con «Asignada por …».</p>
<p>La dirección no llena las horas ni el avance de las tareas de otros: eso lo declara cada persona. Si algo debe corregirse, se devuelve el parte con un mensaje.</p>""")

m3.sec("Avance global de la empresa", f"""
<p><b>Tareas → Avance de tareas</b> muestra el tablero de todas las áreas: indicadores, distribución por estado y prioridad, evolución, comparación por área y por persona.</p>
{m3.f("d05-avance-global", "Avance global de todas las áreas.")}
<ul>
  <li><b>Filtro por área</b> y por persona para enfocarse.</li>
  <li><b>Periodos:</b> Hoy, Esta semana, Este mes, Mes anterior u Otro período.</li>
  <li><b>PDF y Excel:</b> descargan el informe del periodo para reuniones y archivo.</li>
</ul>
{m3.f("d06-avance-filtrado-por-area", "Avance filtrado por área.")}""")

m3.sec("Organigrama: quién responde a quién", f"""
<p><b>Tareas → Organigrama</b> (permiso <code>tareas.organigrama</code>; por defecto solo ADMIN). De esta estructura depende <b>quién ve y revisa a quién</b>.</p>
{m3.f("d08-organigrama", "Organigrama: Dirección → jefe de área → subjefes → personal.")}
<ul>
  <li>Arriba está la <b>Dirección</b>; debajo, cada <b>área</b> con su jefe (el jefe de área no tiene superior).</li>
  <li>Bajo el jefe pueden colgar subjefes y personal, en tantos niveles como se necesite.</li>
  <li>Una persona puede tener <b>dos o más jefes</b> y aparece bajo cada uno.</li>
  <li>Las personas con rol <i>Trabajador</i> genérico no aparecen.</li>
</ul>
<h3>Poner personas a cargo de alguien</h3>
<ol class="pasos">
  <li>Ubica a la persona que será jefe y pulsa el botón <b>+</b> junto a su nombre.</li>
  <li>Elige a las personas que quedarán a su cargo y confirma.</li>
  <li>Desde ese momento el jefe ve su parte, su avance y puede asignarle tareas y revisarla.</li>
</ol>
{m3.f("d09-organigrama-agregar-a-cargo", "Selector para agregar personas a cargo de un jefe.")}
<ul>
  <li>Para <b>quitar</b> un vínculo, usa la <b>×</b> sobre esa persona dentro de ese jefe. No se borran sus tareas ni partes.</li>
  <li>No se permiten <b>ciclos</b> (A jefe de B y B jefe de A).</li>
  <li>Si una persona no tiene jefe elegido, su jefe es el <b>jefe de su área</b>.</li>
</ul>""")

m3.sec("Áreas de trabajo", f"""
<p><b>Tareas → Áreas de trabajo</b> (permiso <code>tareas.areas</code> · gestionar). Las áreas iniciales son Administrativa, Minera, Geología y Almacenes.</p>
{m3.f("d10-areas-de-trabajo", "Gestión de áreas: jefe y miembros de cada una.")}
<ul>
  <li><b>Crear, renombrar y desactivar</b> áreas.</li>
  <li><b>Jefe de área:</b> ve y revisa a todos los miembros del área que no tengan otro jefe elegido en el organigrama.</li>
  <li><b>Miembros:</b> las personas del área; una persona pertenece a una sola área.</li>
</ul>""")

m3.sec("Permisos en «Roles y permisos»", f"""
<p>Los permisos del módulo se administran en <b>Sistema → Roles y permisos</b>: elige el rol y, en el módulo <b>Tareas</b>, marca lo que corresponda.</p>
{m3.f("d11-roles-y-permisos", "Roles y permisos. El módulo Tareas aparece en la lista de cada rol.")}
<table>
  <tr><th>Permiso</th><th>Efecto</th><th>Por defecto</th></tr>
  <tr><td><code>tareas.global · ver</code></td><td>Ve y revisa los partes y el avance de todas las áreas.</td><td>ADMIN, Superintendente, Administrador</td></tr>
  <tr><td><code>tareas.global · asignar</code></td><td>Puede asignar tareas a cualquier persona.</td><td>ADMIN, Superintendente, Administrador</td></tr>
  <tr><td><code>tareas.organigrama · ver</code></td><td>Ve la página Organigrama.</td><td>Solo ADMIN</td></tr>
  <tr><td><code>tareas.areas · gestionar</code></td><td>Crea y edita áreas, jefes, miembros y líneas de mando.</td><td>Solo ADMIN</td></tr>
</table>
<div class="aviso">Todas las personas con usuario tienen acceso al módulo (su parte, su historial y su avance). Los permisos de arriba solo amplían lo que ven de <i>otros</i>. Los jefes no necesitan ningún permiso para ver y revisar a su equipo: eso lo da el organigrama.</div>""")

m3.sec("Puesta en marcha recomendada", """
<ol class="pasos">
  <li><b>Áreas:</b> revisa en <i>Áreas de trabajo</i> que existan Administrativa, Minera, Geología y Almacenes, y elige el <b>jefe</b> de cada una.</li>
  <li><b>Miembros:</b> asigna a cada persona a su área.</li>
  <li><b>Organigrama:</b> dentro de cada área, cuelga al personal de su jefe o subjefe; usa varios jefes cuando corresponda.</li>
  <li><b>Verificación:</b> entra con un usuario de prueba de cada nivel y comprueba que cada jefe ve solo a su gente.</li>
  <li><b>Permisos:</b> si otro rol (por ejemplo, un gerente) debe ver todo, dale <code>tareas.global</code>.</li>
  <li><b>Comunicación:</b> reparte el Manual 1 al personal y el Manual 2 a los jefes.</li>
</ol>""")

m3.sec("Datos de demostración para capacitar", """
<p>Para practicar sin tocar datos reales existe una carga de <b>datos ficticios</b> (noviembre y diciembre de 2026): 11 usuarios con jerarquías de varios niveles, personas con dos jefes, más de 500 tareas, reportes diarios, mensajes de revisión y avisos.</p>
<table>
  <tr><th>Usuario</th><th>Rol demo</th><th>Posición</th></tr>
  <tr><td>demo.admin@demo.marte.local</td><td>Administrador del sistema</td><td>Ve y configura todo</td></tr>
  <tr><td>demo.super@demo.marte.local</td><td>Superintendente</td><td>Dirección: revisa todas las áreas</td></tr>
  <tr><td>demo.marcos@demo.marte.local</td><td>Seguridad</td><td>Jefe del área Minera</td></tr>
  <tr><td>demo.elena@demo.marte.local</td><td>Seguridad</td><td>Subjefa (reporta a Marcos)</td></tr>
  <tr><td>demo.luis@demo.marte.local</td><td>Seguridad</td><td>Trabajador con dos jefes: Elena y Marcos</td></tr>
  <tr><td>demo.pablo@demo.marte.local</td><td>Seguridad</td><td>Dos jefes: Elena y Tomás (cruza áreas)</td></tr>
  <tr><td>demo.rosa@demo.marte.local</td><td>Medioambiente</td><td>Reporta a Elena</td></tr>
  <tr><td>demo.andrea@demo.marte.local</td><td>Geólogo admin</td><td>Jefa del área Geología</td></tr>
  <tr><td>demo.tomas@demo.marte.local</td><td>Geólogo</td><td>Subjefe (reporta a Andrea)</td></tr>
  <tr><td>demo.carla@demo.marte.local</td><td>Geólogo</td><td>Reporta a Tomás</td></tr>
  <tr><td>demo.ivan@demo.marte.local</td><td>Geólogo</td><td>Dos jefes: Tomás y Andrea</td></tr>
</table>
<p>Contraseña de todos: <code>Demo1234!</code><br>
Cargar (carpeta <code>api-marte</code>): <code>npx tsx src/seedTareasDemo.ts</code> · Eliminar toda la demostración: <code>npx tsx src/seedTareasDemo.ts --limpiar</code></p>
<div class="aviso">Solo para ambientes de prueba/capacitación. <b>No ejecutar en producción.</b> La demostración usa temporalmente las áreas Minera y Geología (les asigna jefes demo); al limpiar, esos jefes se quitan y deben volver a definirse.</div>""")

m3.sec("Preguntas frecuentes", """
<table>
  <tr><th>Situación</th><th>Qué hacer</th></tr>
  <tr><td>Un jefe dice que no ve a una persona.</td><td>Revisa el Organigrama: esa persona debe colgar de él (directa o indirectamente) o ser miembro del área que él jefatura sin otro jefe elegido.</td></tr>
  <tr><td>Alguien no aparece en el organigrama.</td><td>Tiene rol Trabajador genérico o está inactivo.</td></tr>
  <tr><td>Quiero que un gerente vea todo sin asignar.</td><td>Dale solo <code>tareas.global · ver</code> en Roles y permisos.</td></tr>
  <tr><td>Quiero quitar el acceso global al Administrador.</td><td>En Roles y permisos, desmarca <code>tareas.global</code> en ese rol: pasará a ver solo a quienes tenga a cargo.</td></tr>
  <tr><td>Un parte no tiene quién lo revise.</td><td>La persona no tiene jefe ni área con jefe: ubícala en el Organigrama o define el jefe de su área.</td></tr>
  <tr><td>Error 500 o pantalla en blanco tras una actualización.</td><td>Reiniciar el servidor para cargar la versión nueva. Avisar a sistemas.</td></tr>
</table>""")

for m in (m1, m2, m3):
    m.guardar()
print("Manuales generados:", m1.archivo, m2.archivo, m3.archivo)
