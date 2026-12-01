# Animación 3D de las capas de la funda (01/12/2026)

Video vertical 1080×1920, 15 s, sin sonido (el dueño graba la voz encima).
Capas (de afuera hacia adentro): tracker impermeable, guata, fresalina, tracker común.
Se separan, se muestra cada una con su nombre, se juntan y termina con la foto real de la doble.

Para regenerar: en una carpeta con `capas.html`, `render.js`, `three.min.js` (npm `three@0.160.0`, `build/three.min.js`),
`logo.png` y `funda-v.jpg` (foto real vertical, 1215×2160; no está en el repo):

    node render.js        # cuadros en fr/
    ffmpeg -framerate 30 -i fr/f%04d.jpg -c:v libx264 -crf 18 -pix_fmt yuv420p capas-funda.mp4

Tiempos para la voz: 0–3 título · 3–4,7 tracker impermeable · 4,7–6,4 guata · 6,4–8,1 fresalina ·
8,1–9,8 tracker común · 9,8–11,3 se juntan · 11,3–15 foto real.
