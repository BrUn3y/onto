# Onto — Formulario de entrega del Deskathon

Respuestas en español, listas para copiar. Usa solo los campos que pida el formulario. La sección «Antes de enviar» es para preparar la entrega; no se pega.

## Nombre del proyecto

Onto

## Frase de presentación

Una solicitud, un resumen claro y cotizaciones que sí puedes comparar.

## Descripción del proyecto

Onto ayuda a las personas a convertir una conversación sobre un proyecto para su hogar en un resumen editable: qué necesitan, dónde, para cuándo y con qué presupuesto. Después de revisarlo, deciden qué invitaciones de cotización aprobar. Onto muestra las ofertas lado a lado por precio, plazo, garantía y lo que cada una incluye o deja fuera.

El primer caso es la instalación de paneles solares en viviendas de Guadalajara y Zapopan. En la demo, un proveedor ficticio cotiza **$72,000 MXN** sin incluir el trámite con la Comisión Federal de Electricidad (CFE); otro cotiza **$79,000 MXN** y sí lo incluye. Onto muestra esa diferencia sin decidir por la persona.

En la demo pública, dos proveedores ficticios pueden enviar sus cotizaciones mediante enlaces de invitación separados. La comparación se actualiza al recibirlas. No se necesita cuenta ni código de acceso, y este modo no usa IA en vivo. Onto todavía no busca ni contacta automáticamente a negocios reales.

## Inspiración y problema

Pedir cotizaciones para un proyecto en casa suele significar repetir los mismos detalles a varios proveedores y recibir ofertas difíciles de comparar. La más barata puede dejar fuera un trabajo que habrá que pagar aparte. Creamos Onto para explicar lo que se necesita una sola vez y ver las exclusiones antes de elegir.

## Cómo lo construimos y qué hace la IA

La interfaz se construyó con TypeScript y Vite. FastAPI y SQLite gestionan las invitaciones, la recepción de cotizaciones y la comparación. En una demo separada, protegida con un código de acceso, Gemini en Vertex AI hace preguntas para completar los datos que faltan y redacta un resumen editable. Una herramienta de Google Agent Development Kit (ADK) guarda el proyecto solo al confirmar y conserva los cambios que hizo la persona. Gemini no envía invitaciones ni recibe cotizaciones; de eso se encarga la aplicación.

## Cómo usamos Deska

Usamos Deska para coordinar el desarrollo, el despliegue, las pruebas en navegador y la producción del video. También construimos **Onto — Cotizaciones**, un panel comunitario que funciona sin conexión y compara ofertas solares ficticias. El panel indica cuáles cumplen un requisito, como incluir el trámite con CFE. El panel puede cargarse desde el repositorio. No se ha confirmado su estado de revisión en el Marketplace de Deska. Esta versión no ofrece acciones para otros agentes.

## Qué logramos y cómo lo comprobamos

En una prueba local de punta a punta con Gemini real en Vertex AI, cambiamos el presupuesto de **$85,000 a $82,000 MXN** y verificamos que el monto editado se guardó solo después de confirmar. Dos proveedores ficticios enviaron sus cotizaciones desde pestañas separadas y ambas siguieron visibles después de recargar. También probamos por separado el flujo solar público sin IA. Las pruebas automatizadas de navegador verifican que la foto adjunta se queda en el dispositivo y no se sube a la API.

## Próximos pasos

Llevar el flujo de cotizaciones a más tipos de proyectos, explorar cómo encontrar proveedores y permitir renovar invitaciones vencidas. Cualquier contacto con proveedores reales requeriría la aprobación explícita de la persona.

## Tecnologías utilizadas

TypeScript, Vite, Python, FastAPI, SQLite, Google Agent Development Kit (ADK), Gemini en Vertex AI de Google Cloud, Playwright, GitHub Actions y GitHub Pages.

## Enlaces para probar Onto

| Campo | Valor para pegar |
| --- | --- |
| Repositorio público | https://github.com/BrUn3y/onto |
| Demo pública | https://brun3y.github.io/onto/?demo=connected#demo |
| Video de presentación | https://youtu.be/jvDGS1RnSWY |
| Panel de Deska: instrucciones de instalación (opcional) | https://github.com/BrUn3y/onto#deska-community-panel |

> Abre la demo solar pública. Sigue las preguntas, confirma el resumen y usa los dos enlaces de proveedor para enviar cotizaciones de ejemplo. Revisa cuál incluye el trámite con CFE. No necesitas cuenta ni código de acceso.

## Antes de enviar

- Usa la **demo solar conectada pública** como enlace principal. La demo con Gemini sí requiere código; no lo incluyas en el formulario.
- El video dura **1:50** y se verificó que se reproduce sin iniciar sesión. También está en la [portada de Onto](https://brun3y.github.io/onto/#video).
- Si el formulario pide una ficha pública del panel, no uses las instrucciones de instalación como si fueran la ficha del Marketplace. Confirma el estado en Deska antes de decir que está en revisión o publicado.
- Completa los datos del equipo con los valores del registro. Guarda la versión final en **«Mi equipo»** y comprueba que aparezca el enlace del video. Este documento no envía la entrega.
