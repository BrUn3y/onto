# Rúbrica de evaluación del Deskathon — Onto

**100 puntos base + hasta 10 puntos extra por integración con Deska.** Los criterios y requisitos de entrega se resumen a partir de las cuatro diapositivas compartidas. La revisión de Onto al final es interna; no es una calificación del jurado.

## Objetivo del reto

Construir un producto que una persona común pueda usar y en el que uno o varios agentes de IA hagan un trabajo completo por ella, no solo respondan a un mensaje.

## Cómo califica el jurado

| Criterio | Puntos | Qué evalúa |
| --- | ---: | --- |
| Resultado de punta a punta | 30 | La persona pide algo y recibe el resultado terminado. |
| Los agentes hacen el trabajo | 25 | Los agentes deciden y actúan mediante herramientas, archivos o APIs. |
| Para el consumidor | 20 | Una persona que no programa podría usar el producto. |
| Originalidad | 15 | Hay una propuesta distinta: no es «otro chat». |
| Video y descripción | 10 | En dos minutos se entiende qué es el producto y cómo funciona. |
| **Total base** | **100** | **El extra de Deska se suma por separado.** |

### Puntos extra: integración con Deska

- **+7 puntos:** el producto funciona como *community panel* dentro de Deska.
- **+3 puntos adicionales:** otros agentes pueden usar las acciones del panel.
- **0 puntos:** usar Deska solo para programar no da puntos extra.
- Para acreditar la integración, hay que **mostrar el panel en el video y explicar cómo instalarlo**. El máximo posible con el extra es **110 puntos**.

## Requisitos de entrega

La entrega se sube desde **«Mi equipo»** en la página del evento. Cuenta la **última versión guardada**. La diapositiva indica como cierre el **sábado 12 a las 12:00 p. m. (mediodía)**; no muestra zona horaria.

| Elemento | Requisito |
| --- | --- |
| Repositorio | Público, en GitHub o GitLab. |
| Video | Hasta **2 minutos**, en YouTube, Loom, Drive o Vimeo. Debe poder verse **sin cuenta**. |
| Descripción | Explicar qué resuelve, cómo se usa y qué hacen los agentes. |
| Enlace para probar el producto | Opcional. |
| Panel de Deska | Opcional; permite aspirar a los puntos extra. |

## Avance de Onto · 11 de diciembre de 2026

**Autoevaluación provisional: 85/100 puntos base. Bono de Deska: pendiente (hasta +10).** La estimación sube de **82 a 85** porque el video de entrega ya está en YouTube y se pudo reproducir sin iniciar sesión. No es una nota oficial ni confirma el envío del formulario.

| Criterio | Estimación | Estado y evidencia |
| --- | ---: | --- |
| Resultado de punta a punta | **28/30** | **Verificado en la demo pública.** En la [demo solar conectada](https://brun3y.github.io/onto/?demo=connected#demo) se comprobó en móvil y escritorio que el proyecto solo se guarda al confirmar, dos proveedores ficticios cotizan desde sesiones separadas y las cotizaciones siguen visibles al recargar. Este modo no usa IA. |
| Los agentes hacen el trabajo | **20/25** | **Verificado parcialmente.** Gemini real funciona en local y Vertex AI respondió desde Cloud Run, pero falta la prueba completa desde GitHub Pages con la demo protegida. La prueba pendiente debe cambiar el presupuesto de **$85,000 a $82,000 MXN** y verificar que ADK ejecuta `save_confirmed_brief` solo al confirmar y guarda el valor aprobado. Las invitaciones y la comparación las maneja la aplicación, no el agente. |
| Para el consumidor | **16/20** | **Verificado técnicamente; falta prueba con una persona no técnica.** La demo guiada funciona sin cuenta y la conectada permite completar el caso solar sin código. Falta observar si una persona que no programa puede confirmar el proyecto y explicar, sin ayuda, cuál oferta incluye el trámite con CFE. |
| Originalidad | **12/15** | **Demostrable.** Solar Loma cobra **$72,000 MXN** y no incluye el trámite con CFE; Voltio Verde cobra **$79,000 MXN** y sí lo incluye. Onto muestra qué cambia por **$7,000 MXN**, en vez de ordenar únicamente por precio. |
| Video y descripción | **9/10** | **Video listo y descripción preparada.** La [presentación de entrega en YouTube](https://youtu.be/jvDGS1RnSWY) dura **1:50**, debajo del límite de **2:00**, y se verificó la reproducción sin iniciar sesión. Para reforzar la evidencia, mostrar la acción real de Gemini/ADK o distinguir claramente en la descripción lo que ya hace la demo de la búsqueda y el contacto automatizado con proveedores reales, que no están activos. |
| Extra de Deska | **Pendiente (hasta +10)** | **No confirmado.** El panel de cotizaciones de Onto se puede cargar desde el repositorio; no se ha confirmado su estado en el Marketplace. Para el bono del Deskathon, hay que mostrar que funciona dentro de Deska y explicar cómo instalarlo (**+7**), y demostrar que otro agente puede usar sus acciones para aspirar a los **+3** adicionales. La revisión del panel no confirma por sí sola que el jurado haya otorgado puntos. |

### Estado de la entrega

| Elemento | Estado |
| --- | --- |
| Repositorio público | **Listo.** [Consulta las verificaciones de `main` y el despliegue de GitHub Pages](https://github.com/BrUn3y/onto/actions?query=branch%3Amain). |
| Enlace de prueba | **Listo.** Compartir la demo solar pública, que no pide código. |
| Descripción | **Lista para copiar.** Distingue lo que hace Gemini de lo que hace la aplicación. |
| Video | **Listo.** [Enlace de YouTube](https://youtu.be/jvDGS1RnSWY) verificado sin cuenta. |
| Panel de Deska | **Disponible para instalación local.** El estado en el Marketplace no se ha confirmado y es independiente del envío en «Mi equipo». |
| Envío en «Mi equipo» | **No confirmado.** Falta guardar el enlace del video con la entrega final y verificar que quedó registrada. |

**Prioridad:** confirmar el envío en «Mi equipo». En paralelo, completar la prueba de Gemini desde Pages. El panel es opcional: no debe retrasar la entrega.

[Repositorio público de Onto](https://github.com/BrUn3y/onto) · [Diagrama de arquitectura](https://github.com/BrUn3y/onto/blob/main/README.md#architecture)
