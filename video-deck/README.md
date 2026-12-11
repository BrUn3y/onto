# Onto · Material para el video

Todo lo necesario para revisar el storyboard y preparar la grabación está en esta carpeta.

- [`PITCH-VIDEO.md`](PITCH-VIDEO.md): guion original de aproximadamente 2:00, con descripción en inglés y notas de grabación.
- [`export/onto-presentacion.mp4`](export/onto-presentacion.mp4): video de presentación de 1:50, Full HD, con narración y QR final. Los dos clips del reproductor son material de apoyo y no interrumpen el video principal.
- [`export/onto-reel.mp4`](export/onto-reel.mp4): versión vertical de 37.7 s (1080 × 1920) para Reels y Shorts, con subtítulos integrados, narración en español de México y QR final.
- [`index.html`](index.html): storyboard animado de 1:50, en seis láminas, con narración en español de México y notas por escena. Puedes [descargar la pista de voz](assets/onto-narracion-es-mx.mp3?v=3) por separado para editar el video. La voz sintética se generó por escena con Gemini TTS (Sulafat, `es-MX`); el reproductor usa el MP3 local y no llama al servicio.
- [`deska.canvas.json`](deska.canvas.json): distribución de las seis láminas y el reproductor en Deska.
- [`assets/`](assets/): logo, foto ilustrativa, tipografías y sus licencias, el QR del cierre y los dos clips con subtítulos. El reproductor no necesita servicios externos.

## Ver la presentación

Desde la carpeta `video-deck/`, ejecuta:

```sh
python3 -m http.server 4178 --bind 127.0.0.1
```

Abre [el reproductor](http://127.0.0.1:4178/). Pulsa **Reproducir con voz** para avanzar automáticamente con la narración, **K** para pausar o continuar, **M** para silenciar o reactivar la voz, y **F** para entrar al modo presentación. Las flechas **←** y **→** cambian de lámina.

En **Clips opcionales** hay dos grabaciones con narración y subtítulos en español de México. Si las láminas están avanzando, tanto las animaciones como la narración se quedan en pausa al abrir cualquiera de los clips. Al cerrarlo puedes retomarlas con **Continuar**.

- **Ver demo grabada** ([MP4](assets/onto-e2e.mp4) · [subtítulos](assets/onto-e2e.es.vtt), 1:11): ejecución de Gemini en Vertex AI y guardado del resumen con ADK tras la confirmación.
- **Ver prueba con imagen** ([MP4](assets/onto-e2e-foto.mp4) · [subtítulos](assets/onto-e2e-foto.es.vtt), 0:53): flujo local conectado sin IA (FastAPI y SQLite temporal). El adjunto solo se ve en el chat del cliente; nunca se envía al servidor ni se comparte con los proveedores. Al recargar, el resumen y las dos cotizaciones permanecen, pero la imagen desaparece.

El video presenta la propuesta de Onto: el cliente describe el proyecto y elige; el agente busca proveedores, revisa su información, les pide cotizaciones y organiza las ofertas. La búsqueda y el contacto con negocios reales no se muestran como funciones activas: las láminas no ejecutan IA en vivo y los proveedores y cotizaciones de la demo son ficticios.

## Volver a exportar el MP4

Con las dependencias del proyecto instaladas, Chromium de Playwright y FFmpeg disponible, ejecuta desde la raíz del repositorio con el servidor local en marcha:

```sh
node video-deck/render-video.mjs http://127.0.0.1:4178/
node video-deck/render-reel.mjs http://127.0.0.1:4178/
```

Esa URL sirve cuando el servidor se inició desde `video-deck/` como arriba. Si lo iniciaste desde la raíz del repositorio, usa `http://127.0.0.1:4178/video-deck/`.

El reel usa [`reel.html`](reel.html), [`reel.css`](reel.css), [`reel-script.json`](reel-script.json) y la [pista de voz local](assets/onto-reel-voz-es-mx.mp3). Si editas el guion o los tiempos de los subtítulos, actualiza también la voz para mantenerlos sincronizados.
