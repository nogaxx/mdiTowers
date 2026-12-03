# Historia de IG: "por fin salió el wrapped"

Video vertical de 1080×1920, 16,5 s, listo para subir como historia: `claude-wrapped-story.mp4`.

## Cambiar la foto del círculo
```
node render.js --photo /ruta/a/tu-foto.jpg
```
Sin `--photo` se usa el emoji 🧑‍💻.

## Cambiar los textos
Editá el bloque `CONFIG` al principio de `story.html` y volvé a correr `node render.js`.
Abriendo `story.html` en el navegador se ve una vista previa en loop.

## Música
Sale sin sonido para que le pongas la canción desde Instagram (sticker de música).
Para ponerle un audio propio: `node render.js --audio cancion.mp3`

Requiere Node, Playwright (Chromium) y ffmpeg.
