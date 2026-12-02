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

## Versión de 30 s (`capas-30s.html`, `render-30s.js`, cuadros en `fr2/`)
Pedido del dueño: más contexto. 0–3,5 "Nuestra funda tiene 4 capas" · 3,5–7,5 ¿Qué es el matelasé? (rombos brillan) ·
7,5–9 se separan · 9–13,8 capas 1 a 3 · 13,8–17,5 las 3 se juntan y se "sellan por ultrasonido y calor" (brillo) ·
17,5–20,5 la 4ª (tracker común) sube y se une · 20,5–25 "Más que un matelasé común" · 25–30 foto real.

## Versión de 33 s (`capas-33s.html`, la que se usa desde el 02/12)
Igual a la de 30 s, con un gancho de 3 s al principio ("¿Qué hace diferente a nuestra funda?", primer plano de los rombos)
y el cierre "Juntas crean una funda de calidad · Durable, protege tus asientos y es cómoda para tu mascota".
Todo lo de la de 30 s corre 3 s más tarde.

## Versión de 42 s (`capas-42s.html`, la vigente desde el 02/12)
Textos más grandes (carteles 58-74 px), todo lo posterior al gancho 1,3 veces más lento (`LENTO`), y la foto del
shih tzu en la funda (`perro-v.jpg`, armada desde `img/mail-perro.jpg` con fondo desenfocado) detrás del cartel
"Juntas crean una funda de calidad", antes de la foto final de la doble.

## Imágenes del carrusel de la web (`fotos-tela.html`, `fotos-tela.js`, 02/12)
3 cuadradas 1080×1080 (el carrusel `.pg` es 1:1): `?img=1` las 3 capas del matelasé con flechas, `?img=2` matelasé + forro,
`?img=3` tela armada con el resumen (impermeable, acolchada, antidesgarro, con cuerpo). El dueño las sube desde el panel.
