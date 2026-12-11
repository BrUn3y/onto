# Onto · Material para el video

Todo lo necesario para revisar el storyboard y preparar la grabación está en esta carpeta.

- [`PITCH-VIDEO.md`](PITCH-VIDEO.md): guion original de aproximadamente 2:00, con descripción en inglés y notas de grabación.
- [`index.html`](index.html): storyboard animado de 1:50, en seis láminas, con voz en off sugerida y notas por escena. La reproducción no incluye audio.
- [`deska.canvas.json`](deska.canvas.json): distribución de las seis láminas y el reproductor en Deska.
- [`assets/`](assets/): logo, foto ilustrativa, tipografías y sus licencias. El reproductor no necesita servicios externos.

## Ver la presentación

Desde la carpeta `video-deck/`, ejecuta:

```sh
python3 -m http.server 4178 --bind 127.0.0.1
```

Abre [el reproductor](http://127.0.0.1:4178/). Pulsa **Reproducir** para avanzar automáticamente, **K** para pausar o continuar, y **F** para entrar al modo presentación. Las flechas **←** y **→** cambian de lámina.

Las cotizaciones y los proveedores que se muestran son ficticios. El storyboard no contacta a nadie ni ejecuta IA en vivo.
