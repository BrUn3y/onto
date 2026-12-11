# Pitch del video (≈ 2:00)

Borrador. Sin commit. Narración en español; descripción y subtítulos en inglés.

## Guion

**0:00–0:15 · Problema**
> "Reformar la casa o instalar paneles solares significa escribir a varios proveedores, recibir cotizaciones que no son comparables y descubrir después qué no incluían. En este ejemplo, la más barata cuesta MX$72,000 y deja fuera los trámites con la compañía eléctrica."

*En pantalla: la comparación de muestra, con la etiqueta "Sample".*

**0:15–0:35 · Qué es Onto**
> "Onto convierte una conversación en un brief de proyecto, busca proveedores de tu zona y te muestra qué incluye cada oferta. Tú decides a quién contactar y qué aceptar."

**0:35–1:05 · Demo**
> "Pido el ejemplo de solar. Onto confirma zona, tiempos y presupuesto. Al terminar, muestro proveedores de muestra y la comparación."

*En pantalla: "Try the solar example", zona Zapopan, "Within a month", "Up to MX$85,000". Pulsar "Show sample providers" y luego "Compare sample quotes". Señalar "utility paperwork excluded".*

**1:05–1:30 · Lo que está construido y lo que sigue**
> "Esta versión es una vista previa con respuestas programadas y datos ficticios; no contacta a nadie. Lo que sigue es la capa de agentes con Google ADK y Gemini en Vertex AI: guardar el brief, buscar proveedores, registrar invitaciones aprobadas por el cliente y comparar cotizaciones recibidas."

*En pantalla: la vista previa, después el diagrama de arquitectura marcado como plan.*

> Nota: este bloque solo debe decir "funciona" si una herramienta de ADK está conectada y hace una llamada real antes de grabar. Si no, mantenlo como plan.

**1:30–1:45 · Para quién**
> "Está pensado para quien no programa. Los proveedores registrados reciben un enlace para cotizar sin crear cuenta."

*Solo decir esto si ya existe el flujo de enlace; si no, quitar la última frase.*

**1:45–2:00 · Cierre**
> "Onto: una solicitud, proveedores de tu zona y ofertas comparables con lo que incluyen. Enlace de la demo y del repositorio en la descripción."

*En pantalla: el enlace de Pages y el repo público, solo cuando existan.*

## Descripción en inglés

> Onto turns a home-project request into a clear brief and lets the customer compare quotes side by side, including what each offer leaves out. The first use case is residential solar in Guadalajara and Zapopan. The current preview is scripted: its providers and quotes are fictional, and nothing is sent to anyone. The planned agent layer (Google ADK with Gemini on Vertex AI) will save briefs, search providers, record customer-approved invitations, and compare submitted quotes. The customer makes every decision.

## No decir en el video

- "IA en vivo" o "Gemini responde" mientras la demo sea programada.
- Que se contactó a proveedores reales. Los de la demo son ficticios.
- Que la integración con Deska está hecha. Es opcional y no hay código para ello.
- Que el enlace de la demo funciona antes de que Pages esté activo y el PR #1 fusionado.

## Pendientes antes de grabar

- Fusionar PR #1 (`ci/github-actions-pages`) en `BrUn3y/onto`.
- Activar GitHub Pages con fuente **GitHub Actions**.
- Decidir si se conecta una herramienta de ADK real antes del sábado 12, a mediodía.
