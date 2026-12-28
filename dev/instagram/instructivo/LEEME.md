# Instructivo 3D de colocación (11/12/2026)

Imágenes 1080×1080 paso a paso (three.js r128 en Chromium con swiftshader). Necesita en esta carpeta `three.min.js` (npm pack three@0.128.0, build/three.min.js) y `logo.png`.

`node r.js 1,2` → paso1.png, paso2.png. Versión vigente: `inst3.html` (vista y estilo tipo Petsitter con colores de la web), `node r3.js 1,2,3,4,5`. Los 5 pasos hechos el 11/12; el dueño todavía no está convencido (los revisa juntos).

Comparación canasto / funda común (28/12): `comparacion.html?p=3` (canasto) y `?p=3&comun=1` (sin laterales, gris); recorte 60,40,960,940 → 720 px → `img/comp-*.jpg`.

Video animado (11/12): `vid.html` + `node rv.js` (cuadros en fr/, después `ffmpeg -framerate 30 -i fr/f%04d.jpg -c:v libx264 -crf 20 -pix_fmt yuv420p como-se-coloca.mp4`). 29,5 s vertical, sin sonido. Tarda ~7 min.
