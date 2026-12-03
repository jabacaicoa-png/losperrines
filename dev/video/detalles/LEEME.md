# Animación "Cada detalle" (03/12/2026)

Video vertical 1080×1920, 27 s, 30 fps, sin sonido. Hecho con 2 fotos reales de la funda de 1 plaza que mandó el dueño
(`f1.jpg` = vista de frente con el lateral abierto, `f2.jpg` = de costado con la correa al apoyacabezas; derechas y
achicadas a 1620×2880; no están en el repo). Zoom y paneo sobre las fotos con marcas animadas.

Tiempos (para voz o música): 0–3,6 "Cada detalle, pensado para tu perro" · 4,6–7,4 matelasé acolchado (rombos brillan) ·
8,8–11,9 cierres en las esquinas (círculos) · 13,3–16,4 el lateral se abre (flecha) · 17,8–20,9 correas regulables
(foto 2, línea punteada y hebilla) · 22,1–24,6 una plaza protegida, la otra libre (recuadro) · 24,6–27 cierre con logo y web.

Para regenerar: en una carpeta con `detalles.html`, `render.js`, `f1.jpg`, `f2.jpg` y `logo.png`:

    node render.js     # cuadros en fr/
    ffmpeg -framerate 30 -i fr/f%04d.jpg -c:v libx264 -crf 19 -pix_fmt yuv420p detalles-funda.mp4

Las coordenadas de cada detalle están en `K` (cámara) y en `frame()` (marcas), en píxeles de la foto de 1620×2880.
