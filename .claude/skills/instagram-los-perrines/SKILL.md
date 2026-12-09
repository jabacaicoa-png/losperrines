---
name: instagram-los-perrines
description: Reglas de marca y armado de contenido de Los Perrines para Instagram, Facebook, estados de WhatsApp y Marketplace. Usala SIEMPRE que el dueño pida una placa, historia, publicación, reel, texto para publicar, hashtags, calendario de contenido, o programar/publicar algo en redes (incluido Metricool).
---

# Instagram y redes de Los Perrines

El dueño no es programador: hablale en rioplatense, simple. Antes de entregar, revisá esta lista. **Repo público: no escribas costos, márgenes ni datos de clientes en ningún archivo.**

## 1. Antes de hacer nada: datos vigentes
- **Precios y promo: nunca de memoria.** Leelos de la planilla del sistema (Google Sheets, hoja **Config**): `precio_tarjeta`, `precio_transferencia` (doble), `precio2_tarjeta`, `precio2_transferencia` (1 plaza), `cuotas_max`, y si hay promo activa `promo_texto`, `promo_codigo`, `promo_desde`, `promo_hasta`. Cuotas = precio tarjeta ÷ cuotas_max.
- Si la promo **no está activa en la web**, no publiques precios de promo: el precio de la placa tiene que coincidir con el de la web el mismo día.
- **Tachar solo precios reales** (el de la web de ese momento).
- Códigos: los vigentes están en la hoja **Cupones**. Nunca publiques comisiones ni códigos de vendedores.

## 2. Fotos
- **Solo fotos reales** de las fundas. Las de la web están en la hoja **Media** (`drive_id`, `destino` doble/individual/portada, `principal`). Bajalas con el conector de Drive (`download_file_content`): el archivo queda en la carpeta `tool-results` de la sesión.
- Nunca usar los archivos "Gemini_Generated_Image" (IA) ni fotos de otras marcas.
- Si una pieza usa video o imagen hecha con IA, avisale que en Instagram tiene que marcar **"Información de IA"**, y que **no se usa para anuncios pagos** (riesgo de "información engañosa").
- Las fotos de la 1 plaza no sirven para vender la doble: decir "disponible en 1 y 2 plazas" o usar fotos de la doble.

## 3. Diseño
- Colores: fondo oscuro **#1f2310**, oliva **#4b5320**, amarillo **#D9E15A** (acentos y precios chicos), texto **#fff / #e9ecd8**.
- Letra **Inter** (instalada en el sistema; títulos 800-900, textos 600).
- Logo: `logo.png` del repo, redondo, abajo junto a `losperrines.com.ar`.
- Tamaños: **historia y estado de WhatsApp 1080×1920**, **publicación 1080×1350** (4:5), **Marketplace 1080×1080**.
- Plantillas listas en `dev/instagram/plantillas/` (`estado`, `historia`, `post`, `mkp`). Copiá la carpeta al scratchpad, poné `foto.jpg` y `logo.png`, editá textos y corré `node render.js <plantilla.html> <salida.jpg>`. Mirá el resultado (que el texto no tape la cara del perro ni se encime) antes de mandarlo con SendUserFile.
- Las placas viejas (lanzamiento, semana, black, vendedor, mayorista) están en `dev/instagram/` por si sirven de base.

## 4. Textos
- Tono: rioplatense, de vos, cálido y directo, con pocos emojis (🐶🚗✔️🚚🇦🇷👉).
- **Nunca decir "viaja seguro" / "seguridad"**: no lo podemos prometer. Sí: cómodo, protegido, auto limpio, impermeable, acolchada.
- Qué es: **funda canasto** (no "hamaca"): cubre asiento, respaldo y las dos puertas; laterales con cierre que se abren; correas regulables a los apoyacabezas; abertura para el arnés; lavable en lavarropas (programa delicado). Medidas doble 130 × 136 cm; 1 plaza 55 × 136 cm.
- Siempre: envío gratis a todo el país (Andreani), cuotas sin interés o descuento por transferencia, fabricación propia argentina.
- Cierre según el lugar: **publicación** → "👉 Link en la bio"; **historia** → sticker de enlace a `losperrines.com.ar` (decirle dónde ponerlo); **estado de WhatsApp** → "Escribime por acá"; **Marketplace** → entrega en el día en San Luis + `losperrines.com.ar/fb`.
- "San Luis" solo en Marketplace y contenido local; en la web no.
- Hashtags (4 a 6): `#viajarconperros #perrosenelauto #fundaparaperros #vacacionesconmascotas #losperrines` (+ `#sanluisargentina` si es local).

## 5. Cuándo y cómo publicar
- Mejor horario: **20 a 21 h**. Publicar desde Meta Business Suite o Metricool.
- Reels: con música de la biblioteca de Instagram (bajita) o voz; nunca canciones de Spotify. Portada: un cuadro con el perro o la funda armada, no el primero.
- **Metricool (si está conectado):** programá solo lo que el dueño aprobó (imagen + texto + fecha/hora). Antes de programar, confirmá la fecha y hora con él. Después, verificá que quedó en el calendario y decíselo.
- Seguidores: no seguir gente al azar (spam). Sí interactuar con cuentas de perros, veterinarias y pet shops de la zona.

## 6. Entrega
- Mandá cada imagen con SendUserFile (display render) y debajo el texto listo para copiar en un bloque de código.
- Si quedó algo pendiente (crear un código en el panel, lanzar la promo en la web), decíselo al final en una línea.
