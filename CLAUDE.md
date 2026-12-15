# Los Perrines · notas para Claude

Tienda online de fundas tipo canasto para mascotas (asiento trasero del auto), hecha en San Luis.
Dueño: no es programador. **Hablale en español rioplatense, simple, paso a paso, sin jerga técnica**;
muchas veces trabaja desde el celular. Explicá el "por qué" con ejemplos y números concretos.
**Pidió (17/11) que seas siempre sincero, no condescendiente:** si algo que propone no conviene, decíselo claro y con números, aunque después decida él.
El repositorio es **público**: no escribas acá datos sensibles (costos, márgenes, datos de clientes, claves).

> **Detalle completo** de cada cambio, decisión y medida (hasta el 29/11/2026): `NOTAS-HISTORIA.md`. No se carga solo: buscá ahí (grep) cuando necesites el porqué o el nombre exacto de algo. Este archivo es el resumen: mantenelo corto (el dueño pidió cuidar el contexto) y actualizalo **una vez al final de cada tema**, no en cada cambio.

## Cómo está armado

| Archivo | Qué es |
|---|---|
| `index.html` | La tienda (GitHub Pages, `www.losperrines.com.ar`). Tarda unos minutos en publicarse; si el dueño ve algo viejo, que recargue. |
| `admin.html` + `admin-*.js` | Panel (menú en `MENU` de `admin-core.js`; 30/11: Hoy junta Inicio, grupo Promos y clientes con **Códigos de descuento** propia, Mayoristas en Ventas, Envíos y Planificar fuera del menú; en Hoy la etapa Entregado es "📸 Pedir foto y opinión" (sin contador arriba); recuadro **por funda** `porFunda()` arriba de Precios y rentabilidad (en Hoy no lo quiere)). `admin-core.js` (núcleo, Ventas, Tienda, Recuperar ventas y Códigos de descuento; expone `window.LP`), `admin-hoy.js` (Hoy), `admin-venta.js` (Nueva venta y **Vendedores**), `admin-taller.js` (Taller, Precios y rentabilidad, **Mayoristas**; define `window.PANEL_VERSION`), `admin-publicidad.js`, `admin-tablero.js`. |
| `Codigo.gs` | Backend en Google Apps Script sobre una planilla. Se instala con el botón del panel (ver abajo). |
| `corte.html` | Plano de corte y ficha para la costurera. |
| `ig/`, `pet/`, `fb/`, `wa/`, `mayorista/` | Links cortos con utm (Instagram bio, veterinarias, Marketplace/Facebook, WhatsApp, grupos de comerciantes → formulario mayorista). |
| `vendedores-mensajes.md`, `mayoristas-mensajes.md` | Mensajes de WhatsApp para invitar vendedores y conseguir mayoristas. |
| `privacidad/` | Política de privacidad (la pidió Google). |
| `.claude/skills/instagram-los-perrines/` | **Skill de redes** (09/12): reglas de marca, fotos, textos, tamaños y horarios para placas/publicaciones/Marketplace; plantillas en `dev/instagram/plantillas/`. Metricool recomendado como conector para programar (él lo conecta). |
| `dev/` | Emulador de Apps Script, pruebas y helpers de Playwright; `dev/instagram/` placas (lanzamiento, semana, **vendedor.js**, **mayorista.js**, **promo-historia.html** = historia de promo con precios tachados); `dev/video/` scripts ffmpeg de Reels. |
| `costos.html`, `insumos.html`, `pagos.html`, `admin-viejo.html` | Herramientas viejas, de respaldo. |

## Actualizar el sistema (importante)

- El dueño instala `Codigo.gs` desde el panel: **Configuración → Sistema → Buscar actualización → Actualizar ahora** (baja `Codigo.gs` de `main`, lo publica y corre `instalar()`, que agrega columnas/hojas nuevas). Funciona desde el celular desde el 15/11.
- **Cada vez que cambies `Codigo.gs`, subí `SISTEMA_VERSION`** y decile al dueño que toque el botón. Columnas nuevas: siempre **al final** de `COLS`.
- Apps Script vinculado a un **proyecto propio de Google Cloud**: cada API que use el script tiene que estar habilitada ahí (Apps Script, Analytics Data, Drive). Si aparece "Se denegó el permiso para habilitar las APIs: X", habilitar X.
- Desde la nube **no se llega a `script.google.com` ni a la web publicada**: se prueba con el emulador.

## Convenciones de código

- Cada cambio del panel: **subí `window.PANEL_VERSION`** y decile qué número buscar abajo del menú.
- Las vistas se redibujan al tipear: todo `<input>`/`<select>` con `data-in`/`data-ch` necesita `id`. Ventanas: `redlg()`. `<details>` recuerdan si estaban abiertos.
- Números: `nd()` (decimales con coma) y `nm()` (plata). WhatsApp: `waNorm()`.
- Web en celular: tamaños con `min(rem, vw)` calibrados a **412 px** (el celular del dueño, ~412 × 777 útiles). El bloque `@media(max-width:349px)` va **después** del cierre del `@media(max-width:899px)` (ya se rompió una vez). Antes de publicar cambios de la web, probar en 360/390/412/430 px y en la compu, con la letra real (no bloquear Google Fonts).
- Cambios grandes de diseño: **mostrarle una vista previa (antes/después) y esperar su OK**; le gusta así.
- Commits en español, explicando el cambio. **Publicar siempre en `main`** sin preguntar, una vez probado.

## Cargar datos a pedido del dueño (desde el 30/11)

Con el conector de Google Sheets se puede escribir en la planilla del sistema cuando él lo pide: solo lo simple (gastos, pagos, proveedores, prospectos), copiando el formato de `compraRegistrar`/`pagoRegistrar` de `Codigo.gs` (un gasto pagado = fila en TallerCompras tipo `otro` + fila en TallerPagos con `compra`; fecha `dd/mm/aaaa 12:00:00`). Tandas, recibir, ventas y stock: **desde el panel**. Leer la hoja antes y verificar después.

## Cómo probar

```bash
node dev/test-backend.js     # taller, compras, tandas
node dev/test-oficina.js     # pantalla Hoy, resumen diario (reloj simulado)
node dev/test-meta.js        # API de Conversiones de Meta
node dev/test-cero.js        # Empezar de cero
node dev/test-tablero.js     # Tablero y Analytics simulado
node dev/test-avisos.js      # Avisame cuando vuelva
node dev/test-actualizar.js  # Actualizar el sistema desde el panel
node dev/test-venta.js       # Nueva venta (por fuera de la web)
node dev/test-youtube.js     # Videos de YouTube por link
node dev/test-mayorista.js   # Formulario de venta por mayor
node dev/test-difusion.js    # Mail a tus contactos (tandas, bajas, nombre)
node dev/test-cupones.js     # Códigos (% o $ por funda) y vendedores: aviso, comisión fija, pagos, recordatorio
node dev/test-prospectos.js  # Prospectos de venta por mayor (estados, pegar varios sin repetir)
node dev/test-orden-fotos.js # Ordenar todas las fotos de una vez (ordenMediaLista)
node dev/gas-emu.js Codigo.gs 8787 dev/seed-store.js   # backend emulado con tienda de ejemplo (sin recetas)
```
`dev/pw-lib.js`: `open(browser, url, viewport)` redirige Apps Script al emulador (contraseña `test`; bloquea fuentes, así que para medir tamaños usar página propia sin bloquear). La compra pública es la acción `pedido` (con `sucursal` si es a sucursal).

## Reglas del negocio (las definió el dueño)

- **Rentabilidad = ganancia ÷ costo.** Objetivo **50%** (lo bajó él en Config; antes 60%). Tarjeta: precio − comisión de Mercado Pago (20% cargado); transferencia: ~10% menos. Manda la **mezcla** guardada (% con tarjeta).
- Costo por funda = materiales + confección + gastos compartidos + otros + envío gratis + bolsa. La publicidad **no** va en el costo (se ve en Tablero/Publicidad).
- **Bolsa (01/12):** desplegable **Proveedor** + **Costo confección**; la opción "No aplica costo" (sin proveedor) desactiva el costo y suma 0. Si es el mismo que cose la tanda se suma a su confección (`confU(f, prov)`); si es otro, al recibir la tanda el panel le anota la deuda aparte (`bolsasAparte()`, compra tipo confección). El dueño: "quien haga lo que sea es un proveedor". Las dos telas de la doble salen del corte.
- Margen de costura, laterales, corte y unión, bolsa: ver `NOTAS-HISTORIA.md` (sección Reglas). `piezas()` igual en `admin-taller.js` y `corte.html`.
- Compras suman stock y deuda con el proveedor; "Otro gasto" solo deuda. Proveedores y gastos estilo app del banco (adelantos = saldo a favor).
- Tandas: en confección reservan insumos; al recibir descuentan insumos, suman fundas a la tienda y anotan la confección. Se pueden editar mientras no estén cerradas.
- **Códigos de descuento:** con transferencia; **desde el 23/11 pueden valer también con tarjeta** (casilla "También con tarjeta", columna `tarjeta`; con tarjeta el descuento va dentro del precio de cada funda que se manda a Mercado Pago) y tener **fecha de inicio** (`desde`). Una vez por cliente (opcional). Pueden ser **% o monto fijo en $ por funda** (columna `monto` de Cupones; manda sobre el %). Los de vendedores, solo transferencia.
- **Vendedores (16/11):** cada vendedor tiene un código con **$2.000 de descuento por funda** para el cliente y cobra **$2.000 por funda** (bajó de $3.000 el 16/11, decisión del dueño). Se cargan en Promos y clientes → Códigos de descuento con su **mail** y **comisión** (para cambiar un código existente se crea de nuevo con el mismo nombre). La comisión se **gana cuando el pedido queda pagado, aunque después se devuelva o cancele**, y queda fija en el pedido (columna `comision`). **Se paga los viernes**: pantalla **Ventas → Vendedores** (lo que se debe pedido por pedido, botón "Le pagué", hoja PagosVendedores, mail al vendedor); el resumen de las 20 h del jueves y viernes lo recuerda. Al pagarse una compra con su código, al vendedor le llega un mail (sin datos del cliente).
- Las transferencias llegan a **Mercado Pago**.

## Funciones principales (detalle en NOTAS-HISTORIA.md)

- **Hoy / oficina:** etapas Confirmar pago → Preparar → Etiquetar → Despachar → En camino → Entregado; avisos; resumen diario a las 20 h; "¿Ya te llegó?" al cliente con links firmados (no hay API de Andreani).
- **Nueva venta:** ventas por fuera de la web (WhatsApp, en mano…), mismos mails que la web, no se avisan a Meta.
- **Promo en la web (23/11):** el dueño la maneja solo en **Ventas → Promo en la web** (estaba en Configuración; se movió el 24/11, `vPromo`) (`promo_texto`, `promo_codigo`, `promo_desde`, `promo_hasta`): franja negra arriba (reemplaza la línea de mayoristas) y recuadro bajo el precio; el código se carga solo en el carrito (`CUPON_URL`); se va sola al vencer; con vista previa se ve antes de empezar (`promoActiva()`). El código se crea aparte en Promos y clientes → Códigos de descuento.
- **Mail a tus contactos (24/11):** Recuperar ventas → bloque al final. Pega lista (mail + nombre), hoja **Difusion** (pendiente/enviado/baja/error), manda de a tandas con `difusionEnviar` (cupo de Google − 10 para ventas), desde su Gmail (responder le llega a él), con precios de la web, foto `img/mail-perro.jpg` y link de baja (hoja Bajas). Botón de prueba a `email_aviso`. Textos editables (se recuerdan en el navegador). Prueba: `dev/test-difusion.js`. **No usar para la base de clientes de Andreani** (se le explicó el 24/11: Ley 25.326 y su vínculo con Andreani; dijo que usa otros contactos).
- **Avisame cuando vuelva:** mail automático cuando hay stock y la tienda está abierta.
- **Empezar de cero:** respaldo .xlsx en Drive y borra lo de prueba.
- **Google (27-28/11):** título/descripción con "funda para perro para auto", datos de producto (`datosGoogle()`), `robots.txt`, `sitemap.xml`. **Search Console verificado** (etiqueta `google-site-verification` en `index.html`: **no borrarla**) y sitemap enviado; Google empezó a mostrar la web el 27/11. **Perfil de Google (Maps)** creado y verificado. **Merchant Center:** se reusó la cuenta vieja de Deco Industrial (ya renombrada Los Perrines, web verificada, productos de Deco archivados); falta lo de la lista de abajo. Detalle en NOTAS-HISTORIA.
- **Medición:** GA4 + píxel de Meta + API de Conversiones (token en propiedades del script, nunca en el repo). `?no_medir=1` apaga la medición en un aparato (se le explicó al dueño el 16/11 para que sus visitas no cuenten).
- **Tablero** (Analytics + ventas, solo Argentina) y **Publicidad** (Meta Ads vs ventas reales, por provincia).
- **Precios y rentabilidad:** prueba precios; fila "Código de vendedor" (−$2.000 −$2.000; `VEND_DESC`, `VEND_COMISION`); bloque **Probá una promo** (24/11, `promoBloque()`): % de descuento → precio tachado, ahorro en $ y rentabilidad, solo para mirar.

## La web hoy (19/11)

- **Desde el 18/11: estilo tienda tradicional** (pedido del dueño: "que se vea como una web que la gente está acostumbrada a ver"). Arriba una sola página de producto (`#producto`, `pintarProducto()`): foto, nombre, **precio (15/12, estilo de las webs que le gustan: Gadnic, Tutifundas): precio de siempre tachado chico arriba (solo en promo), un solo precio grande = transferencia en verde "por transferencia", debajo etiqueta verde **"🚚 ENVÍO GRATIS" + logo de Andreani + "a todo el país"** (`.pp-eg`, el dueño: no es un detalle menor; sin "precio final"; **sin "te ahorrás $X"**: debajo de COMPRAR quedó solo "📅 Llega entre…", `.p-env`), después "o 3 cuotas sin interés de $X" (sin tachado) y "(total con tarjeta $X)" chico (`.pp`). Sin "10% OFF" al lado del tachado (confundiría el % de rebaja). Nunca el total con tarjeta grande**, tamaño 2 plazas / 1 plaza (`PSEL`), COMPRAR, envío, confianza y desplegables. Fondo blanco, letra Inter. Las secciones viejas siguen en el HTML con `class="viejo"` (ocultas). Carrusel: foto entera sin recortar (fondo desenfocado), orden **fotos/videos de la funda elegida (★ primero) → Portada** (si la funda no tiene fotos, arranca con la principal de Portada); al cambiar de tamaño la foto entra con un fundido; videos: **mejor por YouTube (No listado)**: arrancan solos, sin sonido, en bucle y sin menú (`ytFrame`/`ytActivar`, solo se carga el del slide visible); los de Drive siguen con su menú. Sección **Venta por mayor** (`#mayorista`, antes de las preguntas; línea "🏪 ¿Tenés pet shop o veterinaria? Consultá precios por mayor ›" (`.anuncio-my`) dentro del encabezado, entre la franja verde y el logo; al bajar se van las dos, `topOcultar()`): sin precios, **formulario** (nombre, negocio, localidad, WhatsApp, mail opcional, cantidades) → acción `mayorista`, hoja **Mayoristas** y mail al dueño (responder le llega al negocio); link secundario a WhatsApp (19/11). **No decir "San Luis" en la web** (18/11, el dueño: no le importa a nadie): usar "🇦🇷 Industria argentina". Única excepción (05/12, aprobada): la pregunta "¿Quiénes somos?" (`#quienes`) dice "de La Punta, San Luis", para que coincida con Merchant Center. Hay 3 fotos "Gemini_Generated_Image" (IA) en la carpeta de la web: se le recomendó sacarlas.
- **Precios:** 2 plazas **$83.400 tarjeta (3 de $27.800) / $75.000 transferencia**; 1 plaza **$60.900 (3 de $20.300) / $55.000**; el % OFF se calcula solo. stock en "Estado y pendientes".
- **Cuándo llega:** 2 a 4 días hábiles desde el día siguiente, corte 17 h, sin fines de semana ni `FERIADOS` (en `index.html`; **agregar los de 2027** cuando salgan).
- **Versión anterior guardada:** commit `ea69f72` (tarjetas de precio; descripta en NOTAS-HISTORIA.md). Si pide volver: `git checkout ea69f72 -- index.html`, probar y publicar (no rehacerla).

## Estado y pendientes (al 14/12/2026; actualizar al cerrar cada tema)

**Para retomar (chat del 09 al 14/12):**
- **Que toque Actualizar** el sistema: `Codigo.gs` **13/12/2026 · 1** publicado (bolsa con `proveedor` + "Ordenar todas" las fotos). Panel **13/12 · 1**.
- **PROMO DICIEMBRE PUBLICADA (14/12 a la noche, él dio el OK):** código en `main` (sistema **14/12/2026 · 1**, panel **14/12 · 1**; precios `promo_precio_tarjeta/_transferencia`, `promo_precio2_*`, valen solo entre `promo_desde` y `promo_hasta`, el de siempre tachado; prueba `dev/test-promo-precios.js`). Él actualizó y la cargó (Config verificada por el conector: desde 2026-12-14 hasta 2026-12-31, 4 precios). **15/12 bajó la tarjeta de la promo a 75000 (doble) y 54900 (1 plaza)** para que el total con tarjeta no supere al precio tachado de transferencia (decisión suya). Feed de Merchant: `sale_price` (75000 / 54900 ARS) y `sale_price_effective_date` (14/12 00:00 a 31/12 23:59, -03:00) escritos a mano en K2:L3 (fijos: para otra promo, cambiarlos). 15/12: en la web el precio de siempre va **tachado en rojo**; el recuadro negro solo con el texto de la promo. **Nada de % de rebaja ni "Ahorrás $X"** (el dueño: con una rebaja chica "se ve a poco"). **VOLVE NO se pausa**. Video hablando de la promo: guion pasado.
- **Gastos (14/12, revisados en mails de Santander):** Google Ads cobra en USD a la tarjeta (U$S 6,48 el 08/12 y 3,10 el 11/12; en la app: $9.460, $270 por clic, ~$1.350/día): se deja hasta el 28. Facebook U$S 4,56 el 13/12 (sin cargar todavía; él tenía que fijarse si promocionó algo). Google One y Claude son suscripciones suyas, no de publicidad.
- **Métricas 7 días (14/12):** 55 visitas (69% Google Ads), 48 vieron la funda, **1 agregó al carrito**, 0 compras. El cuello es la página de producto (precio/confianza). Pedirle captura de **términos de búsqueda** de Google Ads. En Google Ads dejar **todo el país**; para Instagram pago: CABA + Prov. Buenos Aires + San Luis.
- **Instagram (Metricool):** alcance orgánico muy bajo (~10 por publicación de feed); los reels llegan a no seguidores (~140). Mejor reel para promocionar: **"¿Viajás con tu perro atrás? Mirá todo lo que tiene"** (18/11 00:10, instagram.com/reel/Df3LNuIvJcC, 244 alcance, 11,5 s promedio); el del perrito (12/12) lo pasaron 67% en 3 s. Primer segundo con movimiento. El video 3D salió el 14/12 (reel 20:30 + historia 21:30): ver sus números.
- **TikTok:** cuenta "Los Perrines" (@los.perrines10; sugerido cambiar a losperrines_), **personal y pública** (no está inscripto en ARCA → no puede verificar empresa; se le sugirió monotributo a futuro). Conectada a Metricool. Programados a las 20:00: **mar 15/12** video 3D, **jue 17/12** perrito, **sáb 19/12** "Mirá todo lo que tiene" (Drive VID_20261117_144632_181_bsl.mp4). En TikTok Metricool exige `tiktokData.title`. Ver resultados el viernes.
- **Recordatorios programados:** 15/12 10:00 (Merchant: ver que las 2 fundas estén aprobadas en Shopping) y 28/12 10:00 (extender Google Ads a enero + registrar su gasto como Otro gasto con proveedor "Google Ads").
- **Gastos de publicidad:** Meta cargado el 10/12 como Otro gasto pagado (proveedor `PV-meta-ads`, 5 cobros, $32.845 con impuestos; Meta suma ~40% de impuestos al presupuesto). Google Ads: al final de la campaña.
- **Search Console (14/12):** aviso "Página alternativa con etiqueta canónica adecuada" = normal (links con utm/`?funda` apuntan a la canónica `?funda=doble`); no requiere cambios.
- **Web publicada esta semana:** sección `#coloca` (5 pasos 3D, 3 por fila en compu + recuadro verde "Comprar / WhatsApp" al lado del paso 5), "(total $…)" de tarjeta más chico y gris (`.p-tot`, se mantiene por Merchant y por ley de precios en cuotas).
- **Merchant Center: revisión APROBADA el 10/12.** Contacto (mail y teléfono) sin botón de verificar: no hace falta. Opiniones: pedirlas a clientes reales.

**Animación 3D de las capas** (02/12, `dev/video/capas/`) e **imágenes 3D de la tela** (Drive FOTOS REDES → Tela 3D) hechas. Competencia que le importa: **la de fuera de Mercado Libre**. Repo público: **no se cambia**.

- **Instalado:** `Codigo.gs` **26/11/2026 · 1** confirmado; **13/12/2026 · 1** publicado, **falta que toque Actualizar**. Panel 13/12 · 1: Fotos y videos → **"↕ Ordenar todas"** (tocar en orden, "Guardar orden"). Todo en su Gmail (es el mail para todo, también el visible en la web).
- **Ventas (planilla, 25/11):** 1 web (1 plaza, transferencia), 1 Marketplace (doble, efectivo, $80.000) y 1 doble de regalo. **Stock 25/11: 6 dobles y 5 de 1 plaza** (+2 de muestra). Webhook de Mercado Pago (tarjeta) **sin probar con venta real**. Pedirles opinión y foto a los 2 clientes (ahora también con "Solicita opiniones" del perfil de Google).
- **Diagnóstico:** entra gente y casi no compra. Lo que más falta: **foto/video real de la doble con un perro**, opiniones y explicar la diferencia con las hamacas de ML. En la web, ofrecido con vista previa: carrito con cuotas primero (hoy el "Total" grande es el de tarjeta) y descuento del código visible; tabla "¿Por qué no una funda común?".
- **Google Ads (08/12):** campaña de Búsqueda "Búsqueda - Fundas perro auto" creada y habilitada (en aprendizaje): solo Red de Búsqueda, Argentina (presencia), Maximizar clics con tope por clic, IA Max apagada, 14 palabras en concordancia de frase ("funda perro auto", "funda para perro auto", "funda de auto para perros", "cubre asientos para perros", "asiento para perro auto", etc.; las 5 primeras ~500 búsquedas/mes, el resto ~50), negativas (coche, carro, moto, molde…), URL `?funda=doble` con sufijo `utm_source=google&utm_medium=cpc&utm_campaign=busqueda-fundas`, 1 anuncio con títulos/descripciones escritos por Claude (sin promo ni "viaja seguro"). Etiqueta de conversiones de Google Ads: pendiente (conectar con GA4 más adelante). Revisar a la semana qué términos traen clics. Fecha de fin 30/12 (la puso él); acordado extenderla a enero si anda (recordatorio programado el 28/12). 09/12: ya llegan visitas "Google (anuncio)" al Tablero. **Marketplace (09/12):** publicación a $65.000 con el código **SANLUIS** en el título (pasa a $10.000 por funda: él lo recrea en el panel; recomendado solo transferencia y una vez por cliente).
- **PROMO FINDE (12-13/12):** terminada (código FINDE $5.000, carrusel + historias + reel del perrito; 0 ventas). Imágenes en `redes/2026-12-finde-hd-*`, reel en `dev/video/perrito/`.
- **Instructivo "Cómo se coloca" (11/12):** 5 imágenes 3D (vista tipo Petsitter con colores de la web) publicadas como **sección visible `#coloca`** debajo de la ficha del producto (5 pasos texto + imagen sin título, 2 columnas en compu; `img/coloca-1..5.jpg` = versión `?limpio=1` recortada); el desplegable "Cómo se coloca" tiene link a la sección; video 3D de 35 s: él le puso música (Drive FOTOS REDES "vídeo 3D.mp4") y está programado en Metricool lun 14/12: reel IG 20:30 + historia 21:30; YouTube No listado para la web, cuando él lo suba. Fuente en `dev/instagram/instructivo/` (`inst3.html`, `vid.html`).
- **Publicidad:** la campaña "funda 2 cuotas." (21-27/11) gastó ~$14.400 con 0 ventas: **no repetirla**. Probar el reel "¿Tu perro viaja atrás?" (12,4 mil vistas) o el carrusel, con poco presupuesto y regla de corte (~$10.000 sin carritos). Google Ads recién cuando convierta mejor la web.
- **Black Friday:** BLACK 10% 25-27/11, terminado (`dev/instagram/black-dias.*`, `dev/video/reel-black.py`).
- **San Luis:** Marketplace al mismo precio que la web contado, destacando **entrega en el día**; código **SANLUIS** ($5.000 por funda, una vez por cliente, solo transferencia), se da por mensaje, no se publica. Ofrecido: opción "Entrega en mano en San Luis" en la web. Carrusel IG `dev/instagram/carrusel-fotos.html`.
- **Mayoristas/pet shops:** Prospectos en el panel; recomendado ir en persona con una funda y primer mensaje sin link. Número de Bs. As. genera desconfianza: se sugirió chip 266 con WhatsApp Business.
- **Merchant Center (02/12):** envíos cargados (gratis AR, 1-2 + 2-4 días, corte 17 h); devoluciones: Google no lo permite para AR, la política está en la web (`#devoluciones`). Productos desde la planilla **"Google Merchant Center feed - Products source"** de su Drive (feed; precio con tarjeta por fórmula `IMPORTRANGE` desde Config del sistema, se actualiza solo; **stock fijo "in_stock": cambiarlo si se queda sin una**). Web: link por funda `?funda=doble|individual`, total con tarjeta en chico, contacto (WhatsApp + mail) al pie. Perfiles viejos (Deco y duplicado) quitados. Las 2 fundas: solo "Misrepresentation" (sanción de la cuenta). 05/12: ya se fueron los ejemplos; Información comercial completa (teléfono con 9); "¿Quiénes somos?" en la web.
- **Perfil de Google (Maps):** cambiar "Abierto 24 horas" por horario real; descripción (escribirla a mano: pegada da error); más fotos reales.
- **Taller:** tanda de **15 dobles** en confección con Uvaldo (tela ya cortada); **confección acordada con Uvaldo el 30/11 y ya cargada en la ficha de la doble** (rentabilidad revisada en el chat: sigue arriba del 50%). El insumo "Tracker matelasse ambos lados" (28/11) es solo **precio de referencia/alternativa**, no va en la receta. **No hay gastos compartidos** (confirmado 30/11). **La 1 plaza no se vuelve a fabricar por ahora** (tiene stock). Accesorios de máquina para Uvaldo: cargados el 30/11 como Otro gasto pagado. **Falta cargar el adelanto a Uvaldo** (no hay pagos a su nombre) y la deuda/pago de las falladas de Susana (ver NOTAS-HISTORIA). Después de esa tanda queda tela para ~9 dobles (cálculo del 07/12). **Ideas para la próxima tanda (07/12, a definir):** tela "Tracker matelasse ambos lados" (sale más barata que los 2 rollos; pedir 1 m de muestra a Carlos y probar agua), lado común de color (recomendado oliva, simulación hecha) y ribete de bies de color (naranja si oliva, rojo si negro/gris) con hilo negro. El bies negro quedó cargado como gross en el panel (ajuste 8/11): se acomoda en la próxima tanda. **Bolsa de envío (01/12):** en las recetas va la **30 × 40 de Bolsa mayorista** (proveedor e insumo cargados, compra del 29/10 pagada); la 50 × 60 de Papelera Emilia queda en reserva. Falta que cuente cuántas le quedan de cada una y corrija el stock en Insumos.
- **Mayorista:** precios solo en su panel (**no escribirlos en el repo**). Sin mínimo, envío incluido, pago antes del despacho.
- **Drive "FOTOS REDES"** (id 1QDzfVYbpqh-UL4XTeYqsddRBpERJv-An): desde el 11/12 compartida "cualquiera con el link" (lo hizo él): Metricool toma fotos/videos de ahí directo con el link de Drive. El conector de Drive no puede cambiar permisos de sus archivos.
- **Fotos:** usar solo fotos reales (la del golden en la doble ES su funda, confirmado 02/12; perrito en funda gris = la mejor; la 1 plaza negra con rombos y la 08: confirmar si son el modelo actual). 04/05/07 no son su producto o son IA. No prometer "viaja seguro". Publicar desde Meta Business Suite.
- **Otros pendientes viejos:** EMILIANO (recrear con comisión 2000); mail de entregado más cálido; cartel con QR; revendedores (idea, no confirmada); comisión real de Mercado Pago; envío vs Andreani; Meta Verified: no conviene por ahora.
- **Estrategia:** tachar solo precios reales; no pelear precio con ML; ventas en persona y por charla (Marketplace, pet shops, WhatsApp); primeras opiniones; video real del producto.
