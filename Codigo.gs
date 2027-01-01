/**
 * LOS PERRINES · Backend (Google Apps Script) · versión 5 (oficina: pantalla Hoy, resumen diario y confirmación de entrega)
 * Pedidos, stock, cobro con Mercado Pago, mails, panel de administración,
 * exportación de envíos a Andreani y el taller: insumos, recetas, tandas de
 * producción, compras y pagos a proveedores.
 *
 * Desde el 15/11/2026 se puede actualizar solo desde el panel (Configuración → Sistema → Actualizar):
 * ver actualizarSistema() y, para prepararlo la primera vez, probarActualizador().
 * Se pega completo en el editor de Apps Script de la planilla.
 * Primera vez: ejecutar la función instalar().
 * Propiedades del script (Configuración del proyecto → Propiedades del script):
 *   ADMIN_PASSWORD   contraseña del panel
 *   MP_ACCESS_TOKEN  Access Token de producción de Mercado Pago
 *   META_CAPI_TOKEN  Token de la API de Conversiones de Meta (opcional: avisa las compras a Meta)
 *   META_ADS_TOKEN   Token con permiso ads_read (opcional: pantalla Publicidad del panel)
 */

var TZ = 'America/Argentina/Buenos_Aires';
var H = {pedidos: 'Pedidos', mov: 'Movimientos', avisos: 'Avisos', config: 'Config', media: 'Media', carritos: 'Carritos', cupones: 'Cupones', bajas: 'Bajas', pagosv: 'PagosVendedores', mayoristas: 'Mayoristas', mped: 'PedidosMayoristas', prosp: 'Prospectos', difusion: 'Difusion'};
var COLS = {
  Pedidos: ['id','fecha','estado','pago','cantidad','total','nombre','apellido','dni','email','cel_cod','cel_num',
            'entrega','calle','numero','piso','depto','prov_loc_cp','sucursal','observaciones','vence',
            'mp_preferencia','mp_pago','tracking','exportado','notas','items','cupon','descuento','recordatorio',
            'pagado_el','preparado','despachado_el','entregado_el','consulta_el','problema_el',
            'origen','canal','medio','bonificacion','comision'],   // comision: lo que gana el vendedor por este pedido, fijado al pagarse (16/11/2026)
  Movimientos: ['fecha','tipo','cantidad','motivo','producto'],
  Avisos: ['fecha','email','avisado'],
  Media: ['id','fecha','destino','tipo','nombre','orden','principal','drive_id'],
  Carritos: ['email','fecha','actualizado','nombre','apellido','cel','items','estado','pedido','origen','recordatorio','segundo'],
  Cupones: ['codigo','porcentaje','vence','unico','activo','creado','monto','email','comision','tarjeta','desde'],   // monto: descuento fijo en $ por funda (manda sobre el %); email/comision: vendedor y lo que cobra por funda (16/11/2026); tarjeta: SI = vale también pagando con tarjeta; desde: empieza a valer ese día (23/11/2026)
  PagosVendedores: ['fecha','codigo','monto','fundas','pedidos','notas'],   // cada pago de comisiones (los viernes); pedidos = IDs pagados, separados por coma
  Bajas: ['fecha','email'],
  Difusion: ['email','nombre','estado','cargado','enviado','error'],   // mail a contactos del dueño (24/11/2026): pendiente / enviado / baja / error
  Mayoristas: ['fecha','nombre','apellido','negocio','localidad','whatsapp','email','doble','individual','mensaje','estado'],   // consultas de venta por mayor desde la web (19/11/2026)
  PedidosMayoristas: ['id','fecha','estado','negocio','nombre','apellido','whatsapp','email','dni','entrega','calle','numero','piso','depto','prov_loc_cp','sucursal',
                      'items','envio','total','pagado','pedido','consulta','notas','actualizado','validez'],   // pedidos y cotizaciones por mayor cargados en el panel (20/11/2026)
  Prospectos: ['id','creado','nombre','tipo','localidad','direccion','whatsapp','fuente','estado','contactado','notas','actualizado'],   // pet shops y veterinarias para ofrecerles venta por mayor (26/11/2026)
  Config: ['clave','valor','descripcion'],
  TallerProveedores: ['id','nombre','telefono','lugar','web','notas','activo'],
  TallerInsumos: ['id','nombre','descripcion','proveedor','envase','contenido','unidad','precio','minimo','activo','actualizado'],
  TallerFichas: ['producto','medidas','receta','confeccion','envio','otros','notas','actualizado','bolsa'],
  TallerGastos: ['id','concepto','total','activo'],
  TallerTandas: ['id','fecha','estado','items','recibido','proveedor','notas','actualizado'],
  TallerStock: ['fecha','insumo','cantidad','tipo','ref','detalle'],
  TallerCompras: ['id','fecha','tipo','proveedor','detalle','items','total','ref','notas'],
  TallerPagos: ['id','fecha','proveedor','monto','medio','nota','compra']
};
var CONFIG_DEF = [
  ['tienda_abierta','NO','SI para que el público vea la tienda. NO muestra "Muy pronto".'],
  ['clave_vista','','Clave del link de vista previa (se genera sola).'],
  ['url_web','https://www.losperrines.com.ar','Dirección de la web, sin barra al final.'],
  ['producto','Funda tipo canasto','Nombre del producto principal (doble).'],
  ['sub1','Asiento trasero completo','Descripción corta del producto 1.'],
  ['medidas1','130 × 130 cm: respaldo delantero 38, asiento 40 y respaldo trasero 52\nLaterales de 40 × 36 cm en las dos puertas, con cierres\n4 correas regulables a los apoyacabezas\nAbertura para el cinturón de seguridad','Medidas y detalles del producto 1 (un renglón por línea).'],
  ['producto2','Funda tipo canasto individual','Nombre del segundo producto (individual).'],
  ['sub2','Una plaza, lado izquierdo o derecho','Descripción corta del producto 2.'],
  ['medidas2','60 × 130 cm: misma base que la doble\nLaterales de 40 × 36 cm en los dos lados, con cierres\nSe usa del lado izquierdo o del derecho\nIdeal si viajás con alguien atrás','Medidas y detalles del producto 2 (un renglón por línea).'],
  ['precio2_tarjeta','60000','Precio con tarjeta del individual.'],
  ['precio2_transferencia','54000','Precio por transferencia del individual.'],
  ['activo2','SI','SI para vender el individual en la web.'],
  ['precio_tarjeta','90000','Precio con tarjeta (1 pago o hasta 3 cuotas sin interés).'],
  ['precio_transferencia','81000','Precio por transferencia.'],
  ['cuotas_max','3','Máximo de cuotas que ofrece Mercado Pago.'],
  ['valor_envio','11000','Valor del envío que se muestra tachado en la web (0 = no mostrar).'],
  ['stock_minimo','8','Debajo de este número te llega un aviso de stock bajo.'],
  ['reserva_transferencia_horas','48','Horas que se reserva el stock esperando una transferencia.'],
  ['reserva_tarjeta_horas','2','Horas que se reserva el stock esperando el pago con tarjeta.'],
  ['alias','','Alias para transferencias.'],
  ['cbu','','CBU o CVU para transferencias.'],
  ['titular','','Titular de la cuenta.'],
  ['banco','','Banco o billetera.'],
  ['whatsapp','549','WhatsApp con código de país, sin espacios ni +. Ej: 5492664123456'],
  ['email_aviso','','Tu mail: te llegan los avisos de pedidos nuevos y stock bajo.'],
  ['plantilla_andreani_id','','ID de la planilla de Andreani guardada como Hoja de cálculo de Google.'],
  ['peso_gr','1000','Peso del paquete para Andreani (gramos).'],
  ['alto_cm','10','Alto del paquete (cm).'],
  ['ancho_cm','20','Ancho del paquete (cm).'],
  ['profundidad_cm','20','Profundidad del paquete (cm).'],
  ['valor_declarado','35000','Valor declarado para Andreani.'],
  ['rollo_ancho','150','Taller: ancho del rollo de tela (cm).'],
  ['rollo_largo','60','Taller: metros de un rollo, para repartir los gastos compartidos.'],
  ['margen_costura','1','Taller: margen de costura (cm).'],
  ['comision_mp','20','Rentabilidad: % que te descuenta Mercado Pago en las ventas con tarjeta.'],
  ['rentabilidad_objetivo','60','Rentabilidad mínima que buscás, sobre el costo (%).'],
  ['mix_tarjeta','50','% estimado de ventas con tarjeta (se usa hasta tener ventas reales).'],
  ['taller_migrado','','Fecha en que se importaron los datos de las herramientas viejas.'],
  ['resumen_hora','20','Hora del resumen diario por mail (0 a 23). Vacío = no mandarlo.'],
  ['promo_texto','','Promo en la web: texto de la franja de arriba (vacío = sin promo).'],
  ['promo_codigo','','Promo en la web: código que se carga solo en el carrito (opcional).'],
  ['promo_desde','','Promo en la web: primer día que se muestra (AAAA-MM-DD).'],
  ['promo_hasta','','Promo en la web: último día que se muestra (AAAA-MM-DD).'],
  ['promo_precio_tarjeta','','Promo: precio con tarjeta de la 2 plazas mientras dura la promo (vacío = el de siempre). Se ve el de siempre tachado.'],
  ['promo_precio_transferencia','','Promo: precio por transferencia de la 2 plazas mientras dura la promo (vacío = el de siempre).'],
  ['promo_precio2_tarjeta','','Promo: precio con tarjeta de la 1 plaza mientras dura la promo (vacío = el de siempre).'],
  ['promo_precio2_transferencia','','Promo: precio por transferencia de la 1 plaza mientras dura la promo (vacío = el de siempre).'],
  ['alerta_despacho_dias','2','Días desde el pago para avisar que un pedido se está atrasando.'],
  ['consulta_entrega_dias','5','Días después del despacho para preguntarle al cliente si le llegó (vacío = no preguntar).'],
  ['instagram','losperrines_','Tu usuario de Instagram, sin @ (se lo mostramos al cliente cuando recibe).'],
  ['meta_pixel_id','1067987206265090','ID del píxel de Meta (el mismo de la web), para avisar las compras confirmadas.'],
  ['meta_ad_account','1181977813835023','Número de la cuenta publicitaria de Meta (sin "act_"), para la pantalla Publicidad.'],
  ['ga_property_id','','Número de la propiedad de Google Analytics (solo números, no el G-...), para el Tablero.'],
  ['meta_test_code','','Código de "Probar eventos" de Meta (ej. TEST12345). Solo mientras probás; después dejalo vacío.']
];
var SISTEMA_VERSION = '01/01/2027 · 1';   // subila en cada cambio de este archivo: el panel la compara con la de GitHub
var REPO_GH = 'jabacaicoa-png/losperrines';   // de acá se baja la versión nueva (repositorio público, rama main)
var VENDIDO = ['pagado','exportado','despachado','entregado'];
var RESERVA = ['reserva','pendiente_mp'];

/* ================= INSTALACIÓN ================= */
function instalar() {
  var ss = SpreadsheetApp.getActive();
  Object.keys(COLS).forEach(function (n) {
    var sh = ss.getSheetByName(n) || ss.insertSheet(n);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, COLS[n].length).setValues([COLS[n]]).setFontWeight('bold');
      sh.setFrozenRows(1);
    } else {
      sh.getRange(1, 1, 1, COLS[n].length).setValues([COLS[n]]).setFontWeight('bold');
    }
  });
  var cfg = ss.getSheetByName(H.config), have = {};
  if (cfg.getLastRow() > 1) cfg.getRange(2, 1, cfg.getLastRow() - 1, 1).getValues().forEach(function (r) { have[r[0]] = 1; });
  cfg.getRange('B:B').setNumberFormat('@');   // texto ANTES de cargar: así los números largos (ID del píxel, CBU) no se convierten a 1,06E+15
  CONFIG_DEF.forEach(function (d) {
    if (have[d[0]]) return;
    var v = d[0] === 'clave_vista' ? Utilities.getUuid().slice(0, 8) : d[1];
    cfg.appendRow([d[0], v, d[2]]);
  });
  cfg.getRange('B:B').setNumberFormat('@');
  var hoja1 = ss.getSheetByName('Hoja 1') || ss.getSheetByName('Sheet1');
  if (hoja1 && ss.getSheets().length > 4 && hoja1.getLastRow() === 0) ss.deleteSheet(hoja1);
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'tareaHoraria') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('tareaHoraria').timeBased().everyHours(1).create();
  Logger.log('Listo. Ahora cargá ADMIN_PASSWORD y MP_ACCESS_TOKEN en Propiedades del script y publicá como app web.');
}

/* ================= ENTRADA ================= */
function doGet(e) {
  if (e && e.parameter && e.parameter.baja) return darDeBaja(e.parameter.baja, e.parameter.t);
  if (e && e.parameter && e.parameter.entrega) return respuestaEntrega(e.parameter);
  if (e && e.parameter && (e.parameter.mp || e.parameter['data.id'] || e.parameter.topic)) return webhookMP(e);
  return out({ok: true, servicio: 'Los Perrines'});
}
function doPost(e) {
  try {
    if (e && e.parameter && e.parameter.mp) return webhookMP(e);
    var req = JSON.parse(e.postData.contents || '{}');
    var res = rutear(req);
    res.ok = true;
    return out(res);
  } catch (err) {
    return out({ok: false, error: String(err && err.message || err)});
  }
}
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function rutear(r) {
  switch (r.accion) {
    case 'config': return publicoConfig(r);
    case 'pedido': return conLock(function () { return crearPedido(r); });
    case 'reintentar': return conLock(function () { return reintentar(r); });
    case 'estado': return estadoPedido(r);
    case 'aviso': return guardarAviso(r);
    case 'mayorista': return conLock(function () { return consultaMayorista(r); });
    case 'arrepentimiento': return arrepentimiento(r);
    case 'login': return login(r);
    case 'carrito': return conLock(function () { return guardarCarrito(r); });
    case 'cupon': return validarCupon(r.codigo, r.email);
  }
  auth(r);
  switch (r.accion) {
    case 'resumen': return resumen();
    case 'ventaManual': var vm = conLock(function () { return ventaManual(r); }); return vm;
    case 'pagado': return conLock(function () { return marcarPagado(r.id); });
    case 'despachar': return despachar(r.id, r.tracking);
    case 'cancelar': var pc = cambiarEstado(r.id, 'cancelado'); marcarCarritoPorPedido(r.id, 'vencido'); return pc;
    case 'reenviar': return reenviar(r.id);
    case 'movimiento': var mv = movimiento(r); avisarStockAuto(); return mv;
    case 'avisar': return avisarStock();
    case 'guardarConfig': var gc = guardarConfig(r.valores || {}); if ((r.valores || {}).tienda_abierta === 'SI') avisarStockAuto(); return gc;
    case 'exportar': return conLock(function () { return exportarAndreani(r.ids); });
    case 'pagadoLote': return conLock(function () { return enLote(r.ids, function (id) { marcarPagado(String(id)); }); });
    case 'despacharLote': return conLock(function () { return enLote(r.items, function (x) { despachar(String(x.id), x.tracking); }); });
    case 'preparado': return conLock(function () { return enLote(r.ids, function (id) { marcarPreparado(String(id), r.valor !== false); }); });
    case 'entregado': return conLock(function () { return enLote(r.ids, function (id) { marcarEntregado(String(id), r.valor !== false); }); });
    case 'problemaResuelto': return conLock(function () { return problemaResuelto(String(r.id)); });
    case 'probarMeta': return probarMeta();
    case 'sistemaEstado': return sistemaEstado();
    case 'actualizarSistema': return conLock(function () { return actualizarSistema(); });
    case 'sistemaInstalar': instalar(); return {version: SISTEMA_VERSION};
    case 'ceroPreview': return ceroPreview();
    case 'dejarEnCero': return conLock(function () { return dejarEnCero(r); });
    case 'publicidad': return publicidad(r);
    case 'tablero': return tablero(r);
    case 'resumenAhora': return conLock(function () { return resumenDiario(false); });
    case 'nota': return guardarNota(r.id, r.nota);
    case 'costos': return {costos: leerCostos()};
    case 'guardarCostos': return guardarCostos(r.data);
    case 'pagos': return {pagos: leerDoc('Pagos')};
    case 'guardarPagos': return guardarDoc('Pagos', r.data);
    case 'subirMedia': return subirMedia(r);
    case 'linkMedia': return conLock(function () { return linkMedia(r); });
    case 'borrarMedia': return conLock(function () { return borrarMedia(r.id); });
    case 'ordenMedia': return conLock(function () { return ordenMedia(r.id, r.dir); });
    case 'ordenMediaLista': return conLock(function () { return ordenMediaLista(r.destino, r.ids); });
    case 'principalMedia': return conLock(function () { return principalMedia(r.id); });
    case 'recuperar': return listaRecuperar();
    case 'difusionCargar': return conLock(function () { return difusionCargar(r); });
    case 'difusionEnviar': return conLock(function () { return difusionEnviar(r); });
    case 'difusionPrueba': return difusionPrueba(r);
    case 'difusionVaciar': return conLock(function () { return difusionVaciar(r); });
    case 'enviarSegundo': return enviarSegundo(r);
    case 'guardarCupon': return conLock(function () { return guardarCupon(r); });
    case 'borrarCupon': return conLock(function () { return borrarCupon(r.codigo); });
    case 'vendedores': return vendedoresResumen();
    case 'mayoristaGuardar': return conLock(function () { return mayoristaGuardar(r); });
    case 'mayoristaSacar': return conLock(function () { return mayoristaSacar(r); });
    case 'mayoristaCancelar': return conLock(function () { return mayoristaCancelar(r); });
    case 'mayoristaConsulta': return conLock(function () { return mayoristaConsulta(r); });
    case 'prospectoGuardar': return conLock(function () { return prospectoGuardar(r); });
    case 'prospectoEstado': return conLock(function () { return prospectoEstado(r); });
    case 'prospectoBorrar': return conLock(function () { return prospectoBorrar(r); });
    case 'prospectosImportar': return conLock(function () { return prospectosImportar(r); });
    case 'pagarVendedor': return conLock(function () { return pagarVendedor(r.codigo, r.monto); });
    case 'corte': return {corte: leerDoc('Corte')};
    case 'insumos': return {insumos: leerDoc('Insumos')};
    case 'guardarInsumos': return guardarDoc('Insumos', r.data);
    case 'guardarCorte': return guardarDoc('Corte', r.data);
    case 'taller': return tallerDatos();
    case 'tallerGuardar': return conLock(function () { return tallerGuardar(r); });
    case 'tallerBorrar': return conLock(function () { return tallerBorrar(r); });
    case 'stockAjuste': return conLock(function () { return stockAjuste(r); });
    case 'compraRegistrar': return conLock(function () { return compraRegistrar(r); });
    case 'compraAnular': return conLock(function () { return compraAnular(r); });
    case 'pagoRegistrar': return conLock(function () { return pagoRegistrar(r); });
    case 'pagoBorrar': return conLock(function () { return pagoBorrar(r); });
    case 'tandaCrear': return conLock(function () { return tandaCrear(r); });
    case 'tandaEstado': return conLock(function () { return tandaEstado(r); });
    case 'tandaEditar': return conLock(function () { return tandaEditar(r); });
    case 'tandaRecibir': var tr = conLock(function () { return tandaRecibir(r); }); avisarStockAuto(); return tr;
    case 'tallerMigrar': return conLock(function () { return tallerMigrar(r); });
  }
  throw new Error('Acción desconocida');
}
function conLock(fn) {
  var l = LockService.getScriptLock();
  l.waitLock(20000);
  try { return fn(); } finally { l.releaseLock(); }
}

/* ================= DATOS ================= */
function hoja(n) { return SpreadsheetApp.getActive().getSheetByName(n); }
function filas(n) {
  var sh = hoja(n), last = sh.getLastRow();
  if (last < 2) return [];
  var cols = COLS[n], vals = sh.getRange(2, 1, last - 1, cols.length).getValues();
  return vals.map(function (v, i) { var o = {_fila: i + 2}; cols.forEach(function (c, j) { o[c] = v[j]; }); return o; });
}
function setear(n, fila, obj) {
  var sh = hoja(n), cols = COLS[n];
  Object.keys(obj).forEach(function (k) { var j = cols.indexOf(k); if (j >= 0) sh.getRange(fila, j + 1).setValue(obj[k]); });
}
function agregar(n, obj) { (hoja(n) || asegurarHoja(n)).appendRow(COLS[n].map(function (c) { return obj[c] === undefined ? '' : obj[c]; })); }
function cfg() {
  var o = {};
  filas(H.config).forEach(function (r) { o[r.clave] = String(r.valor); });
  if (o.whatsapp) o.whatsapp = waNorm(o.whatsapp);   // aunque esté cargado con espacios o el 15, los links salen bien
  return o;
}
function num(v) { var x = Number(String(v).replace(/[^\d.\-]/g, '')); return isFinite(x) ? x : 0; }
function pedido(id) { var p = filas(H.pedidos).filter(function (x) { return x.id === id; })[0]; if (!p) throw new Error('No existe el pedido ' + id); return p; }
function ahora() { return new Date(); }
function fechaTxt(v) { return v instanceof Date ? fmtFecha(v) : String(v || ''); }   // fechas de la planilla en dd/mm/aaaa (18/12/2026: salían en inglés)
function fmtFecha(d) { return d ? Utilities.formatDate(new Date(d), TZ, 'dd/MM/yyyy HH:mm') : ''; }
function plata(v) { return '$' + Math.round(num(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

function productos(c) {
  c = c || cfg();
  function lineas(t) { return String(t || '').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(String); }
  var l = [{id: 'doble', nombre: c.producto || 'Funda tipo canasto', tarjeta: num(c.precio_tarjeta), transferencia: num(c.precio_transferencia), activo: true, sub: c.sub1 || '', medidas: lineas(c.medidas1)}];
  l.push({id: 'individual', nombre: c.producto2 || 'Funda tipo canasto individual', tarjeta: num(c.precio2_tarjeta), transferencia: num(c.precio2_transferencia), activo: c.activo2 === 'SI', sub: c.sub2 || '', medidas: lineas(c.medidas2)});
  if (preciosPromoVigentes(c)) [['', l[0]], ['2', l[1]]].forEach(function (x) {   // promo con precio rebajado (14/12/2026): el de siempre queda como "antes" (tachado)
    var p = x[1], tj = num(c['promo_precio' + x[0] + '_tarjeta']), tr = num(c['promo_precio' + x[0] + '_transferencia']);
    if (tj > 0 && tj < p.tarjeta) { p.antes_tarjeta = p.tarjeta; p.tarjeta = tj; }
    if (tr > 0 && tr < p.transferencia) { p.antes_transferencia = p.transferencia; p.transferencia = tr; }
  });
  return l;
}
/* Los precios de promo valen solo entre promo_desde y promo_hasta (inclusive). Sin fecha de fin no se aplican, así nunca quedan para siempre. */
function preciosPromoVigentes(c) {
  var t = ahora(), de = diaCfg(c.promo_desde), ha = diaCfg(c.promo_hasta, true);
  return !!ha && t <= ha && (!de || t >= de);
}
function itemsDe(p) {
  if (p.items) { try { var j = JSON.parse(p.items); if (Array.isArray(j) && j.length) return j; } catch (e) {} }
  return [{producto: 'doble', cantidad: num(p.cantidad) || 1}];
}
function stock() {
  var t = ahora(), out = {};
  ['doble', 'individual'].forEach(function (id) { out[id] = {ingresado: 0, ajustes: 0, vendidas: 0, reservadas: 0, disponible: 0}; });
  filas(H.mov).forEach(function (m) {
    var id = m.producto === 'individual' ? 'individual' : 'doble', c = num(m.cantidad);
    if (m.tipo === 'ingreso') out[id].ingresado += c; else out[id].ajustes += c;
  });
  filas(H.pedidos).forEach(function (p) {
    var vend = VENDIDO.indexOf(p.estado) >= 0, res = RESERVA.indexOf(p.estado) >= 0 && (p.vence ? new Date(p.vence) > t : esFuera(p));
    if (!vend && !res) return;
    itemsDe(p).forEach(function (it) { var id = it.producto === 'individual' ? 'individual' : 'doble'; if (vend) out[id].vendidas += num(it.cantidad); else out[id].reservadas += num(it.cantidad); });
  });
  Object.keys(out).forEach(function (id) { var o = out[id]; o.disponible = o.ingresado + o.ajustes - o.vendidas - o.reservadas; });
  return out;
}
/* ================= PÚBLICO ================= */
function publicoConfig(r) {
  var c = cfg(), s = stock();
  var vista = r.vista && c.clave_vista && String(r.vista) === c.clave_vista;
  var prods = productos(c).filter(function (p) { return p.activo; }).map(function (p) {
    return {id: p.id, nombre: p.nombre, precio_tarjeta: p.tarjeta, precio_transferencia: p.transferencia, antes_tarjeta: p.antes_tarjeta || 0, antes_transferencia: p.antes_transferencia || 0, disponible: Math.max(0, s[p.id].disponible), sub: p.sub, medidas: p.medidas};
  });
  var pd = prods.filter(function (p) { return p.id === 'doble'; })[0] || {};
  return {
    abierta: c.tienda_abierta === 'SI' || !!vista, publica: c.tienda_abierta === 'SI',
    vista: !!vista && c.tienda_abierta !== 'SI',   // el cartel de vista previa solo con la tienda cerrada al público
    precio_tarjeta: pd.precio_tarjeta || num(c.precio_tarjeta), precio_transferencia: pd.precio_transferencia || num(c.precio_transferencia),
    cuotas: num(c.cuotas_max), whatsapp: c.whatsapp, producto: c.producto, valor_envio: num(c.valor_envio),
    disponible: Math.max(0, s.doble.disponible), productos: prods, media: listaMedia(), promo: promoActiva(c, !!vista)
  };
}
/* Promo en la web (23/11/2026): el dueño carga texto, código y fechas en Configuración; se muestra sola entre esas fechas.
   Con el link de vista previa se ve también antes de empezar (para revisarla), nunca después de terminar. */
function diaCfg(v, fin) {
  var d = null;
  if (v instanceof Date) d = new Date(v.getFullYear(), v.getMonth(), v.getDate());
  else { var m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/) || null, m2 = String(v || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (m) d = new Date(+m[1], +m[2] - 1, +m[3]); else if (m2) d = new Date(+m2[3], +m2[2] - 1, +m2[1]); }
  if (d && fin) d = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59);
  return d;
}
function promoActiva(c, vista) {
  var txt = limpiar(c.promo_texto, 140); if (!txt) return null;
  var t = ahora(), de = diaCfg(c.promo_desde), ha = diaCfg(c.promo_hasta, true);
  if (ha && t > ha) return null;
  if (de && t < de && !vista) return null;
  return {texto: txt, codigo: limpiar(c.promo_codigo, 30).toUpperCase().replace(/[^A-Z0-9]/g, '')};
}
function limpiar(v, max) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max || 120); }
function validar(r) {
  var d = {
    nombre: limpiar(r.nombre, 60), apellido: limpiar(r.apellido, 60), dni: limpiar(r.dni, 12).replace(/\D/g, ''),
    email: limpiar(r.email, 100).toLowerCase(), cel_cod: limpiar(r.cel_cod, 5).replace(/\D/g, ''),
    cel_num: limpiar(r.cel_num, 10).replace(/\D/g, ''), entrega: r.entrega === 'sucursal' ? 'sucursal' : 'domicilio',
    calle: limpiar(r.calle, 80), numero: limpiar(r.numero, 10), piso: limpiar(r.piso, 5), depto: limpiar(r.depto, 5),
    prov_loc_cp: limpiar(r.prov_loc_cp, 120), sucursal: limpiar(r.sucursal, 80), observaciones: limpiar(r.observaciones, 200),
    pago: r.pago === 'tarjeta' ? 'tarjeta' : 'transferencia', cantidad: 0
  };
  var lista = Array.isArray(r.items) && r.items.length ? r.items : [{producto: 'doble', cantidad: r.cantidad}];
  var items = [];
  lista.forEach(function (it) {
    var id = it.producto === 'individual' ? 'individual' : 'doble', q = Math.max(0, Math.min(5, Math.floor(num(it.cantidad))));
    if (!q) return;
    var ya = items.filter(function (x) { return x.producto === id; })[0];
    if (ya) ya.cantidad = Math.min(5, ya.cantidad + q); else items.push({producto: id, cantidad: q});
  });
  if (!items.length) throw new Error('El carrito está vacío.');
  d.items = items;
  d.cantidad = items.reduce(function (a, x) { return a + x.cantidad; }, 0);
  var falta = [];
  ['nombre','apellido','dni','email','cel_cod','cel_num'].forEach(function (k) { if (!d[k]) falta.push(k); });
  if (d.entrega === 'domicilio') ['calle','numero','prov_loc_cp'].forEach(function (k) { if (!d[k]) falta.push(k); });
  else { if (!d.sucursal) falta.push('sucursal'); ['calle','numero','piso','depto','observaciones'].forEach(function (k) { d[k] = ''; }); }
  if (falta.length) throw new Error('Faltan datos: ' + falta.join(', '));
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) throw new Error('El email no es válido.');
  if (d.dni.length < 7) throw new Error('Revisá el DNI.');
  return d;
}

/**
 * Identificador de pedido: LP-AAMMDD-NNN.
 * Se ejecuta dentro de conLock() (LockService) para impedir duplicados.
 * El contador se calcula a partir de los pedidos guardados y se reinicia cada día.
 * Los IDs históricos con sufijo alfanumérico se conservan sin alteraciones.
 */
function siguienteIdPedido(fecha) {
  var prefijo = 'LP-' + Utilities.formatDate(fecha, TZ, 'yyMMdd') + '-';
  var maximo = 0;
  filas(H.pedidos).forEach(function (p) {
    var id = String(p.id || '');
    if (id.indexOf(prefijo) !== 0) return;
    var sufijo = id.slice(prefijo.length);
    if (/^\d{3}$/.test(sufijo)) maximo = Math.max(maximo, Number(sufijo));
  });
  if (maximo >= 999) throw new Error('Se alcanzó el máximo de 999 pedidos para este día.');
  return prefijo + String(maximo + 1).padStart(3, '0');
}

function crearPedido(r) {
  var c = cfg();
  if (c.tienda_abierta !== 'SI' && !(r.vista && r.vista === c.clave_vista)) throw new Error('La tienda todavía no está abierta.');
  var d = validar(r), s = stock(), prods = productos(c), total = 0;
  d.items.forEach(function (it) {
    var pr = prods.filter(function (x) { return x.id === it.producto; })[0];
    if (!pr || !pr.activo) throw new Error('Ese producto no está disponible.');
    var disp = s[it.producto].disponible;
    if (disp < it.cantidad) throw new Error(disp > 0 ? 'De ' + pr.nombre + ' solo quedan ' + disp + ' unidades.' : 'Nos quedamos sin stock de ' + pr.nombre + '. Dejanos tu mail y te avisamos.');
    it.nombre = pr.nombre;
    it.precio = d.pago === 'tarjeta' ? pr.tarjeta : pr.transferencia;
    it.precio_tarjeta = pr.tarjeta;
    total += it.precio * it.cantidad;
  });
  var cuponOk = null, descuento = 0;
  if (r.cupon) {
    var cup = validarCupon(r.cupon, d.email);
    if (d.pago === 'transferencia') {
      cuponOk = cup;
      descuento = descuentoCupon(cuponOk, total, d.items.reduce(function (a, it) { return a + num(it.cantidad); }, 0));
      total = total - descuento;
    } else if (cup.tarjeta) {
      // con tarjeta el descuento va dentro del precio de cada funda, así Mercado Pago cobra lo mismo que dice la web (23/11/2026)
      cuponOk = cup; total = 0;
      d.items.forEach(function (it) {
        var du = num(cup.monto) > 0 ? Math.min(it.precio, Math.round(num(cup.monto))) : Math.round(it.precio * num(cup.porcentaje) / 100);
        it.precio = it.precio - du; descuento += du * it.cantidad; total += it.precio * it.cantidad;
      });
    }
  }
  var fechaPedido = ahora();
  var id = siguienteIdPedido(fechaPedido);
  var horas = num(d.pago === 'tarjeta' ? c.reserva_tarjeta_horas : c.reserva_transferencia_horas) || 48;
  var vence = new Date(ahora().getTime() + horas * 3600000);
  var p = Object.assign({}, d, {id: id, fecha: fechaPedido, estado: d.pago === 'tarjeta' ? 'pendiente_mp' : 'reserva', total: total, vence: vence, items: JSON.stringify(d.items),
    cupon: cuponOk ? cuponOk.codigo : '', descuento: descuento || ''});
  agregar(H.pedidos, p);
  try { upsertCarrito(d.email, {nombre: d.nombre, apellido: d.apellido, cel: d.cel_cod + ' ' + d.cel_num, items: JSON.stringify(d.items), estado: 'pedido', pedido: id, origen: d.pago === 'tarjeta' ? 'tarjeta' : 'transferencia'}); } catch (e) {}
  if (d.pago === 'tarjeta') {
    try {
      var pref = crearPreferencia(p, c, r.vista);
      setear(H.pedidos, pedido(id)._fila, {mp_preferencia: pref.id});
      return {id: id, pago: 'tarjeta', init_point: pref.init_point};
    } catch (err) {
      setear(H.pedidos, pedido(id)._fila, {estado: 'cancelado', notas: 'Error MP: ' + err.message});
      throw new Error('No pudimos conectar con Mercado Pago. Probá de nuevo o elegí transferencia.');
    }
  }
  mailCompraTransferencia(p, c);
  avisoDueño('Nuevo pedido por transferencia ' + id, p, c);
  return {id: id, pago: 'transferencia', total: p.total, descuento: descuento, cupon: cuponOk ? cuponOk.codigo : '', vence: fmtFecha(vence), transferencia: datosTransferencia(c)};
}
/* ================= VENTA POR FUERA DE LA WEB =================
   La carga el dueño desde el panel (Ventas → Nueva venta). Para el cliente es igual que una compra
   en la web: mismos datos, mismos mails, misma planilla de Andreani. Cambia solo la gestión:
   precio libre, cualquier medio de pago, entrega en mano posible, y no se le avisa a Meta
   ni cuenta como venta de un anuncio. */
var MEDIOS = {efectivo: 'efectivo', transferencia: 'transferencia', tarjeta: 'tarjeta', otro: 'otro medio'};
function esFuera(p) { var o = String(p.origen || ''); return o === 'fuera' || o === 'mayorista'; }   // los mayoristas se manejan igual: sin vencimiento, sin Meta
function esMayorista(p) { return String(p.origen || '') === 'mayorista'; }
function esMano(p) { return String(p.entrega || '') === 'mano'; }
function ventaManual(r) {
  var c = cfg(), s = stock(), prods = productos(c);
  var medio = MEDIOS[r.medio] ? r.medio : 'transferencia', entrega = ['domicilio', 'sucursal', 'mano'].indexOf(r.entrega) >= 0 ? r.entrega : 'domicilio';
  var d = {
    nombre: limpiar(r.nombre, 60), apellido: limpiar(r.apellido, 60), dni: limpiar(r.dni, 12).replace(/\D/g, ''),
    email: limpiar(r.email, 100).toLowerCase(), cel_cod: limpiar(r.cel_cod, 5).replace(/\D/g, ''), cel_num: limpiar(r.cel_num, 10).replace(/\D/g, ''),
    entrega: entrega, calle: limpiar(r.calle, 80), numero: limpiar(r.numero, 10), piso: limpiar(r.piso, 5), depto: limpiar(r.depto, 5),
    prov_loc_cp: limpiar(r.prov_loc_cp, 120), sucursal: limpiar(r.sucursal, 80), observaciones: limpiar(r.observaciones, 200),
    pago: medio === 'tarjeta' ? 'tarjeta' : 'transferencia', medio: medio, origen: 'fuera', canal: limpiar(r.canal, 40), bonificacion: limpiar(r.bonificacion, 80)
  };
  var falta = [];
  ['nombre', 'apellido', 'email', 'cel_cod', 'cel_num'].forEach(function (k) { if (!d[k]) falta.push(k); });
  if (entrega !== 'mano') { if (!d.dni) falta.push('dni'); }
  if (entrega === 'domicilio') ['calle', 'numero', 'prov_loc_cp'].forEach(function (k) { if (!d[k]) falta.push(k); });
  if (entrega === 'sucursal') { if (!d.sucursal) falta.push('sucursal'); }
  if (entrega !== 'domicilio') ['calle', 'numero', 'piso', 'depto'].forEach(function (k) { d[k] = ''; });
  if (entrega === 'mano') { d.prov_loc_cp = d.prov_loc_cp || ''; d.sucursal = ''; } else if (entrega === 'domicilio') d.sucursal = '';
  if (falta.length) throw new Error('Faltan datos: ' + falta.join(', '));
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) throw new Error('El email no es válido.');
  if (d.dni && d.dni.length < 7) throw new Error('Revisá el DNI.');
  var items = [], total = 0, lista = 0;
  (Array.isArray(r.items) ? r.items : []).forEach(function (it) {
    var id = it.producto === 'individual' ? 'individual' : 'doble', q = Math.max(0, Math.min(50, Math.floor(num(it.cantidad))));
    if (!q) return;
    var pr = prods.filter(function (x) { return x.id === id; })[0];
    if (!pr) throw new Error('Ese producto no existe.');
    var precio = Math.round(num(it.precio));
    if (!(precio > 0)) throw new Error('Poné el precio de ' + pr.nombre + '.');
    var disp = s[id].disponible;
    if (disp < q) throw new Error(disp > 0 ? 'De ' + pr.nombre + ' solo te quedan ' + disp + ' en stock.' : 'No tenés stock de ' + pr.nombre + '. Cargalo en Stock de fundas o recibí la tanda.');
    var web = d.pago === 'tarjeta' ? pr.tarjeta : pr.transferencia;
    items.push({producto: id, cantidad: q, nombre: pr.nombre, precio: precio, precio_tarjeta: pr.tarjeta});
    total += precio * q; lista += num(web) * q;
  });
  if (!items.length) throw new Error('Elegí qué vendiste.');
  var pagado = r.pagado !== false, entregado = pagado && entrega === 'mano' && !!r.entregado, ya = ahora();
  var p = Object.assign(d, {id: siguienteIdPedido(ya), fecha: ya, estado: entregado ? 'entregado' : pagado ? 'pagado' : 'reserva', items: JSON.stringify(items),
    cantidad: items.reduce(function (a, x) { return a + x.cantidad; }, 0), total: total, descuento: lista > total ? Math.round(lista - total) : '', vence: '',
    pagado_el: pagado ? ya : '', preparado: entregado ? ya : '', entregado_el: entregado ? ya : ''});
  agregar(H.pedidos, p);
  var mail = '';
  try { mailVentaFuera(p, c); mail = p.email; } catch (e) { mail = ''; console.error(e); }
  return {id: p.id, mail: mail};
}
/* ================= PEDIDOS MAYORISTAS (20/11/2026, pedido del dueño) =================
   Se cargan en el panel (Números → Mayoristas). Mientras están "pendiente" NO tocan el stock: puede que
   se manden a confeccionar y la web sigue vendiendo. Con "Sacar del stock" se crea un pedido en Pedidos
   (origen 'mayorista': sin vencimiento, sin Meta, sin mails al negocio) que descuenta las fundas y sigue
   por Hoy hasta el despacho. */
function itemsMay(x) { try { var j = JSON.parse(x.items || '[]'); return Array.isArray(j) ? j : []; } catch (e) { return []; } }
function nombreProdId(prods, id) { var p = prods.filter(function (x) { return x.id === id; })[0]; return p ? p.nombre : id; }
function mayoristasDatos() {
  var cons = hoja(H.mayoristas) ? filas(H.mayoristas).filter(function (x) { return x.estado !== 'borrada'; }).map(function (x) {   // 'borrada': no se borra la fila para no correr las demás (las cotizaciones guardan el número de fila)
    return {fila: x._fila, fecha: fmtFecha(x.fecha), nombre: String(x.nombre), apellido: String(x.apellido), negocio: String(x.negocio), localidad: String(x.localidad),
      whatsapp: String(x.whatsapp), email: String(x.email), doble: num(x.doble), individual: num(x.individual), mensaje: String(x.mensaje), estado: String(x.estado || 'nueva')};
  }).reverse() : [];
  var ped = hoja(H.mped) ? filas(H.mped).map(function (x) {
    var o = {}; COLS.PedidosMayoristas.forEach(function (k) { o[k] = x[k] instanceof Date ? fmtFecha(x[k]) : x[k]; });
    o.id = String(x.id); o.items = itemsMay(x); o.pagado = x.pagado === 'SI'; o.total = num(x.total); o.envio = num(x.envio); o.validez = num(x.validez); return o;
  }).reverse() : [];
  return {consultas: cons, pedidos: ped, prospectos: prospectosDatos()};
}
/* ---------- Prospectos (26/11/2026): pet shops y veterinarias a los que el dueño les escribe por WhatsApp desde el panel.
   El panel abre WhatsApp con el mensaje ya escrito (no manda nada solo). Estados: a_contactar → enviado → respondio → interesado → cliente / no.
   'contactado' = último mensaje mandado (para el recordatorio de volver a escribir). */
var PROSP_EST = ['a_contactar', 'enviado', 'respondio', 'interesado', 'cliente', 'no'];
function prospectosDatos() {
  if (!hoja(H.prosp)) return [];
  return filas(H.prosp).map(function (x) {
    return {id: String(x.id), creado: fmtFecha(x.creado), nombre: String(x.nombre), tipo: String(x.tipo), localidad: String(x.localidad), direccion: String(x.direccion),
      whatsapp: String(x.whatsapp), fuente: String(x.fuente), estado: PROSP_EST.indexOf(String(x.estado)) >= 0 ? String(x.estado) : 'a_contactar',
      contactado: x.contactado instanceof Date ? x.contactado.getTime() : (x.contactado ? new Date(x.contactado).getTime() || 0 : 0), notas: String(x.notas)};
  });
}
function prospectoLimpio(d) {
  return {nombre: limpiar(d.nombre, 80), tipo: limpiar(d.tipo, 30), localidad: limpiar(d.localidad, 60), direccion: limpiar(d.direccion, 100),
    whatsapp: limpiar(d.whatsapp, 30), fuente: limpiar(d.fuente, 120), notas: limpiar(d.notas, 300)};
}
function prospectoId() { return 'PR-' + Utilities.getUuid().slice(0, 8).toUpperCase(); }
function prospectoGuardar(r) {
  hojaOk(H.prosp);
  var d = prospectoLimpio(r.data || {});
  if (!d.nombre) throw new Error('Poné el nombre del negocio.');
  var id = String((r.data || {}).id || '');
  if (id) {
    var x = filas(H.prosp).filter(function (y) { return String(y.id) === id; })[0];
    if (!x) throw new Error('No encontré ese prospecto.');
    setear(H.prosp, x._fila, Object.assign(d, {actualizado: ahora()}));
    return {id: id};
  }
  id = prospectoId();
  agregar(H.prosp, Object.assign(d, {id: id, creado: ahora(), estado: 'a_contactar', actualizado: ahora()}));
  return {id: id};
}
function prospectoEstado(r) {
  var x = filas(H.prosp).filter(function (y) { return String(y.id) === String(r.id); })[0];
  if (!x) throw new Error('No encontré ese prospecto.');
  var e = String(r.estado);
  if (PROSP_EST.indexOf(e) < 0) throw new Error('Estado desconocido.');
  var c = {estado: e, actualizado: ahora()};
  if (r.mensaje) c.contactado = ahora();   // se le mandó un WhatsApp (primero o de seguimiento)
  if (r.notas != null) c.notas = limpiar(r.notas, 300);
  setear(H.prosp, x._fila, c);
  return {};
}
function prospectoBorrar(r) {
  var x = filas(H.prosp).filter(function (y) { return String(y.id) === String(r.id); })[0];
  if (x) hoja(H.prosp).deleteRow(x._fila);
  return {};
}
/* Pegar varios de una: una línea por negocio, "Nombre ; Localidad ; WhatsApp" (los datos que falten quedan vacíos).
   No repite: si el WhatsApp (o el nombre, si no tiene WhatsApp) ya está cargado, lo saltea. */
function prospectosImportar(r) {
  hojaOk(H.prosp);
  var ya = {}; filas(H.prosp).forEach(function (x) { ya[waNorm(x.whatsapp) || String(x.nombre).toLowerCase()] = 1; });
  var nuevos = [], rep = 0;
  String(r.texto || '').split(/\n/).forEach(function (l) {
    var p = l.split(/[;\t|]/).map(function (v) { return v.trim(); });
    if (!p[0]) return;
    var d = prospectoLimpio({nombre: p[0], localidad: p[1], whatsapp: p[2], tipo: p[3], fuente: 'Pegado en el panel'});
    var k = waNorm(d.whatsapp) || d.nombre.toLowerCase();
    if (ya[k]) { rep++; return; }
    ya[k] = 1;
    nuevos.push(Object.assign(d, {id: prospectoId(), creado: ahora(), estado: 'a_contactar', actualizado: ahora()}));
  });
  nuevos.forEach(function (o) { agregar(H.prosp, o); });
  return {agregados: nuevos.length, repetidos: rep};
}
function mayoristaGuardar(r) {
  var d = r.data || {}, prods = productos(cfg()), items = [];
  (Array.isArray(d.items) ? d.items : []).forEach(function (it) {
    var id = it.producto === 'individual' ? 'individual' : 'doble', q = Math.max(0, Math.min(500, Math.floor(num(it.cantidad)))), pr = Math.round(num(it.precio));
    if (!q) return;
    if (!(pr > 0)) throw new Error('Poné el precio de ' + nombreProdId(prods, id) + '.');
    items.push({producto: id, cantidad: q, precio: pr});
  });
  var o = {negocio: limpiar(d.negocio, 80), nombre: limpiar(d.nombre, 60), apellido: limpiar(d.apellido, 60), whatsapp: limpiar(d.whatsapp, 30), email: limpiar(d.email, 100).toLowerCase(),
    dni: limpiar(d.dni, 13).replace(/\D/g, ''), entrega: ['domicilio', 'sucursal', 'mano'].indexOf(d.entrega) >= 0 ? d.entrega : 'domicilio',
    calle: limpiar(d.calle, 80), numero: limpiar(d.numero, 10), piso: limpiar(d.piso, 5), depto: limpiar(d.depto, 5), prov_loc_cp: limpiar(d.prov_loc_cp, 120), sucursal: limpiar(d.sucursal, 80),
    items: JSON.stringify(items), envio: Math.max(0, Math.round(num(d.envio))), total: items.reduce(function (a, x) { return a + x.cantidad * x.precio; }, 0),
    pagado: d.pagado ? 'SI' : 'NO', consulta: limpiar(d.consulta, 10), notas: limpiar(d.notas, 300), actualizado: ahora(), validez: Math.max(0, Math.round(num(d.validez)))};
  var coti = d.cotizacion === true;   // cotización guardada (20/11/2026): no toca el stock; con "Pasar a pedido" queda pendiente
  asegurarHoja(H.mped);
  var x = d.id ? filas(H.mped).filter(function (y) { return String(y.id) === String(d.id); })[0] : null;
  if (d.id && !x) throw new Error('No existe el pedido ' + d.id);
  if (x && x.estado !== 'pendiente' && x.estado !== 'cotizacion') { setear(H.mped, x._fila, {notas: o.notas, actualizado: o.actualizado}); return {id: String(x.id)}; }   // ya salió del stock: solo las notas
  if (!items.length) throw new Error('Poné la cantidad de al menos una funda.');
  if (!coti && !o.negocio && !o.nombre) throw new Error('Poné el nombre del negocio o de quien compra.');
  if (x && coti) {   // retomar una cotización desde la calculadora: no se tocan los datos de contacto
    setear(H.mped, x._fila, {negocio: o.negocio, items: o.items, envio: o.envio, total: o.total, validez: o.validez, consulta: o.consulta || x.consulta, actualizado: o.actualizado});
    return {id: String(x.id)};
  }
  if (x) { var paso = x.estado === 'cotizacion'; setear(H.mped, x._fila, Object.assign(o, {estado: 'pendiente'})); if (paso) marcarConsultaMay(o.consulta || String(x.consulta || ''), 'pedido'); return {id: String(x.id)}; }
  var pre = 'MY-' + Utilities.formatDate(ahora(), TZ, 'yyMMdd') + '-', n = filas(H.mped).filter(function (y) { return String(y.id).indexOf(pre) === 0; }).length + 1;
  var id = pre + ('00' + n).slice(-3);
  agregar(H.mped, Object.assign({id: id, fecha: ahora(), estado: coti ? 'cotizacion' : 'pendiente', pedido: ''}, o));
  marcarConsultaMay(o.consulta, coti ? 'cotizada' : 'pedido');
  return {id: id};
}
function marcarConsultaMay(fila, estado) {
  if (!fila || !hoja(H.mayoristas)) return;
  var cs = filas(H.mayoristas).filter(function (y) { return String(y._fila) === String(fila); })[0];
  if (cs && !(estado === 'cotizada' && cs.estado === 'pedido')) setear(H.mayoristas, cs._fila, {estado: estado});
}
function mayoristaSacar(r) {
  var x = filas(H.mped).filter(function (y) { return String(y.id) === String(r.id); })[0];
  if (!x) throw new Error('No existe el pedido ' + r.id);
  if (x.estado !== 'pendiente') throw new Error('Ese pedido ya salió del stock.');
  var c = cfg(), s = stock(), prods = productos(c), items = itemsMay(x), falta = [], q = {};
  items.forEach(function (it) { q[it.producto] = (q[it.producto] || 0) + num(it.cantidad); });
  Object.keys(q).forEach(function (id) { var d = Math.max(0, s[id].disponible); if (d < q[id]) falta.push(nombreProdId(prods, id) + ': son ' + q[id] + ' y hay ' + d); });
  if (falta.length) throw new Error('No alcanza el stock (' + falta.join(' · ') + '). Recibí la tanda en el Taller o cargá las fundas en Stock de fundas.');
  var ya = ahora(), pagado = x.pagado === 'SI', cel = waNorm(x.whatsapp).replace(/^549/, '').replace(/\D/g, '');
  var it2 = items.map(function (it) { var pr = prods.filter(function (y) { return y.id === it.producto; })[0] || {}; return {producto: it.producto, cantidad: num(it.cantidad), nombre: pr.nombre || it.producto, precio: num(it.precio), precio_tarjeta: num(pr.tarjeta)}; });
  var p = {id: siguienteIdPedido(ya), fecha: ya, estado: pagado ? 'pagado' : 'reserva', pago: 'transferencia', medio: 'transferencia', origen: 'mayorista', canal: String(x.negocio || ''),
    nombre: String(x.nombre || x.negocio), apellido: String(x.apellido || (x.nombre ? x.negocio : '')), dni: String(x.dni || ''), email: '', cel_cod: '', cel_num: cel,
    entrega: String(x.entrega || 'domicilio'), calle: String(x.calle), numero: String(x.numero), piso: String(x.piso), depto: String(x.depto), prov_loc_cp: String(x.prov_loc_cp), sucursal: String(x.sucursal),
    observaciones: 'Pedido mayorista ' + x.id + (x.negocio ? ' · ' + x.negocio : ''), items: JSON.stringify(it2), cantidad: it2.reduce(function (a, y) { return a + y.cantidad; }, 0),
    total: num(x.total), descuento: '', vence: '', pagado_el: pagado ? ya : '', bonificacion: 'Precio mayorista', notas: String(x.notas || '')};
  agregar(H.pedidos, p);
  setear(H.mped, x._fila, {estado: 'enviado', pedido: p.id, actualizado: ya});
  return {id: p.id};
}
function mayoristaCancelar(r) {
  var x = filas(H.mped).filter(function (y) { return String(y.id) === String(r.id); })[0];
  if (!x) throw new Error('No existe el pedido ' + r.id);
  if (x.estado === 'cancelado') return {};
  if (x.pedido) {
    var p = filas(H.pedidos).filter(function (y) { return String(y.id) === String(x.pedido); })[0];
    if (p && ['despachado', 'entregado'].indexOf(p.estado) >= 0) throw new Error('El pedido ya salió (' + p.id + '): no se puede cancelar.');
    if (p) setear(H.pedidos, p._fila, {estado: 'cancelado'});   // las fundas vuelven al stock
  }
  setear(H.mped, x._fila, {estado: 'cancelado', actualizado: ahora()});
  return {};
}
function mayoristaConsulta(r) {
  var cs = filas(H.mayoristas).filter(function (y) { return String(y._fila) === String(r.fila); })[0];
  if (!cs) throw new Error('No encontré esa consulta.');
  if (['nueva', 'respondida', 'cotizada', 'archivada', 'pedido', 'borrada'].indexOf(r.estado) < 0) throw new Error('Estado de consulta desconocido: ' + r.estado);
  setear(H.mayoristas, cs._fila, {estado: r.estado});
  return {estado: r.estado};   // el panel lo revisa: un sistema viejo no devuelve nada (y antes dejaba la consulta como "nueva")
}
function detalleEntregaMano() { return 'En mano: la coordinamos con vos'; }
function mailVentaFuera(p, c) {   // el "¡Gracias por tu compra!" de una venta cargada desde el panel
  var cuerpo;
  if (p.estado === 'reserva') {
    var t = p.medio === 'transferencia' && (c.alias || c.cbu) ? '<div style="background:#F7F8F3;border:1px dashed #D9DCCF;border-radius:12px;padding:14px;margin:14px 0">' +
      (c.alias ? 'Alias: <b>' + esc(c.alias) + '</b><br>' : '') + (c.cbu ? 'CBU/CVU: <b>' + esc(c.cbu) + '</b><br>' : '') +
      (c.titular ? 'Titular: ' + esc(c.titular) + '<br>' : '') + (c.banco ? 'Banco: ' + esc(c.banco) + '<br>' : '') + 'Importe: <b>' + plata(p.total) + '</b></div>' : '';
    cuerpo = '<p>Te reservamos tu pedido. ' + (t ? 'Cuando puedas, transferí el importe:' : 'Apenas recibamos el pago te lo confirmamos.') + '</p>' + t +
      (t ? '<p>Mandanos el comprobante por WhatsApp indicando el número de pedido.</p>' : '');
  } else if (esMano(p)) {
    cuerpo = p.estado === 'entregado' ? '<p>Gracias por elegirnos. Esperamos que tu compañero de viaje disfrute su funda.</p>'
      : '<p>Ya tenemos tu pedido. Coordinamos la entrega con vos por WhatsApp.</p>';
  } else cuerpo = '<p>Ya estamos preparando tu pedido y te avisamos cuando salga, con el número de seguimiento.</p>';
  enviar(p.email, '¡Gracias por tu compra! Pedido ' + p.id, plantilla('¡Gracias, ' + esc(p.nombre) + '!', cuerpo + detalle(p, c), c), c);
}
function mailPagoFuera(p, c) {
  enviar(p.email, 'Recibimos tu pago · Pedido ' + p.id, plantilla('¡Pago recibido!',
    '<p>Hola ' + esc(p.nombre) + ', confirmamos tu pago. ' + (esMano(p) ? 'Coordinamos la entrega con vos por WhatsApp.' : 'Ya estamos preparando tu pedido y te avisamos cuando salga, con el número de seguimiento.') + '</p>' + detalle(p, c), c), c);
}
function mailFotoMano(p, c) {   // a los días de entregarla en mano: ¿cómo le quedó? + pedido de foto (lo mismo que recibe el de la web)
  enviar(p.email, '¿Cómo le quedó la funda? 🐾', plantilla('¡Gracias por elegirnos!',
    '<p>Hola ' + esc(p.nombre) + ', esperamos que tu compañero de viaje ya esté estrenando su funda.</p>' + pedidoFoto(p, c), c), c);
}
function enviarFotosMano() {
  var c = cfg(), t = ahora().getTime(), n = 0;
  filas(H.pedidos).forEach(function (p) {
    if (p.estado !== 'entregado' || !esMano(p) || p.consulta_el || !tsDe(p.entregado_el) || !emailOk(p.email)) return;
    if (t - tsDe(p.entregado_el) < 2 * DIA || MailApp.getRemainingDailyQuota() < 10) return;
    mailFotoMano(p, c); setear(H.pedidos, p._fila, {consulta_el: ahora()}); n++;
  });
  return n;
}
function hayStock(p) {
  var s = stock();
  return itemsDe(p).every(function (it) { return s[it.producto === 'individual' ? 'individual' : 'doble'].disponible >= num(it.cantidad); });
}
function textoItems(p, c) {
  var prods = productos(c);
  return itemsDe(p).map(function (it) {
    var pr = prods.filter(function (x) { return x.id === it.producto; })[0];
    return (it.nombre || (pr && pr.nombre) || 'Funda tipo canasto') + ' × ' + it.cantidad;
  }).join(', ');
}
function datosTransferencia(c) { return {alias: c.alias, cbu: c.cbu, titular: c.titular, banco: c.banco}; }

function reintentar(r) {
  var p = pedido(limpiar(r.id, 30)), c = cfg();
  if (String(p.email).toLowerCase() !== limpiar(r.email, 100).toLowerCase()) throw new Error('El email no coincide con el pedido.');
  if (p.pago !== 'tarjeta' || ['pendiente_mp','vencido'].indexOf(p.estado) < 0) throw new Error('Este pedido no se puede volver a pagar.');
  if (p.estado === 'vencido' && !hayStock(p)) throw new Error('Nos quedamos sin stock.');
  var horas = num(c.reserva_tarjeta_horas) || 2;
  p.vence = new Date(ahora().getTime() + horas * 3600000);
  var pref = crearPreferencia(p, c, r.vista);
  setear(H.pedidos, p._fila, {estado: 'pendiente_mp', vence: p.vence, mp_preferencia: pref.id});
  return {init_point: pref.init_point};
}

function estadoPedido(r) {
  var p = pedido(limpiar(r.id, 30)), c = cfg();
  var ok = r.email && String(p.email).toLowerCase() === limpiar(r.email, 100).toLowerCase();
  if (r.payment_id) {
    var pago = consultarPago(r.payment_id);
    if (pago && pago.external_reference === p.id) { ok = true; procesarPago(pago); p = pedido(p.id); }
  }
  if (!ok) throw new Error('No encontramos un pedido con esos datos.');
  var o = {id: p.id, estado: p.estado, pago: p.pago, total: num(p.total), tracking: String(p.tracking || ''),
           nombre: p.nombre, vence: fmtFecha(p.vence)};
  if (p.estado === 'reserva') o.transferencia = datosTransferencia(c);
  return o;
}

function guardarAviso(r) {
  var e = limpiar(r.email, 100).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw new Error('El email no es válido.');
  var ya = filas(H.avisos).some(function (a) { return a.email === e && a.avisado !== 'SI'; });
  if (!ya) agregar(H.avisos, {fecha: ahora(), email: e, avisado: 'NO'});
  return {};
}

/* Consulta de venta por mayor desde la web (19/11/2026, pedido del dueño: que le llegue por mail y quede registro,
   en vez de tener que contestar al toque por WhatsApp). Se guarda en la hoja Mayoristas y le llega un mail;
   respondiendo ese mail le contesta al negocio (si dejó su mail). */
function consultaMayorista(r) {
  if (limpiar(r.web, 50)) return {};   // campo trampa: lo completan solo los robots
  var cache = CacheService.getScriptCache(), n = num(cache.get('mayoristas_hora'));
  if (n >= 20) throw new Error('Recibimos muchas consultas seguidas. Probá de nuevo en un rato o escribinos por WhatsApp.');
  var d = {nombre: limpiar(r.nombre, 60), apellido: limpiar(r.apellido, 60), negocio: limpiar(r.negocio, 80), localidad: limpiar(r.localidad, 80),
    whatsapp: limpiar(r.whatsapp, 30), email: limpiar(r.email, 100).toLowerCase(), doble: Math.max(0, Math.floor(num(r.doble))), individual: Math.max(0, Math.floor(num(r.individual))),
    mensaje: limpiar(r.mensaje, 600)};
  if (!d.nombre) throw new Error('Poné tu nombre.');
  if (String(d.whatsapp).replace(/\D/g, '').length < 8) throw new Error('Poné un WhatsApp válido, con característica.');
  if (d.email && !emailOk(d.email)) throw new Error('El email no es válido.');
  if (d.doble + d.individual < 1) throw new Error('Decinos cuántas fundas te interesan.');
  cache.put('mayoristas_hora', String(n + 1), 3600);
  asegurarHoja(H.mayoristas);
  agregar(H.mayoristas, Object.assign({fecha: ahora(), estado: 'nueva'}, d));
  var c = cfg();
  if (emailOk(c.email_aviso) && MailApp.getRemainingDailyQuota() > 0) {
    var wa = waNorm(d.whatsapp), tot = d.doble + d.individual;
    var cuerpo = '<p><b>' + esc(d.nombre + ' ' + d.apellido) + '</b>' + (d.negocio ? ' · ' + esc(d.negocio) : '') + (d.localidad ? ' · ' + esc(d.localidad) : '') + '</p>'
      + '<p>Quiere <b>' + tot + ' funda' + (tot > 1 ? 's' : '') + '</b>: ' + d.doble + ' de 2 plazas y ' + d.individual + ' de 1 plaza.</p>'
      + (d.mensaje ? '<p>Mensaje: ' + esc(d.mensaje) + '</p>' : '')
      + '<p>WhatsApp: ' + (wa ? '<a href="https://wa.me/' + wa + '" style="color:#4E5B3A">' + esc(d.whatsapp) + '</a>' : esc(d.whatsapp)) + (d.email ? '<br>Email: ' + esc(d.email) + ' (respondé este mail y le llega a él)' : '') + '</p>'
      + '<p>La propuesta para mandarle sale del panel: Precios y rentabilidad → Venta mayorista → Imprimir propuesta. Todas las consultas quedan en la hoja Mayoristas.</p>';
    MailApp.sendEmail({to: c.email_aviso, subject: 'Consulta por mayor: ' + (d.negocio || d.nombre) + ' (' + tot + ' fundas)', htmlBody: plantilla('Consulta por mayor', cuerpo, c), name: 'Los Perrines', replyTo: d.email || c.email_aviso});
  }
  return {};
}

function arrepentimiento(r) {
  var c = cfg(), id = limpiar(r.id, 30), email = limpiar(r.email, 100).toLowerCase();
  var p = filas(H.pedidos).filter(function (x) { return x.id === id && String(x.email).toLowerCase() === email; })[0];
  if (!p) throw new Error('No encontramos un pedido con ese número y email.');
  var codigo = 'ARR-' + Utilities.getUuid().slice(0, 6).toUpperCase();
  setear(H.pedidos, p._fila, {notas: (p.notas ? p.notas + ' | ' : '') + 'Arrepentimiento ' + codigo + ' ' + fmtFecha(ahora())});
  enviar(email, 'Recibimos tu solicitud de arrepentimiento', plantilla('Recibimos tu solicitud',
    '<p>Hola ' + esc(p.nombre) + ', registramos tu pedido de arrepentimiento para la compra <b>' + p.id + '</b>.</p>' +
    '<p>Código de la solicitud: <b>' + codigo + '</b>. Te vamos a contactar para coordinar la devolución sin costo.</p>', c), c);
  if (c.email_aviso) enviar(c.email_aviso, 'Arrepentimiento ' + p.id + ' (' + codigo + ')', plantilla('Solicitud de arrepentimiento',
    '<p>Pedido <b>' + p.id + '</b> de ' + esc(p.nombre + ' ' + p.apellido) + ' (' + esc(email) + ').</p>', c), c);
  return {codigo: codigo};
}

/* ================= MERCADO PAGO ================= */
function tokenMP() {
  var t = PropertiesService.getScriptProperties().getProperty('MP_ACCESS_TOKEN');
  if (!t) throw new Error('Falta MP_ACCESS_TOKEN en Propiedades del script.');
  return t;
}
function crearPreferencia(p, c, vista) {
  var base = (c.url_web || '').replace(/\/$/, '');
  var vuelta = base + '/?pedido=' + encodeURIComponent(p.id) + (vista ? '&vista=' + encodeURIComponent(vista) : '');
  var body = {
    items: itemsDe(p).map(function (it) {
      var pr = productos(c).filter(function (x) { return x.id === it.producto; })[0] || productos(c)[0];
      return {id: 'funda-' + pr.id, title: pr.nombre, quantity: num(it.cantidad), unit_price: num(it.precio) || pr.tarjeta, currency_id: 'ARS'};   // it.precio ya trae el código, si hay
    }),
    payer: {name: p.nombre, surname: p.apellido, email: p.email},
    external_reference: p.id,
    back_urls: {success: vuelta, pending: vuelta, failure: vuelta},
    auto_return: 'approved',
    notification_url: ScriptApp.getService().getUrl() + '?mp=1',
    statement_descriptor: 'LOSPERRINES',
    payment_methods: {installments: num(c.cuotas_max) || 1, excluded_payment_types: [{id: 'ticket'}, {id: 'atm'}]},
    expires: true,
    expiration_date_to: Utilities.formatDate(new Date(p.vence), TZ, "yyyy-MM-dd'T'HH:mm:ss.SSSXXX")
  };
  var res = UrlFetchApp.fetch('https://api.mercadopago.com/checkout/preferences', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: {Authorization: 'Bearer ' + tokenMP()}, payload: JSON.stringify(body)
  });
  var j = JSON.parse(res.getContentText() || '{}');
  if (res.getResponseCode() >= 300 || !j.init_point) throw new Error(j.message || ('HTTP ' + res.getResponseCode()));
  return j;
}
function consultarPago(id) {
  id = String(id).replace(/\D/g, '');
  if (!id) return null;
  var res = UrlFetchApp.fetch('https://api.mercadopago.com/v1/payments/' + id, {
    headers: {Authorization: 'Bearer ' + tokenMP()}, muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) return null;
  return JSON.parse(res.getContentText());
}
function webhookMP(e) {
  try {
    var body = {};
    try { body = JSON.parse((e.postData && e.postData.contents) || '{}'); } catch (x) {}
    var tipo = body.type || e.parameter.type || e.parameter.topic;
    var id = (body.data && body.data.id) || e.parameter['data.id'] || (tipo === 'payment' ? e.parameter.id : '');
    if (tipo === 'payment' && id) {
      var pago = consultarPago(id);
      if (pago) conLock(function () { procesarPago(pago); });
    }
  } catch (err) { console.error(err); }
  return out({ok: true});
}
function procesarPago(pago) {
  if (!pago || !pago.external_reference) return;
  var p = filas(H.pedidos).filter(function (x) { return x.id === pago.external_reference; })[0];
  if (!p) return;
  if (pago.status === 'approved' && ['pendiente_mp','vencido','cancelado'].indexOf(p.estado) >= 0) {
    var c = cfg(), sinStock = p.estado !== 'pendiente_mp' && !hayStock(p);
    setear(H.pedidos, p._fila, {estado: 'pagado', pagado_el: ahora(), mp_pago: String(pago.id), total: num(pago.transaction_amount) || p.total,
      notas: sinStock ? (p.notas ? p.notas + ' | ' : '') + 'PAGÓ DESPUÉS DE VENCER Y NO HABÍA STOCK: coordinar con el cliente' : p.notas});
    if (sinStock && c.email_aviso) enviar(c.email_aviso, 'URGENTE: pago aprobado sin stock · ' + p.id, plantilla('Pago aprobado sin stock',
      '<p>El pedido <b>' + p.id + '</b> se pagó con tarjeta después de que venció la reserva y ya no hay stock para cubrirlo. Contactá al cliente para coordinar la entrega o la devolución.</p>', c), c);
    p.estado = 'pagado'; p.total = num(pago.transaction_amount) || p.total;
    mailPagoTarjeta(p, c);
    compraMeta(p, c);
    avisoVendedor(p, c);
    avisoDueño('Pago con tarjeta aprobado ' + p.id, p, c);
    marcarCarritoPorPedido(p.id, 'compro');
  } else if (!p.mp_pago) {
    setear(H.pedidos, p._fila, {mp_pago: String(pago.id) + ' (' + pago.status + ')'});
  }
}

/* ================= PANEL ================= */
function login(r) {
  var pass = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD');
  if (!pass) throw new Error('Falta ADMIN_PASSWORD en Propiedades del script.');
  var cache = CacheService.getScriptCache(), fallos = num(cache.get('login_fallos'));
  if (fallos >= 8) throw new Error('Demasiados intentos fallidos. Esperá 15 minutos y probá de nuevo.');
  Utilities.sleep(400 + fallos * 400);
  if (String(r.password || '') !== pass) {
    cache.put('login_fallos', String(fallos + 1), 900);
    throw new Error('Contraseña incorrecta.');
  }
  cache.remove('login_fallos');
  var t = Utilities.getUuid() + Utilities.getUuid();
  CacheService.getScriptCache().put('adm_' + t, '1', 21600);
  return {token: t};
}
function auth(r) {
  if (!r.token || !CacheService.getScriptCache().get('adm_' + r.token)) throw new Error('SESION');
}
function resumen() {
  conLock(vencerReservas);
  var c = cfg(), s = stock(), mes = Utilities.formatDate(ahora(), TZ, 'yyyyMM');
  var t = ahora().getTime(), props = PropertiesService.getScriptProperties();
  var ped = filas(H.pedidos).map(function (p) {
    var o = {}; COLS.Pedidos.forEach(function (k) { o[k] = (p[k] instanceof Date) ? fmtFecha(p[k]) : p[k]; });
    o._ts = new Date(p.fecha).getTime(); o._vence_ts = p.vence ? new Date(p.vence).getTime() : 0; o._items = textoItems(p, c);
    o._etapa = etapaDe(p, t); o._alerta = o._etapa ? alertaDe(p, o._etapa, t, c) : null; return o;
  }).sort(function (a, b) { return b._ts - a._ts; });
  var v = {unidades: 0, total: 0, transferencia: 0, tarjeta: 0};
  filas(H.pedidos).forEach(function (p) {
    if (VENDIDO.indexOf(p.estado) < 0 || Utilities.formatDate(new Date(p.fecha), TZ, 'yyyyMM') !== mes) return;
    v.unidades += num(p.cantidad); v.total += num(p.total); v[p.pago] += num(p.total);
  });
  return {
    stock: s, ventasMes: v, pedidos: ped, config: c, mayoristas: mayoristasDatos(),
    movimientos: filas(H.mov).map(function (m) { return {fecha: fmtFecha(m.fecha), tipo: m.tipo, cantidad: num(m.cantidad), motivo: m.motivo, producto: m.producto === 'individual' ? 'individual' : 'doble'}; }).reverse(),
    productos: productos(c),
    avisos: filas(H.avisos).filter(function (a) { return a.avisado !== 'SI'; }).map(function (a) { return a.email; }),
    urlVista: (c.url_web || '').replace(/\/$/, '') + '/?vista=' + c.clave_vista,
    tokenMP: !!props.getProperty('MP_ACCESS_TOKEN'),
    meta: {token: !!props.getProperty('META_CAPI_TOKEN'), ok: props.getProperty('meta_ok') || '', error: props.getProperty('meta_error') || ''},
    media: listaMedia(),
    oficina: 2,   // 1 = pantalla Hoy; 2 = además, confirmación de entrega
    ventaManual: 1,   // Ventas → Nueva venta (ventas por fuera de la web)
    ultimoResumen: props.getProperty('resumen_ultimo') ? fmtFecha(new Date(num(props.getProperty('resumen_ultimo')))) : ''
  };
}
function marcarPagado(id) {
  var p = pedido(id), c = cfg();
  if (['reserva','vencido','pendiente_mp'].indexOf(p.estado) < 0) throw new Error('El pedido ya no está pendiente de pago.');
  if (p.estado === 'vencido' && !hayStock(p)) throw new Error('No hay stock para este pedido vencido.');
  setear(H.pedidos, p._fila, {estado: 'pagado', pagado_el: ahora()});
  p.estado = 'pagado';
  marcarCarritoPorPedido(p.id, 'compro');
  if (esFuera(p)) { setear(H.pedidos, p._fila, {vence: ''}); mailPagoFuera(p, c); return {}; }   // vendida por fuera: no vino de un anuncio, no se avisa a Meta
  if (p.pago === 'transferencia') mailPagoTransferencia(p, c); else mailPagoTarjeta(p, c);
  compraMeta(p, c);
  avisoVendedor(p, c);
  return {};
}
function despachar(id, tracking) {
  var p = pedido(id), c = cfg(), t = String(tracking || '').replace(/\s/g, '');
  if (!/^\d{6,}$/.test(t)) throw new Error('El número de seguimiento tiene que ser solo números.');
  if (esMano(p)) throw new Error('El pedido ' + id + ' se entrega en mano: marcalo como entregado.');
  if (['pagado','exportado','despachado'].indexOf(p.estado) < 0) throw new Error(p.estado === 'entregado' ? 'El pedido ' + id + ' ya figura entregado.' : 'Solo se despachan pedidos pagados.');
  setear(H.pedidos, p._fila, {estado: 'despachado', tracking: t, despachado_el: ahora()});
  p.tracking = t;
  mailDespacho(p, c);
  return {};
}
function cambiarEstado(id, estado) { setear(H.pedidos, pedido(id)._fila, {estado: estado}); return {}; }
function guardarNota(id, nota) { setear(H.pedidos, pedido(id)._fila, {notas: limpiar(nota, 300)}); return {}; }
function reenviar(id) {
  var p = pedido(id), c = cfg();
  if (esFuera(p) && (p.estado === 'reserva' || p.estado === 'pagado' || (esMano(p) && p.estado === 'entregado'))) { mailVentaFuera(p, c); return {}; }
  if (p.estado === 'despachado' || p.estado === 'entregado') mailDespacho(p, c);
  else if (VENDIDO.indexOf(p.estado) >= 0) { if (p.pago === 'transferencia') mailPagoTransferencia(p, c); else mailPagoTarjeta(p, c); }
  else if (p.estado === 'reserva') mailCompraTransferencia(p, c);
  else throw new Error('No hay mail para reenviar en este estado.');
  return {};
}
function movimiento(r) {
  var cant = Math.floor(num(r.cantidad));
  if (!cant) throw new Error('Cantidad inválida.');
  var motivo = limpiar(r.motivo, 120);
  if (!motivo) throw new Error('Escribí el motivo.');
  var tipo = r.tipo === 'ingreso' ? 'ingreso' : 'ajuste';
  if (tipo === 'ingreso' && cant < 0) throw new Error('Un ingreso no puede ser negativo.');
  agregar(H.mov, {fecha: ahora(), tipo: tipo, cantidad: cant, motivo: motivo, producto: r.producto === 'individual' ? 'individual' : 'doble'});
  return {};
}
function avisarStock() {
  var c = cfg(), s = stock();
  if (s.doble.disponible <= 0 && s.individual.disponible <= 0) throw new Error('Todavía no hay stock disponible.');
  var n = 0, cupo = MailApp.getRemainingDailyQuota() - 5, faltan = 0;
  filas(H.avisos).forEach(function (a) {
    if (a.avisado === 'SI') return;
    if (n >= cupo) { faltan++; return; }
    enviar(a.email, '¡Volvieron las fundas de Los Perrines!', plantilla('Ya hay stock',
      '<p>Nos pediste que te avisemos: ya tenemos stock de nuevo.</p>' +
      boton(c.url_web, 'Comprar ahora'), c), c);
    setear(H.avisos, a._fila, {avisado: 'SI'}); n++;
  });
  return {avisados: n, faltan: faltan};
}
/* "Avisame cuando vuelva" automático: apenas la tienda está abierta al público y hay fundas disponibles.
   Corre al recibir una tanda, al cargar stock, al abrir la tienda y cada hora (por si quedaron pendientes
   por el límite diario de mails). Si falla, no frena la acción que lo llamó. */
function avisarStockAuto() {
  try {
    var c = cfg(), s = stock();
    if (c.tienda_abierta !== 'SI') return;
    if (s.doble.disponible <= 0 && s.individual.disponible <= 0) return;
    if (!filas(H.avisos).some(function (a) { return a.avisado !== 'SI'; })) return;
    var r = avisarStock();
    if (r.avisados && emailOk(c.email_aviso)) enviar(c.email_aviso, 'Les avisé a ' + r.avisados + ' persona' + (r.avisados > 1 ? 's' : '') + ' que volvió el stock',
      plantilla('Avisos de stock enviados', '<p>Les mandé el mail de “¡Volvieron las fundas!” a <b>' + r.avisados + '</b> persona' + (r.avisados > 1 ? 's' : '') +
        ' que lo habían pedido.' + (r.faltan ? ' Quedan <b>' + r.faltan + '</b> por el límite diario de mails: salen solos mañana.' : '') + '</p>', c), c);
  } catch (e) { console.error(e); }
}
function waNorm(v) {   // WhatsApp argentino: 549 + característica sin 0 + número sin 15 (misma regla que el panel)
  var d = String(v == null ? '' : v).replace(/\D/g, ''); if (!d) return '';
  d = d.replace(/^00/, ''); if (/^54/.test(d)) d = d.slice(2); if (/^9/.test(d) && d.length === 11) d = d.slice(1); d = d.replace(/^0/, '');
  if (d.length === 12) for (var L = 2; L <= 4; L++) { if (d.substr(L, 2) === '15') { d = d.slice(0, L) + d.slice(L + 2); break; } }
  return d.length === 10 ? '549' + d : String(v).trim();
}
function guardarConfig(vals) {
  if (vals && vals.whatsapp != null && String(vals.whatsapp).trim()) vals.whatsapp = waNorm(vals.whatsapp);
  var sh = hoja(H.config), hechas = {};
  filas(H.config).forEach(function (r) {
    if (Object.prototype.hasOwnProperty.call(vals, r.clave)) { var cel = sh.getRange(r._fila, 2); if (/^promo_/.test(r.clave)) cel.setNumberFormat('@'); cel.setValue(String(vals[r.clave]).trim()); hechas[r.clave] = 1; }
  });
  Object.keys(vals).forEach(function (k) {
    if (hechas[k]) return;
    var def = CONFIG_DEF.filter(function (d) { return d[0] === k; })[0];
    if (def) { sh.appendRow([k, '', def[2]]); var cel2 = sh.getRange(sh.getLastRow(), 2); cel2.setNumberFormat('@'); cel2.setValue(String(vals[k]).trim()); }
  });
  return {};
}

/* ================= ANDREANI ================= */
function exportarAndreani(ids) {
  var c = cfg();
  if (!c.plantilla_andreani_id) throw new Error('Falta cargar plantilla_andreani_id en Configuración.');
  var elegidos = Array.isArray(ids) && ids.length ? ids.map(String) : null;   // sin lista: todos los pagados (pantalla Envíos)
  var pend = filas(H.pedidos).filter(function (p) { return p.estado === 'pagado' && !esMano(p) && (!elegidos || elegidos.indexOf(String(p.id)) >= 0); });
  if (!pend.length) throw new Error('No hay pedidos pagados para exportar.');
  var nombre = 'Andreani ' + Utilities.formatDate(ahora(), TZ, 'yyyy-MM-dd HHmm');
  var copia = DriveApp.getFileById(c.plantilla_andreani_id).makeCopy(nombre + ' (temp)');
  var ss = SpreadsheetApp.openById(copia.getId());
  var dom = ss.getSheetByName('A domicilio'), suc = ss.getSheetByName('A sucursal');
  if (!dom || !suc) { copia.setTrashed(true); throw new Error('La plantilla no tiene las hojas "A domicilio" y "A sucursal".'); }
  var paq = ['', num(c.peso_gr), num(c.alto_cm), num(c.ancho_cm), num(c.profundidad_cm), num(c.valor_declarado)];
  var fd = [], fs = [];
  pend.forEach(function (p) {
    var dest = [p.id, p.nombre, p.apellido, String(p.dni), p.email || (esMayorista(p) ? c.email_aviso : ''), String(p.cel_cod), String(p.cel_num)];   // mayorista sin mail: a Andreani va el del dueño
    if (p.entrega === 'sucursal') fs.push(paq.concat(dest, [p.sucursal]));
    else fd.push(paq.concat(dest, [p.calle, String(p.numero), String(p.piso || ''), String(p.depto || ''), p.prov_loc_cp, p.observaciones || '']));
  });
  [[dom, fd], [suc, fs]].forEach(function (x) {
    var sh = x[0], rows = x[1];
    if (!rows.length) return;
    sh.getRange(3, 7, rows.length, rows[0].length - 6).setNumberFormat('@');
    sh.getRange(3, 1, rows.length, rows[0].length).setValues(rows);
  });
  SpreadsheetApp.flush();
  var url = 'https://docs.google.com/spreadsheets/d/' + copia.getId() + '/export?format=xlsx';
  var blob = UrlFetchApp.fetch(url, {headers: {Authorization: 'Bearer ' + ScriptApp.getOAuthToken()}}).getBlob().setName(nombre + '.xlsx');
  var carpeta = carpetaEnvios();
  var archivo = carpeta.createFile(blob);
  copia.setTrashed(true);
  var cuando = fmtFecha(ahora());
  pend.forEach(function (p) { setear(H.pedidos, p._fila, {estado: 'exportado', exportado: cuando}); });
  return {url: 'https://drive.google.com/uc?export=download&id=' + archivo.getId(), ver: archivo.getUrl(), cantidad: pend.length, domicilio: fd.length, sucursal: fs.length};
}
function carpetaEnvios() {
  var it = DriveApp.getFoldersByName('Los Perrines - Envíos Andreani');
  return it.hasNext() ? it.next() : DriveApp.createFolder('Los Perrines - Envíos Andreani');
}

/* ================= TAREAS ================= */
function vencerReservas() {
  var t = ahora();
  filas(H.pedidos).forEach(function (p) {
    if (RESERVA.indexOf(p.estado) >= 0 && p.vence && new Date(p.vence) < t) { setear(H.pedidos, p._fila, {estado: 'vencido'}); marcarCarritoPorPedido(p.id, 'vencido'); }
  });
}
function tareaHoraria() {
  try { enviarRecordatorios(); } catch (e) { console.error(e); }
  avisarStockAuto();
  vencerReservas();
  try { enviarConsultasEntrega(); } catch (e) { console.error(e); }
  try { enviarFotosMano(); } catch (e) { console.error(e); }
  try { resumenSiToca(); } catch (e) { console.error(e); }
  var c = cfg(), s = stock(), props = PropertiesService.getScriptProperties();
  var hoy = Utilities.formatDate(ahora(), TZ, 'yyyyMMdd');
  productos(c).forEach(function (pr) {
    var st = s[pr.id], clave = 'aviso_stock_' + pr.id;
    if (c.email_aviso && pr.activo && st.ingresado > 0 && st.disponible <= num(c.stock_minimo) && props.getProperty(clave) !== hoy) {
      enviar(c.email_aviso, 'Stock bajo de ' + pr.nombre + ': quedan ' + st.disponible, plantilla('Stock bajo',
        '<p>De <b>' + esc(pr.nombre) + '</b> quedan <b>' + st.disponible + '</b> unidades disponibles (' + st.reservadas + ' reservadas). Es momento de encargar el próximo lote.</p>', c), c);
      props.setProperty(clave, hoy);
    }
  });
}

/* ================= OFICINA: pantalla Hoy y resumen diario ================= */
/* Cada pedido está en una etapa: confirmar (transferencia sin pagar) → preparar → etiquetar
   (listo para exportar a Andreani) → despachar (falta el seguimiento) → camino (salió hace poco).
   La pantalla Hoy del panel y el resumen por mail usan exactamente esta misma cuenta. */
var DIA = 86400000;
function tsDe(v) {
  if (!v) return 0;
  if (v instanceof Date) return v.getTime();
  var m = String(v).match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);   // "dd/MM/yyyy HH:mm" en hora argentina (UTC-3)
  if (m) return Date.UTC(+m[3], +m[2] - 1, +m[1], (+m[4] || 0) + 3, +m[5] || 0);
  var d = new Date(v); return isNaN(d.getTime()) ? 0 : d.getTime();
}
function etapaDe(p, t) {
  var e = p.estado;
  if (e === 'reserva') return 'confirmar';
  if (e === 'vencido' && p.pago === 'transferencia' && t - tsDe(p.vence) < 3 * DIA) return 'confirmar';   // por si pagó tarde
  if (e === 'pagado' && esMano(p)) return p.preparado ? 'camino' : 'preparar';   // en mano: armada → para entregar
  if (e === 'pagado') return p.preparado ? 'etiquetar' : 'preparar';
  if (e === 'exportado') return 'despachar';
  if ((e === 'despachado' || e === 'entregado') && p.problema_el) return 'camino';   // queda a la vista hasta que lo resuelvas
  if (e === 'despachado') return 'camino';
  if (e === 'entregado' && t - (tsDe(p.entregado_el) || t) < 7 * DIA) return 'entregado';
  return '';
}
function horasTxt(h) { h = Math.max(1, Math.round(h)); return h < 48 ? h + ' h' : Math.round(h / 24) + ' días'; }
function alertaDe(p, etapa, t, c) {
  if (etapa === 'confirmar') {
    if (esFuera(p) && !p.vence) return null;   // venta de afuera que te pagan después: no vence
    var h = (tsDe(p.vence) - t) / 3600000;
    if (h <= 0) return {nivel: 'bad', texto: 'La reserva venció hace ' + horasTxt(-h) + '. Si te pagó igual, marcalo como pagado.'};
    if (h <= 12) return {nivel: 'warn', texto: 'La reserva vence en ' + horasTxt(h) + '.'};
    return null;
  }
  if (etapa === 'preparar' || etapa === 'etiquetar' || etapa === 'despachar') {
    var dias = Math.floor((t - (tsDe(p.pagado_el) || tsDe(p.fecha))) / DIA), lim = num(c.alerta_despacho_dias) || 2;
    if (dias >= lim) return {nivel: 'bad', texto: 'Pagado hace ' + dias + ' días y todavía no ' + (esMano(p) ? 'lo entregaste.' : 'salió.')};
    if (etapa === 'despachar' && tsDe(p.exportado) && t - tsDe(p.exportado) >= DIA) return {nivel: 'warn', texto: 'Exportado hace más de un día: falta cargar el seguimiento.'};
  }
  if (etapa === 'camino') {
    if (esMano(p)) return null;
    if (p.problema_el) return {nivel: 'bad', texto: 'El cliente avisó que tuvo un problema con la entrega. Comunicate con él.'};
    var sal = tsDe(p.despachado_el), espera = (num(c.consulta_entrega_dias) || 5) + 2;
    if (sal && t - sal >= espera * DIA) return {nivel: 'warn', texto: 'Salió hace ' + Math.floor((t - sal) / DIA) + ' días y nadie confirmó la entrega: mirá el seguimiento.'};
  }
  return null;
}
/* Acciones en lote: hace cada una por separado y devuelve cuáles salieron y cuáles no (con el motivo). */
function enLote(lista, fn) {
  lista = Array.isArray(lista) ? lista.slice(0, 100) : [];
  if (!lista.length) throw new Error('No elegiste ningún pedido.');
  var hechos = [], errores = [];
  lista.forEach(function (x) {
    var id = String(x && x.id !== undefined ? x.id : x);
    try { fn(x); hechos.push(id); } catch (e) { errores.push({id: id, error: String(e && e.message || e)}); }
  });
  return {hechos: hechos, errores: errores};
}
function marcarPreparado(id, si) {
  var p = pedido(id);
  if (p.estado !== 'pagado') throw new Error('El pedido ' + id + ' no está pagado o ya se exportó.');
  setear(H.pedidos, p._fila, {preparado: si ? ahora() : ''});
}
function resumenSiToca() {
  var c = cfg(), hora = c.resumen_hora === undefined ? '20' : String(c.resumen_hora).trim();
  if (hora === '' || !emailOk(c.email_aviso)) return;
  var props = PropertiesService.getScriptProperties(), d = ahora();
  if (Number(Utilities.formatDate(d, TZ, 'HH')) < num(hora)) return;
  if (props.getProperty('resumen_dia') === Utilities.formatDate(d, TZ, 'yyyyMMdd')) return;   // ya salió hoy
  resumenDiario(true);
}
/* Foto de todo lo pendiente ahora + lo nuevo desde el resumen automático anterior. */
function resumenDiario(automatico) {
  var c = cfg(), props = PropertiesService.getScriptProperties();
  if (!emailOk(c.email_aviso)) throw new Error('Falta cargar tu email para avisos en Configuración.');
  vencerReservas();
  var t = ahora().getTime(), desde = num(props.getProperty('resumen_ultimo')) || t - DIA;
  var P = filas(H.pedidos), s = stock(), g = {confirmar: [], preparar: [], etiquetar: [], despachar: [], camino: [], entregado: []}, atrasos = [];
  P.forEach(function (p) {
    var e = etapaDe(p, t); if (!e) return;
    var x = {p: p, a: alertaDe(p, e, t, c)}; g[e].push(x);
    if (x.a && x.a.nivel === 'bad') atrasos.push(x);
  });
  Object.keys(g).forEach(function (k) { g[k].sort(function (a, b) { return tsDe(a.p.fecha) - tsDe(b.p.fecha); }); });
  var nuevos = P.filter(function (p) { return tsDe(p.fecha) > desde && !(p.estado === 'cancelado' && /^Error MP/.test(String(p.notas))); });
  var cobrados = P.filter(function (p) { return VENDIDO.indexOf(p.estado) >= 0 && tsDe(p.pagado_el) > desde; });
  var plataCobrada = cobrados.reduce(function (a, p) { return a + num(p.total); }, 0);
  var entregados = P.filter(function (p) { return tsDe(p.entregado_el) > desde; }).length;
  function linea(x) {
    var p = x.p;
    return '<li style="margin:0 0 6px"><b>' + esc(p.nombre + ' ' + p.apellido) + '</b> · ' + esc(p.id) + ' · ' + esc(textoItems(p, c)) +
      (x.a ? '<br><span style="color:' + (x.a.nivel === 'bad' ? '#B4432F' : '#A86A12') + '">' + esc(x.a.texto) + '</span>' : '') + '</li>';
  }
  function seccion(titulo, lista, extra) {
    if (!lista.length) return '';
    return '<h2 style="font-size:17px;margin:22px 0 6px">' + titulo + ' (' + lista.length + ')</h2>' + (extra ? '<p style="margin:0 0 6px;color:#5E6656">' + extra + '</p>' : '') +
      '<ul style="margin:0;padding-left:18px">' + lista.slice(0, 8).map(linea).join('') + (lista.length > 8 ? '<li>y ' + (lista.length - 8) + ' más</li>' : '') + '</ul>';
  }
  function unidades(lista) {
    var u = {};
    lista.forEach(function (x) { itemsDe(x.p).forEach(function (it) { var id = it.producto === 'individual' ? 'individual' : 'doble'; u[id] = (u[id] || 0) + num(it.cantidad); }); });
    return productos(c).filter(function (pr) { return u[pr.id]; }).map(function (pr) { return u[pr.id] + ' × ' + esc(pr.nombre); }).join(' · ');
  }
  var partes = [];
  if (g.confirmar.length) partes.push(g.confirmar.length + ' por confirmar');
  if (g.preparar.length) partes.push(g.preparar.length + ' para preparar');
  if (g.etiquetar.length) partes.push(g.etiquetar.length + ' para etiquetar');
  if (g.despachar.length) partes.push(g.despachar.length + ' para despachar');
  var asunto = 'Resumen del día · ' + (partes.length ? partes.join(', ') : 'todo al día ✅') + (atrasos.length ? ' · ' + atrasos.length + ' atrasado' + (atrasos.length > 1 ? 's' : '') : '');
  var cuerpo = '<p style="margin:0 0 10px">Desde el resumen anterior (' + fmtFecha(new Date(desde)) + '): <b>' + nuevos.length + ' pedido' + (nuevos.length === 1 ? '' : 's') + ' nuevo' + (nuevos.length === 1 ? '' : 's') + '</b>' +
    ' y <b>' + cobrados.length + ' pago' + (cobrados.length === 1 ? '' : 's') + ' confirmado' + (cobrados.length === 1 ? '' : 's') + '</b>' + (cobrados.length ? ' por ' + plata(plataCobrada) : '') +
    (entregados ? ', y <b>' + entregados + ' entrega' + (entregados === 1 ? '' : 's') + ' confirmada' + (entregados === 1 ? '' : 's') + '</b>' : '') + '.</p>';
  if (atrasos.length) cuerpo += '<div style="background:#F8E6E1;border-radius:12px;padding:12px 14px;margin:12px 0"><b style="color:#B4432F">Se están atrasando (' + atrasos.length + ')</b><ul style="margin:6px 0 0;padding-left:18px">' + atrasos.slice(0, 8).map(linea).join('') + '</ul></div>';
  if (!partes.length) cuerpo += '<p>No hay nada pendiente. 🐾</p>';
  cuerpo += seccion('Confirmar pago', g.confirmar, 'Transferencias esperando. Fijate en Mercado Pago si llegaron.') +
    seccion('Preparar', g.preparar, 'Para armar: ' + unidades(g.preparar) + '.') +
    seccion('Etiquetar', g.etiquetar, 'Ya preparados: falta exportarlos a Andreani.') +
    seccion('Despachar', g.despachar, 'Exportados: falta cargar el número de seguimiento.');
  if (g.camino.length) cuerpo += '<p style="margin:18px 0 0;color:#5E6656">En camino: ' + g.camino.length + '.</p>';
  cuerpo += lineaPublicidadResumen(c);
  cuerpo += lineaComisionesResumen();
  cuerpo += '<p style="margin:18px 0 0"><b>Stock:</b> ' + productos(c).filter(function (pr) { return pr.activo || s[pr.id].ingresado > 0; }).map(function (pr) {
    var st = s[pr.id], bajo = st.ingresado > 0 && st.disponible <= num(c.stock_minimo);
    return esc(pr.nombre) + ' <b' + (bajo ? ' style="color:#B4432F"' : '') + '>' + Math.max(0, st.disponible) + '</b> disponibles' + (bajo ? ' (stock bajo)' : '');
  }).join(' · ') + '.</p>' + boton(String(c.url_web || '').replace(/\/$/, '') + '/admin.html#hoy', 'Abrir la pantalla Hoy');
  enviar(c.email_aviso, asunto, plantilla('Resumen del ' + Utilities.formatDate(ahora(), TZ, 'dd/MM'), cuerpo, c), c);
  if (automatico) {
    props.setProperty('resumen_ultimo', String(t));
    props.setProperty('resumen_dia', Utilities.formatDate(ahora(), TZ, 'yyyyMMdd'));
  }
  return {email: c.email_aviso, asunto: asunto};
}

/* ================= ENTREGA: "¿Ya te llegó?" ================= */
/* A los N días del despacho (consulta_entrega_dias) le preguntamos al cliente si recibió el pedido.
   "Sí, llegó" → Entregado + gracias con pedido de foto e Instagram. "Tuve un problema" → aviso urgente al dueño.
   Los links abren una página con un botón para confirmar: así los antivirus de algunos correos, que abren
   los links solos, no marcan nada por su cuenta. */
function firmaEntrega(id) {
  var props = PropertiesService.getScriptProperties(), k = props.getProperty('secreto_bajas');
  if (!k) { k = Utilities.getUuid(); props.setProperty('secreto_bajas', k); }
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature('entrega:' + id, k)).slice(0, 16);
}
function linkEntrega(id, r) { return ScriptApp.getService().getUrl() + '?entrega=' + encodeURIComponent(id) + '&r=' + r + '&t=' + firmaEntrega(id); }
function linkWa(c, texto) { return c.whatsapp && c.whatsapp.length > 6 ? 'https://wa.me/' + c.whatsapp + '?text=' + encodeURIComponent(texto) : ''; }
function linkInstagram(c) { var u = String(c.instagram || '').replace(/^@/, '').trim(); return u ? {url: 'https://www.instagram.com/' + encodeURIComponent(u) + '/', usuario: '@' + u} : null; }
function botonClaro(url, txt) { return '<a href="' + url + '" style="border:2px solid #4E5B3A;color:#4E5B3A;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:10px;display:inline-block;margin:0 0 10px">' + txt + '</a>'; }
function pedidoFoto(p, c) {   // lo que le pedimos al cliente cuando recibe: foto de la mascota en el auto + Instagram
  var wa = linkWa(c, '¡Hola! Les mando la foto de mi mascota viajando con su funda 🐾 (pedido ' + p.id + ')'), ig = linkInstagram(c);
  return '<p>¿Nos regalás una <b>foto de tu mascota viajando en el auto con su funda</b>? Nos encanta verlas y, si nos das permiso, la compartimos.</p>' +
    (wa ? boton(wa, '📸 Mandar la foto por WhatsApp') : '<p>Mandala respondiendo este mail.</p>') +
    (ig ? '<p>Y si todavía no nos seguís, estamos en Instagram como <a href="' + ig.url + '" style="color:#4E5B3A;font-weight:bold">' + esc(ig.usuario) + '</a>. ¡Etiquetanos en tus historias!</p>' : '');
}
function mailConsultaEntrega(p, c) {
  var link = 'https://www.andreani.com/envio/' + p.tracking;
  enviar(p.email, '¿Ya te llegó tu funda? 🐾 Pedido ' + p.id, plantilla('¿Ya te llegó?',
    '<p>Hola ' + esc(p.nombre) + ', hace unos días despachamos tu pedido <b>' + p.id + '</b>. ¿Ya lo recibiste?</p>' +
    '<p style="margin:22px 0 8px">' + boton(linkEntrega(p.id, 'si'), 'Sí, ya llegó').replace(/^<p[^>]*>|<\/p>$/g, '') + ' &nbsp; ' + botonClaro(linkEntrega(p.id, 'problema'), 'Tuve un problema') + '</p>' +
    (p.tracking ? '<p style="color:#5E6656;font-size:14px">Si todavía no llegó, lo podés seguir acá: <a href="' + link + '" style="color:#4E5B3A">' + p.tracking + '</a>.</p>' : ''), c), c);
}
function mailGraciasEntrega(p, c) {
  enviar(p.email, '¡Gracias por elegirnos! 🐾', plantilla('¡Qué bueno que llegó!',
    '<p>Hola ' + esc(p.nombre) + ', gracias por confirmarnos que recibiste tu pedido <b>' + p.id + '</b>. Esperamos que tu compañero de viaje lo disfrute.</p>' + pedidoFoto(p, c), c), c);
}
function enviarConsultasEntrega() {
  var c = cfg(), dias = String(c.consulta_entrega_dias === undefined ? '5' : c.consulta_entrega_dias).trim();
  if (dias === '' || !(num(dias) > 0)) return 0;
  var t = ahora().getTime(), n = 0;
  filas(H.pedidos).forEach(function (p) {
    if (p.estado !== 'despachado' || p.consulta_el || p.problema_el || !tsDe(p.despachado_el) || !emailOk(p.email)) return;
    if (t - tsDe(p.despachado_el) < num(dias) * DIA || MailApp.getRemainingDailyQuota() < 10) return;
    mailConsultaEntrega(p, c);
    setear(H.pedidos, p._fila, {consulta_el: ahora()}); n++;
  });
  return n;
}
function marcarEntregado(id, si) {
  var p = pedido(id), c = cfg();
  if (esMano(p)) {
    if (si) {
      if (p.estado === 'entregado') throw new Error('El pedido ' + id + ' ya figura entregado.');
      if (p.estado !== 'pagado') throw new Error('El pedido ' + id + ' todavía no está pagado.');
      setear(H.pedidos, p._fila, {estado: 'entregado', entregado_el: ahora(), preparado: p.preparado || ahora()});   // a los 2 días le pedimos la foto (enviarFotosMano)
    } else {
      if (p.estado !== 'entregado') throw new Error('El pedido ' + id + ' no figura entregado.');
      setear(H.pedidos, p._fila, {estado: 'pagado', entregado_el: ''});
    }
    return;
  }
  if (si) {
    if (p.estado !== 'despachado') throw new Error(p.estado === 'entregado' ? 'El pedido ' + id + ' ya figura entregado.' : 'El pedido ' + id + ' todavía no salió.');
    setear(H.pedidos, p._fila, {estado: 'entregado', entregado_el: ahora()});
    if (emailOk(p.email)) mailGraciasEntrega(p, c);
  } else {
    if (p.estado !== 'entregado') throw new Error('El pedido ' + id + ' no figura entregado.');
    setear(H.pedidos, p._fila, {estado: 'despachado', entregado_el: ''});
  }
}
function problemaResuelto(id) {
  var p = pedido(id);
  if (!p.problema_el) throw new Error('Ese pedido no tiene un problema pendiente.');
  setear(H.pedidos, p._fila, {problema_el: '', notas: limpiar((p.notas ? p.notas + ' | ' : '') + 'Problema de entrega resuelto el ' + Utilities.formatDate(ahora(), TZ, 'dd/MM'), 300)});
  return {};
}
function paginaCliente(titulo, cuerpo) {
  var out = HtmlService.createHtmlOutput('<div style="font-family:Arial,Helvetica,sans-serif;background:#F2F3EC;min-height:100vh;padding:28px 14px;color:#1E2418;box-sizing:border-box">' +
    '<div style="max-width:480px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden"><div style="background:#4E5B3A;color:#F2F3EC;padding:16px 22px;font-size:19px;font-weight:bold">🐾 Los Perrines</div>' +
    '<div style="padding:22px;font-size:16px;line-height:1.5"><h1 style="font-size:22px;margin:0 0 12px">' + titulo + '</h1>' + cuerpo.replace(/<a /g, '<a target="_blank" rel="noopener" ') + '</div></div></div>').setTitle('Los Perrines');
  try { out.addMetaTag('viewport', 'width=device-width, initial-scale=1'); } catch (e) {}
  return out;
}
function respuestaEntrega(q) {
  var id = limpiar(q.entrega, 30), r = q.r === 'problema' ? 'problema' : 'si', c = cfg();
  var p = q.t && q.t === firmaEntrega(id) ? filas(H.pedidos).filter(function (x) { return x.id === id; })[0] : null;
  if (!p || ['despachado','entregado'].indexOf(p.estado) < 0) return paginaCliente('Link no válido', '<p>No encontramos ese pedido. Si necesitás ayuda, escribinos por WhatsApp.</p>');
  var form = function (txt, extra) {
    return '<form method="get" action="' + ScriptApp.getService().getUrl() + '" target="_top">' +
      '<input type="hidden" name="entrega" value="' + esc(id) + '"><input type="hidden" name="r" value="' + r + '"><input type="hidden" name="t" value="' + esc(q.t) + '"><input type="hidden" name="ok" value="1">' + (extra || '') +
      '<button style="background:#4E5B3A;color:#F2F3EC;border:0;font-size:17px;font-weight:bold;padding:14px 22px;border-radius:10px;width:100%;cursor:pointer;margin-top:8px">' + txt + '</button></form>';
  };
  if (r === 'si') {
    if (!q.ok && p.estado !== 'entregado') return paginaCliente('¿Recibiste tu pedido?', '<p>Pedido <b>' + esc(p.id) + '</b>. Tocá el botón para confirmarnos que te llegó.</p>' + form('Sí, recibí mi pedido'));
    conLock(function () { var x = pedido(id); if (x.estado === 'despachado') marcarEntregado(id, true); });
    return paginaCliente('¡Gracias, ' + esc(p.nombre) + '! 🎉', '<p>Qué bueno que tu funda ya está en casa. Esperamos que tu compañero de viaje la disfrute.</p>' + pedidoFoto(p, c));
  }
  var wa = linkWa(c, 'Hola, tuve un problema con mi pedido ' + p.id + ': ');
  if (!q.ok) return paginaCliente('Contanos qué pasó', '<p>Lamentamos que hayas tenido un problema con tu pedido <b>' + esc(p.id) + '</b>. Contanos brevemente qué pasó y te contactamos lo antes posible.</p>' +
    form('Avisar a Los Perrines', '<textarea name="detalle" rows="4" maxlength="400" placeholder="Ej.: todavía no llegó, llegó dañado, falta algo…" style="width:100%;box-sizing:border-box;font:inherit;padding:10px;border:1.5px solid #D9DCCF;border-radius:10px"></textarea>'));
  var detalle = limpiar(q.detalle, 400);
  conLock(function () {
    var x = pedido(id), nuevo = !x.problema_el;
    setear(H.pedidos, x._fila, {problema_el: ahora(), notas: limpiar((x.notas ? x.notas + ' | ' : '') + 'Problema de entrega: ' + (detalle || 'sin detalle'), 300)});
    if (nuevo || detalle) avisoDueño('URGENTE: problema con la entrega · ' + x.id + (detalle ? ' · ' + detalle.slice(0, 60) : ''), x, c);
  });
  return paginaCliente('Gracias por avisarnos', '<p>Ya nos llegó tu aviso y te vamos a contactar lo antes posible para solucionarlo.</p>' + (wa ? boton(wa, 'Escribirnos por WhatsApp ahora') : ''));
}

/* ================= META: API DE CONVERSIONES ================= */
/* Cuando un pedido queda pagado (transferencia que marcás vos o tarjeta aprobada por Mercado Pago),
   la planilla le avisa a Meta "Compra", aunque el cliente ya no esté en la web.
   El token va en Propiedades del script → META_CAPI_TOKEN (nunca en este archivo: el repositorio es público).
   Lleva el mismo identificador que manda la web (compra-<pedido>), así Meta no cuenta dos veces la compra con tarjeta.
   Los datos del cliente viajan cifrados (SHA-256), como pide Meta. */
var META_API = 'https://graph.facebook.com/v21.0/';
function sha256(v) {
  v = String(v == null ? '' : v).trim().toLowerCase();
  if (!v) return '';
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, v, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
function telMeta(p) { var t = (String(p.cel_cod || '') + String(p.cel_num || '')).replace(/\D/g, ''); if (t.length < 8) return ''; return /^54/.test(t) ? t : '549' + t; }
function eventoMeta(c, evento) {
  var token = PropertiesService.getScriptProperties().getProperty('META_CAPI_TOKEN'), pixel = String(c.meta_pixel_id || '').trim();
  if (!/^\d{10,20}$/.test(pixel)) pixel = CONFIG_DEF.filter(function (d) { return d[0] === 'meta_pixel_id'; })[0][1];   // si la planilla lo deformó (1,06799E+15), usa el de la web
  if (!token || !pixel) return null;
  var body = {data: [evento]};
  if (String(c.meta_test_code || '').trim()) body.test_event_code = String(c.meta_test_code).trim();
  var res = UrlFetchApp.fetch(META_API + pixel + '/events?access_token=' + encodeURIComponent(token), {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(body), muteHttpExceptions: true
  });
  var cod = res.getResponseCode(), txt = res.getContentText(), props = PropertiesService.getScriptProperties();
  if (cod !== 200) {
    var msg = txt; try { msg = JSON.parse(txt).error.message || txt; } catch (e) {}
    props.setProperty('meta_error', fmtFecha(ahora()) + ': ' + String(msg).slice(0, 200));
    throw new Error('Meta respondió: ' + String(msg).slice(0, 200));
  }
  props.deleteProperty('meta_error');
  props.setProperty('meta_ok', fmtFecha(ahora()));
  return JSON.parse(txt || '{}');
}
function compraMeta(p, c) {
  try {
    var items = itemsDe(p), ud = {country: [sha256('ar')], external_id: [sha256(p.email)]};
    if (emailOk(p.email)) ud.em = [sha256(p.email)];
    if (telMeta(p)) ud.ph = [sha256(telMeta(p))];
    if (p.nombre) ud.fn = [sha256(String(p.nombre).split(' ')[0])];
    if (p.apellido) ud.ln = [sha256(p.apellido)];
    var cp = String(p.prov_loc_cp || '').match(/\b\d{4}\b/); if (cp) ud.zp = [sha256(cp[0])];
    eventoMeta(c, {
      event_name: 'Purchase', event_time: Math.floor(ahora().getTime() / 1000), event_id: 'compra-' + p.id,
      action_source: 'website', event_source_url: String(c.url_web || '').replace(/\/$/, '') + '/', user_data: ud,
      custom_data: {currency: 'ARS', value: num(p.total), order_id: String(p.id), content_type: 'product',
        content_ids: items.map(function (it) { return it.producto === 'individual' ? 'individual' : 'doble'; }),
        num_items: items.reduce(function (a, it) { return a + num(it.cantidad); }, 0), payment_type: p.pago === 'tarjeta' ? 'tarjeta' : 'transferencia'}
    });
  } catch (e) { console.error(e); }   // si Meta falla, el pago se registra igual
}
function probarMeta() {
  var c = cfg();
  if (!PropertiesService.getScriptProperties().getProperty('META_CAPI_TOKEN')) throw new Error('Falta cargar META_CAPI_TOKEN en Apps Script → Configuración del proyecto → Propiedades del script.');
  if (!String(c.meta_pixel_id || '').trim()) throw new Error('Falta el ID del píxel en Configuración.');
  if (!String(c.meta_test_code || '').trim()) throw new Error('Para probar sin ensuciar tus números, cargá primero el código de "Probar eventos" de Meta (ej. TEST12345) en Configuración.');
  eventoMeta(c, {event_name: 'Purchase', event_time: Math.floor(ahora().getTime() / 1000), event_id: 'prueba-' + ahora().getTime(), action_source: 'website',
    event_source_url: String(c.url_web || '').replace(/\/$/, '') + '/', user_data: {country: [sha256('ar')], external_id: [sha256('prueba')]},
    custom_data: {currency: 'ARS', value: 1, order_id: 'PRUEBA'}});
  return {codigo: String(c.meta_test_code).trim()};
}

/* ================= META: RESULTADOS DE LOS ANUNCIOS ================= */
/* Lee de Meta cuánto se invirtió y qué trajo cada campaña, y lo cruza con las ventas reales de la planilla.
   Token con permiso de lectura de anuncios (ads_read) en Propiedades del script → META_ADS_TOKEN.
   Cuenta publicitaria en Configuración (meta_ad_account). Se guarda 10 minutos para no consultar a Meta en cada clic. */
function accionMeta(lista, tipos) {
  lista = lista || [];
  for (var i = 0; i < tipos.length; i++) { var x = lista.filter(function (a) { return a.action_type === tipos[i]; })[0]; if (x) return num(x.value); }
  return 0;
}
var TIPOS_META = {
  compras: ['omni_purchase', 'purchase', 'offsite_conversion.fb_pixel_purchase'],
  carrito: ['omni_add_to_cart', 'add_to_cart', 'offsite_conversion.fb_pixel_add_to_cart'],
  pago: ['omni_initiated_checkout', 'initiate_checkout', 'offsite_conversion.fb_pixel_initiate_checkout'],
  visitas: ['landing_page_view']
};
function filaMeta(x) {
  var o = {inversion: num(x.spend), impresiones: num(x.impressions), alcance: num(x.reach), frecuencia: Math.round(num(x.frequency) * 100) / 100,
    clics: num(x.inline_link_clicks), ctr: Math.round(num(x.inline_link_click_ctr) * 100) / 100,
    facturado: accionMeta(x.action_values, TIPOS_META.compras)};
  Object.keys(TIPOS_META).forEach(function (k) { o[k] = accionMeta(x.actions, TIPOS_META[k]); });
  if (x.campaign_id) { o.id = String(x.campaign_id); o.nombre = String(x.campaign_name || ''); }
  if (x.region != null) o.region = String(x.region);
  return o;
}
function periodoMeta(dias) {
  var hasta = ahora(), desde = new Date(hasta.getTime() - (Math.max(1, dias) - 1) * DIA);
  return {since: Utilities.formatDate(desde, TZ, 'yyyy-MM-dd'), until: Utilities.formatDate(hasta, TZ, 'yyyy-MM-dd')};
}
function leerMetaAds(c, dias, forzar) {
  var props = PropertiesService.getScriptProperties(), token = props.getProperty('META_ADS_TOKEN') || props.getProperty('META_CAPI_TOKEN');
  var cuenta = String(c.meta_ad_account || '').replace(/\D/g, '');
  if (!token) return {falta: 'token'};
  if (!cuenta) return {falta: 'cuenta'};
  var per = periodoMeta(dias), clave = 'ads2_' + cuenta + '_' + per.since + '_' + per.until, cache = CacheService.getScriptCache(), guardado = cache.get(clave);
  if (guardado && !forzar) return JSON.parse(guardado);
  var campos = 'spend,impressions,reach,frequency,inline_link_clicks,inline_link_click_ctr,actions,action_values';
  function pedir(nivel, extra) {
    var url = META_API + 'act_' + cuenta + '/insights?level=' + nivel + (extra || '') + '&limit=100&fields=' + (nivel === 'campaign' ? 'campaign_id,campaign_name,' : '') + campos +
      '&time_range=' + encodeURIComponent(JSON.stringify(per)) + '&access_token=' + encodeURIComponent(token);
    var res = UrlFetchApp.fetch(url, {muteHttpExceptions: true}), txt = res.getContentText(), j = {};
    try { j = JSON.parse(txt || '{}'); } catch (e) {}
    if (res.getResponseCode() !== 200) {
      var m = (j.error && j.error.message) || txt;
      if (/permission|ads_read|ads_management|\(#200\)|\(#10\)/i.test(m)) m = 'El token no tiene permiso para leer los anuncios. Hace falta un token con permiso ads_read (ver los pasos en esta pantalla).';
      throw new Error(String(m).slice(0, 220));
    }
    return j.data || [];
  }
  var out;
  try {
    var tot = pedir('account');
    out = {periodo: per, total: tot.length ? filaMeta(tot[0]) : filaMeta({}), campanas: pedir('campaign').map(filaMeta).sort(function (a, b) { return b.inversion - a.inversion; })};
  } catch (e) { return {error: String(e.message || e), periodo: per}; }
  try { out.regiones = pedir('account', '&breakdowns=region').map(filaMeta).filter(function (x) { return x.inversion > 0 || x.impresiones > 0; }); }   // por provincia (Meta no da ciudades)
  catch (e) { out.regiones = null; out.regionesError = String(e.message || e).slice(0, 200); }
  cache.put(clave, JSON.stringify(out), 600);
  return out;
}
/* Ventas reales de la planilla en el mismo período (por fecha de pago). */
function ventasPeriodo(c, dias) {   // para Publicidad: solo las ventas de la web (las de afuera no vinieron de un anuncio)
  var per = periodoMeta(dias), com = num(c.comision_mp) / 100, o = {pedidos: 0, facturado: 0, neto: 0, unidades: {doble: 0, individual: 0}, tarjeta: 0, transferencia: 0};
  filas(H.pedidos).forEach(function (p) {
    if (VENDIDO.indexOf(p.estado) < 0 || esFuera(p)) return;
    var dia = Utilities.formatDate(new Date(tsDe(p.pagado_el) || tsDe(p.fecha)), TZ, 'yyyy-MM-dd');
    if (dia < per.since || dia > per.until) return;
    var t = num(p.total); o.pedidos++; o.facturado += t; o.neto += p.pago === 'tarjeta' ? t * (1 - com) : t; o[p.pago === 'tarjeta' ? 'tarjeta' : 'transferencia']++;
    itemsDe(p).forEach(function (it) { o.unidades[it.producto === 'individual' ? 'individual' : 'doble'] += num(it.cantidad); });
  });
  o.neto = Math.round(o.neto);
  return o;
}
/* Visitas que llegaron desde anuncios (utm_medium=paid), por ciudad, según Google Analytics. Si falla, null (la pantalla sigue andando). */
function gaAnuncios(c, dias, forzar) {
  var prop = String(c.ga_property_id || '').replace(/\D/g, '');
  if (!prop || typeof AnalyticsData === 'undefined') return null;
  var per = periodoMeta(dias), clave = 'gaad_' + prop + '_' + per.since + '_' + per.until, cache = CacheService.getScriptCache(), g = cache.get(clave);
  if (g && !forzar) return JSON.parse(g);
  try {
    var r = AnalyticsData.Properties.runReport({dateRanges: [{startDate: per.since, endDate: per.until}], dimensions: [{name: 'city'}, {name: 'region'}], metrics: [{name: 'sessions'}],
      orderBys: [{metric: {metricName: 'sessions'}, desc: true}], limit: 40,
      dimensionFilter: {andGroup: {expressions: [{filter: {fieldName: 'countryId', stringFilter: {value: 'AR'}}},
        {filter: {fieldName: 'sessionMedium', stringFilter: {matchType: 'FULL_REGEXP', value: 'paid|cpc|ppc|paid_social|paidsocial', caseSensitive: false}}}]}}}, 'properties/' + prop);
    var out = ((r && r.rows) || []).map(function (x) { return {nombre: x.dimensionValues[0].value, region: x.dimensionValues[1].value, sesiones: num(x.metricValues[0].value)}; });
    cache.put(clave, JSON.stringify(out), 1800);
    return out;
  } catch (e) { console.error(e); return null; }
}
/* Publicidad por zona: lo invertido en Meta por provincia contra las ventas reales de la web en esa provincia y ciudad. */
function zonasPublicidad(per, regiones, gaCiu) {
  var prov = {}, ciu = {};
  function p(k, nombre) { return prov[k] || (prov[k] = {clave: k, nombre: nombre, inversion: 0, impresiones: 0, alcance: 0, clics: 0, ventas: 0, cobrado: 0}); }
  function c(k, nombre, pk) { return ciu[k] || (ciu[k] = {nombre: nombre, provincia: pk, visitas: 0, ventas: 0, cobrado: 0}); }
  (regiones || []).forEach(function (x) {
    var k = /^unknown$|^desconocid/i.test(x.region) || !x.region ? 'sin dato' : claveProv(x.region), a = p(k, x.region || 'Sin dato');
    a.inversion += x.inversion; a.impresiones += x.impresiones; a.alcance += x.alcance; a.clics += x.clics;
  });
  filas(H.pedidos).forEach(function (x) {
    if (VENDIDO.indexOf(x.estado) < 0 || esFuera(x)) return;
    var dia = Utilities.formatDate(new Date(tsDe(x.pagado_el) || tsDe(x.fecha)), TZ, 'yyyy-MM-dd');
    if (dia < per.since || dia > per.until) return;
    var partes = String(x.prov_loc_cp || '').split(' / '), pk = claveProv(partes[0]), loc = partes[1] || '';
    if (!pk) return;
    var a = p(pk, partes[0]); a.ventas++; a.cobrado += num(x.total);
    if (pk === 'capital federal') loc = 'Ciudad de Buenos Aires';
    if (loc) { var b = c(pk + '|' + sinAcentos(loc), loc, pk); b.ventas++; b.cobrado += num(x.total); }
  });
  (gaCiu || []).forEach(function (x) { if (/not set/.test(x.nombre)) return; var pk = claveProv(x.region, true), nom = pk === 'capital federal' ? 'Ciudad de Buenos Aires' : x.nombre; c(pk + '|' + sinAcentos(nom), nom, pk).visitas += x.sesiones; });
  return {provincias: Object.keys(prov).map(function (k) { return prov[k]; }).sort(function (a, b) { return (b.inversion - a.inversion) || (b.ventas - a.ventas); }),
    ciudades: Object.keys(ciu).map(function (k) { return ciu[k]; }).sort(function (a, b) { return (b.ventas - a.ventas) || (b.visitas - a.visitas); }).slice(0, 20),
    conMeta: !!regiones, conGA: !!gaCiu};
}
function publicidad(r) {
  var c = cfg(), dias = [1, 7, 30].indexOf(num(r.dias)) >= 0 ? num(r.dias) : 7, meta = leerMetaAds(c, dias, !!r.forzar);
  return {dias: dias, cuenta: String(c.meta_ad_account || ''), meta: meta, ventas: ventasPeriodo(c, dias),
    zonas: zonasPublicidad(periodoMeta(dias), meta && meta.regiones, gaAnuncios(c, dias, !!r.forzar)),
    tokenLectura: !!PropertiesService.getScriptProperties().getProperty('META_ADS_TOKEN')};
}
function lineaPublicidadResumen(c) {   // para el mail de las 20 h
  try {
    var m = leerMetaAds(c, 1); if (!m || m.falta || m.error || !m.total) return '';
    var v = ventasPeriodo(c, 1), inv = m.total.inversion;
    if (!inv && !v.pedidos) return '';
    return '<p style="margin:18px 0 0"><b>Publicidad hoy:</b> ' + plata(inv) + ' invertidos · ' + v.pedidos + ' venta' + (v.pedidos === 1 ? '' : 's') + ' en la planilla' +
      (inv && v.pedidos ? ' · costo por venta ' + plata(inv / v.pedidos) : '') + (m.total.compras ? ' · Meta se atribuye ' + m.total.compras : '') + '.</p>';
  } catch (e) { return ''; }
}

/* ================= EMPEZAR DE CERO (antes de abrir) ================= */
/* Borra lo de prueba: pedidos, carritos y bajas (y, si lo elegís, los avisos de stock y los códigos de descuento).
   NO toca el taller (insumos, recetas, tandas, compras, pagos, proveedores), ni la configuración, ni las fotos,
   ni los movimientos de stock de fundas. Antes de borrar guarda la planilla completa como Excel en la carpeta
   "Los Perrines - Respaldos" de tu Drive (un Excel y no una copia de la planilla: así no se duplica el Apps Script).
   Si cargás el conteo real de fundas, deja el stock en ese número con un ajuste. */
function vaciarHoja(n) {
  var sh = hoja(n); if (!sh) return 0;
  var last = sh.getLastRow(); if (last < 2) return 0;
  sh.deleteRows(2, last - 1);
  return last - 1;
}
function ceroPreview() {
  [H.carritos, H.bajas, H.cupones, H.avisos].forEach(hojaOk);
  var s = stock(), sin = {};
  Object.keys(s).forEach(function (id) { sin[id] = s[id].ingresado + s[id].ajustes; });   // el stock si no hubiera ventas de prueba
  return {
    pedidos: filas(H.pedidos).length, carritos: filas(H.carritos).length, bajas: filas(H.bajas).length,
    avisos: filas(H.avisos).filter(function (a) { return a.avisado !== 'SI'; }).map(function (a) { return String(a.email); }),
    cupones: filas(H.cupones).map(function (x) { return String(x.codigo); }),
    stockSinPruebas: sin, productos: productos().filter(function (p) { return p.activo || s[p.id].ingresado > 0; }).map(function (p) { return {id: p.id, nombre: p.nombre}; })
  };
}
function dejarEnCero(r) {
  if (r.confirmar !== 'BORRAR') throw new Error('Para confirmar escribí BORRAR en mayúsculas.');
  var ss = SpreadsheetApp.getActive(), nombre = 'Los Perrines - respaldo antes de empezar de cero ' + Utilities.formatDate(ahora(), TZ, 'yyyy-MM-dd HHmm');
  var res = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + ss.getId() + '/export?format=xlsx', {headers: {Authorization: 'Bearer ' + ScriptApp.getOAuthToken()}, muteHttpExceptions: true});
  if (res.getResponseCode() !== 200) throw new Error('No pude guardar el respaldo, así que no borré nada. Probá de nuevo en un rato.');
  var it = DriveApp.getFoldersByName('Los Perrines - Respaldos'), carpeta = it.hasNext() ? it.next() : DriveApp.createFolder('Los Perrines - Respaldos');
  var copia = carpeta.createFile(res.getBlob().setName(nombre + '.xlsx'));   // si esto falla, no se borra nada
  var hecho = {respaldo: copia.getUrl ? copia.getUrl() : '', pedidos: vaciarHoja(H.pedidos), carritos: vaciarHoja(H.carritos), bajas: vaciarHoja(H.bajas), avisos: 0, cupones: 0, ajustes: []};
  _bajas = null;
  if (r.avisos) hecho.avisos = vaciarHoja(H.avisos);
  if (r.cupones) hecho.cupones = vaciarHoja(H.cupones);
  var props = PropertiesService.getScriptProperties();
  ['resumen_ultimo', 'resumen_dia', 'meta_ok', 'meta_error', 'aviso_stock_doble', 'aviso_stock_individual'].forEach(function (k) { props.deleteProperty(k); });
  var real = r.stock || {}, s = stock();
  Object.keys(real).forEach(function (id) {
    if (!s[id] || real[id] === '' || real[id] == null) return;
    var cuenta = Math.max(0, Math.floor(num(real[id]))), dif = cuenta - s[id].disponible;
    if (!dif) return;
    agregar(H.mov, {fecha: ahora(), tipo: 'ajuste', cantidad: dif, motivo: 'Conteo real al empezar de cero', producto: id});
    hecho.ajustes.push({producto: id, cantidad: dif, queda: cuenta});
  });
  return hecho;
}

/* ================= TABLERO: lo que sirve para decidir ================= */
/* Junta en una sola respuesta: ventas reales (planilla, con el período anterior para comparar), reservas por
   transferencia que se pagan o no, cuántos días de stock quedan, anuncios (Meta) y tráfico (Google Analytics).
   Google Analytics se lee con el servicio avanzado "Google Analytics Data API" de Apps Script (corre con tu
   usuario de Google, no hace falta token) y el número de propiedad en Configuración (ga_property_id). */
function periodoAtras(dias, atras) {
  var fin = new Date(ahora().getTime() - atras * dias * DIA), ini = new Date(fin.getTime() - (dias - 1) * DIA);
  return {since: Utilities.formatDate(ini, TZ, 'yyyy-MM-dd'), until: Utilities.formatDate(fin, TZ, 'yyyy-MM-dd')};
}
function ventasEntre(c, per, P) {
  var com = num(c.comision_mp) / 100, o = {pedidos: 0, unidades: 0, facturado: 0, neto: 0, tarjeta: 0, transferencia: 0, porProducto: {doble: 0, individual: 0}, fuera: 0, sinEnvio: {doble: 0, individual: 0}};
  P.forEach(function (p) {
    if (VENDIDO.indexOf(p.estado) < 0) return;
    var dia = Utilities.formatDate(new Date(tsDe(p.pagado_el) || tsDe(p.fecha)), TZ, 'yyyy-MM-dd');
    if (dia < per.since || dia > per.until) return;
    var t = num(p.total); o.pedidos++; o.facturado += t; o.neto += p.pago === 'tarjeta' ? t * (1 - com) : t; o[p.pago === 'tarjeta' ? 'tarjeta' : 'transferencia']++;
    if (esFuera(p)) o.fuera++;
    itemsDe(p).forEach(function (it) { var id = it.producto === 'individual' ? 'individual' : 'doble'; o.porProducto[id] += num(it.cantidad); o.unidades += num(it.cantidad); if (esMano(p)) o.sinEnvio[id] += num(it.cantidad); });
  });
  o.neto = Math.round(o.neto);
  return o;
}
function reservasEntre(per, P) {   // pedidos por transferencia hechos en el período: ¿cuántos se pagaron?
  var o = {total: 0, pagadas: 0, vencidas: 0, esperando: 0};
  P.forEach(function (p) {
    if (p.pago !== 'transferencia' || esFuera(p)) return;
    var dia = Utilities.formatDate(new Date(tsDe(p.fecha)), TZ, 'yyyy-MM-dd');
    if (dia < per.since || dia > per.until) return;
    o.total++;
    if (VENDIDO.indexOf(p.estado) >= 0) o.pagadas++; else if (p.estado === 'reserva') o.esperando++; else o.vencidas++;
  });
  return o;
}
function leerGA(c, dias, forzar) {
  var prop = String(c.ga_property_id || '').replace(/\D/g, '');
  if (!prop) return {falta: 'propiedad'};
  if (typeof AnalyticsData === 'undefined') return {falta: 'servicio'};
  var cur = periodoAtras(dias, 0), prev = periodoAtras(dias, 1), clave = 'ga3_' + prop + '_' + cur.since + '_' + cur.until, cache = CacheService.getScriptCache(), g = cache.get(clave);
  if (g && !forzar) return JSON.parse(g);
  var rango = [{startDate: cur.since, endDate: cur.until}], dos = [{startDate: cur.since, endDate: cur.until, name: 'actual'}, {startDate: prev.since, endDate: prev.until, name: 'anterior'}];
  var soloAR = {filter: {fieldName: 'countryId', stringFilter: {value: 'AR'}}};   // provincias y ciudades: solo Argentina (afuera son robots de Meta/Google revisando la web)
  function dim(n, lim, f) { var q = {dateRanges: rango, dimensions: [{name: n}], metrics: [{name: 'sessions'}], orderBys: [{metric: {metricName: 'sessions'}, desc: true}], limit: lim || 6}; if (f) q.dimensionFilter = f; return q; }
  var res, intento = 0;
  while (true) try {   // si Google falla un momento (502, 503, "Internal error"), reintenta una vez antes de rendirse
    res = AnalyticsData.Properties.batchRunReports({requests: [
      {dateRanges: dos, metrics: [{name: 'sessions'}, {name: 'totalUsers'}, {name: 'newUsers'}]},
      dim('sessionDefaultChannelGroup'), dim('deviceCategory', 3), dim('region', 6, soloAR),
      {dateRanges: rango, dimensions: [{name: 'eventName'}], metrics: [{name: 'eventCount'}],
        dimensionFilter: {filter: {fieldName: 'eventName', inListFilter: {values: ['view_item_list', 'add_to_cart', 'begin_checkout', 'add_payment_info', 'purchase']}}}}
    ]}, 'properties/' + prop);
    break;
  } catch (e) {
    var m = String(e.message || e), momentanea = /\b5\d\d\b|\b429\b|Server Error|Internal error|Service unavailable|timed? ?out|Backend Error|Exhausted|quota|RESOURCE_EXHAUSTED|rate limit/i.test(m);
    if (momentanea && intento++ < 2) { Utilities.sleep(intento * 3000); continue; }   // espera 3 s y después 6 s
    if (momentanea) {   // si Google sigue sin responder, muestra los últimos números buenos (guardados hasta 6 horas)
      var detalle = m.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 220), ok = cache.get('gaok_' + clave);
      if (ok) { var viejo = JSON.parse(ok); viejo.viejo = true; viejo.detalle = detalle; return viejo; }
      return {error: 'temporal', detalle: detalle};
    }
    if (/permission|403|not have/i.test(m)) m = 'Tu usuario de Google no tiene acceso a esa propiedad de Analytics, o el número no es el correcto.';
    return {error: m.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 220)};
  }
  var R = res.reports || [];
  function filasDe(r) { return ((r && r.rows) || []).map(function (x) { return {d: x.dimensionValues ? x.dimensionValues.map(function (v) { return v.value; }) : [], m: x.metricValues.map(function (v) { return num(v.value); })}; }); }
  var tot = {actual: {sesiones: 0, personas: 0, nuevas: 0}, anterior: {sesiones: 0, personas: 0, nuevas: 0}};
  filasDe(R[0]).forEach(function (x) { var k = x.d[x.d.length - 1] === 'anterior' ? 'anterior' : 'actual'; tot[k] = {sesiones: x.m[0], personas: x.m[1], nuevas: x.m[2]}; });
  var lista = function (r) { return filasDe(r).map(function (x) { return {nombre: x.d[0], sesiones: x.m[0]}; }); };
  var ev = {}; filasDe(R[4]).forEach(function (x) { ev[x.d[0]] = x.m[0]; });
  var out = {total: tot, canales: lista(R[1]), dispositivos: lista(R[2]), regiones: lista(R[3]), eventos: ev, periodo: cur};
  try {   // segundo pedido: de qué sitio llegan (Instagram, Facebook, Google…), todas las provincias y las ciudades
    var R2 = AnalyticsData.Properties.batchRunReports({requests: [
      {dateRanges: rango, dimensions: [{name: 'sessionSource'}, {name: 'sessionMedium'}], metrics: [{name: 'sessions'}], orderBys: [{metric: {metricName: 'sessions'}, desc: true}], limit: 25},
      {dateRanges: rango, dimensions: [{name: 'region'}], metrics: [{name: 'sessions'}], orderBys: [{metric: {metricName: 'sessions'}, desc: true}], limit: 40, dimensionFilter: soloAR},
      {dateRanges: rango, dimensions: [{name: 'city'}, {name: 'region'}], metrics: [{name: 'sessions'}], orderBys: [{metric: {metricName: 'sessions'}, desc: true}], limit: 40, dimensionFilter: soloAR}
    ]}, 'properties/' + prop).reports || [];
    out.fuentes = filasDe(R2[0]).map(function (x) { return {fuente: x.d[0], medio: x.d[1], sesiones: x.m[0]}; });
    out.regiones = lista(R2[1]);
    out.ciudades = filasDe(R2[2]).map(function (x) { return {nombre: x.d[0], region: x.d[1], sesiones: x.m[0]}; });
  } catch (e) { console.error(e); }
  out.guardado = ahora().getTime();
  cache.put(clave, JSON.stringify(out), 1800);
  try { cache.put('gaok_' + clave, JSON.stringify(out), 21600); } catch (e) {}
  return out;
}
/* Para revisar Analytics desde el editor: elegí probarGA arriba y tocá Ejecutar. El resultado sale en el Registro de ejecución. */
function probarGA() {
  var prop = String(cfg().ga_property_id || '').replace(/\D/g, '');
  if (!prop) { console.log('Falta el ID de propiedad de Analytics en Configuración.'); return; }
  if (typeof AnalyticsData === 'undefined') { console.log('Falta agregar el servicio "Google Analytics Data API" (Servicios → +).'); return; }
  try {
    var r = AnalyticsData.Properties.runReport({dateRanges: [{startDate: '7daysAgo', endDate: 'today'}], metrics: [{name: 'sessions'}]}, 'properties/' + prop);
    console.log('ANDA BIEN. Visitas de los últimos 7 días: ' + (((r.rows || [])[0] || {metricValues: [{value: 0}]}).metricValues[0].value) + ' (propiedad ' + prop + ').');
  } catch (e) { console.log('Google respondió con este error (copialo y pasáselo a Claude): ' + (e.message || e)); }
}
/* ---------- zonas: dónde miran (Analytics) y dónde compran (dirección de envío de los pedidos) ---------- */
function sinAcentos(s) { return String(s || '').toLowerCase().replace(/[áàä]/g, 'a').replace(/[éèë]/g, 'e').replace(/[íìï]/g, 'i').replace(/[óòö]/g, 'o').replace(/[úùü]/g, 'u').replace(/ñ/g, 'n').trim(); }
function claveProv(nombre, deAnalytics) {   // une "Cordoba Province" (Analytics) con "CORDOBA" (planilla)
  var s = sinAcentos(nombre);
  if (deAnalytics && s === 'buenos aires') return 'capital federal';   // en Analytics, "Buenos Aires" a secas es la ciudad
  if (/autonom|caba|capital federal|ciudad de buenos aires/.test(s)) return 'capital federal';
  return s.replace(/ province$/, '').replace(/^provincia de /, '').replace(/ provincia$/, '').trim();
}
function zonasEntre(per, P, ga) {
  var prov = {}, ciu = {};
  function p(k, nombre) { return prov[k] || (prov[k] = {clave: k, nombre: nombre, visitas: 0, ventas: 0, cobrado: 0}); }
  function c(k, nombre, pk) { return ciu[k] || (ciu[k] = {nombre: nombre, provincia: pk, visitas: 0, ventas: 0, cobrado: 0}); }
  P.forEach(function (x) {
    if (VENDIDO.indexOf(x.estado) < 0) return;
    var dia = Utilities.formatDate(new Date(tsDe(x.pagado_el) || tsDe(x.fecha)), TZ, 'yyyy-MM-dd');
    if (dia < per.since || dia > per.until) return;
    var partes = String(x.prov_loc_cp || '').split(' / '), pk = claveProv(partes[0]), loc = partes[1] || '';
    if (!pk) return;
    var a = p(pk, partes[0]); a.ventas++; a.cobrado += num(x.total);
    if (pk === 'capital federal') loc = 'Ciudad de Buenos Aires';   // los barrios de Capital van juntos (Analytics los ve como una sola ciudad)
    if (loc) { var b = c(pk + '|' + sinAcentos(loc), loc, pk); b.ventas++; b.cobrado += num(x.total); }
  });
  if (ga && ga.regiones) ga.regiones.forEach(function (x) { if (/not set/.test(x.nombre)) return; p(claveProv(x.nombre, true), x.nombre).visitas += x.sesiones; });
  if (ga && ga.ciudades) ga.ciudades.forEach(function (x) { if (/not set/.test(x.nombre)) return; var pk = claveProv(x.region, true), nom = pk === 'capital federal' ? 'Ciudad de Buenos Aires' : x.nombre; c(pk + '|' + sinAcentos(nom), nom, pk).visitas += x.sesiones; });
  function orden(a, b) { return (b.ventas - a.ventas) || (b.visitas - a.visitas); }
  return {provincias: Object.keys(prov).map(function (k) { return prov[k]; }).sort(orden), ciudades: Object.keys(ciu).map(function (k) { return ciu[k]; }).sort(orden).slice(0, 15)};
}
function tablero(r) {
  var c = cfg(), dias = Math.round(num(r.dias)) >= 1 && Math.round(num(r.dias)) <= 31 ? Math.round(num(r.dias)) : 7, P = filas(H.pedidos), s = stock();   // 1, 7, 30 o los días que van del mes ("Este mes")
  var cur = periodoAtras(dias, 0), prev = periodoAtras(dias, 1), ult30 = ventasEntre(c, periodoAtras(30, 0), P);
  var stk = {};
  productos(c).filter(function (p) { return p.activo || s[p.id].ingresado > 0; }).forEach(function (p) {
    var porDia = ult30.porProducto[p.id] / 30;
    stk[p.id] = {nombre: p.nombre, disponible: Math.max(0, s[p.id].disponible), porDia: Math.round(porDia * 100) / 100, dias: porDia > 0 ? Math.floor(Math.max(0, s[p.id].disponible) / porDia) : null};
  });
  var meta = leerMetaAds(c, dias, !!r.forzar), ga = leerGA(c, dias, !!r.forzar);
  return {dias: dias, zonas: zonasEntre(cur, P, ga && ga.total ? ga : null), periodo: cur, ventas: ventasEntre(c, cur, P), anterior: ventasEntre(c, prev, P), reservas: reservasEntre(cur, P), stock: stk,
    meta: meta && meta.total ? {inversion: meta.total.inversion, compras: meta.total.compras, clics: meta.total.clics} : {falta: meta && (meta.falta || meta.error) ? (meta.falta || 'error') : ''},
    ga: ga};
}

/* ================= MAILS ================= */
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (x) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[x]; }); }
function boton(url, txt) { return '<p style="margin:24px 0"><a href="' + url + '" style="background:#4E5B3A;color:#F2F3EC;text-decoration:none;font-weight:bold;padding:14px 22px;border-radius:10px;display:inline-block">' + txt + '</a></p>'; }
function plantilla(titulo, cuerpo, c) {
  var wa = c.whatsapp && c.whatsapp.length > 6 ? '<a href="https://wa.me/' + c.whatsapp + '" style="color:#4E5B3A">WhatsApp</a>' : '';
  return '<div style="background:#F2F3EC;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#1E2418">' +
    '<div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden">' +
    '<div style="background:#4E5B3A;color:#F2F3EC;padding:18px 24px;font-size:20px;font-weight:bold">🐾 Los Perrines</div>' +
    '<div style="padding:24px;font-size:15px;line-height:1.55"><h1 style="font-size:22px;margin:0 0 14px">' + titulo + '</h1>' + cuerpo + '</div>' +
    '<div style="padding:16px 24px;border-top:1px solid #D9DCCF;font-size:13px;color:#5E6656">¿Dudas? Escribinos por ' + (wa || 'mail respondiendo este correo') +
    '.<br>🇦🇷 Industria argentina · <a href="' + c.url_web + '" style="color:#4E5B3A">losperrines.com.ar</a></div></div></div>';
}
function detalle(p, c) {
  var dest = esMano(p) ? detalleEntregaMano() : p.entrega === 'sucursal' ? 'Retiro en sucursal Andreani <b>' + esc(p.sucursal) + '</b>'
    : esc(p.calle + ' ' + p.numero + (p.piso ? ', piso ' + p.piso : '') + (p.depto ? ' depto ' + p.depto : '')) + '<br>' + esc(p.prov_loc_cp);
  return '<table style="width:100%;border-collapse:collapse;font-size:14px;margin:12px 0">' +
    '<tr><td style="padding:6px 0;color:#5E6656">Pedido</td><td style="text-align:right"><b>' + p.id + '</b></td></tr>' +
    '<tr><td style="padding:6px 0;color:#5E6656">Productos</td><td style="text-align:right">' + esc(textoItems(p, c)) + '</td></tr>' +
    (p.cupon ? '<tr><td style="padding:6px 0;color:#5E6656">Código ' + esc(p.cupon) + '</td><td style="text-align:right">−' + plata(p.descuento) + '</td></tr>' : '') +
    (!p.cupon && p.bonificacion ? '<tr><td style="padding:6px 0;color:#5E6656">' + esc(p.bonificacion) + '</td><td style="text-align:right">' + (num(p.descuento) > 0 ? '−' + plata(p.descuento) : '') + '</td></tr>' : '') +
    '<tr><td style="padding:6px 0;color:#5E6656">Total</td><td style="text-align:right"><b>' + plata(p.total) + '</b> (' + (MEDIOS[p.medio] || (p.pago === 'tarjeta' ? 'tarjeta' : 'transferencia')) + ')</td></tr>' +
    (esMano(p) ? '' : '<tr><td style="padding:6px 0;color:#5E6656">Envío</td><td style="text-align:right">Gratis</td></tr>') + '</table>' +
    '<p style="margin:8px 0 0;color:#5E6656;font-size:14px">' + (esMano(p) ? 'Entrega:' : 'Envío a:') + '<br><span style="color:#1E2418">' + dest + '</span></p>';
}
function mailCompraTransferencia(p, c) {
  var t = '<div style="background:#F7F8F3;border:1px dashed #D9DCCF;border-radius:12px;padding:14px;margin:14px 0">' +
    (c.alias ? 'Alias: <b>' + esc(c.alias) + '</b><br>' : '') + (c.cbu ? 'CBU/CVU: <b>' + esc(c.cbu) + '</b><br>' : '') +
    (c.titular ? 'Titular: ' + esc(c.titular) + '<br>' : '') + (c.banco ? 'Banco: ' + esc(c.banco) + '<br>' : '') +
    'Importe: <b>' + plata(p.total) + '</b></div>';
  enviar(p.email, '¡Gracias por tu compra! Pedido ' + p.id, plantilla('¡Gracias, ' + esc(p.nombre) + '!',
    '<p>Reservamos tu pedido. Para confirmarlo, transferí el importe antes del <b>' + fmtFecha(p.vence) + '</b>:</p>' + t +
    '<p>Mandanos el comprobante por WhatsApp indicando el número de pedido. Apenas lo recibamos, preparamos el envío.</p>' + detalle(p, c), c), c);
}
function mailPagoTransferencia(p, c) {
  enviar(p.email, 'Recibimos tu pago · Pedido ' + p.id, plantilla('¡Pago recibido!',
    '<p>Hola ' + esc(p.nombre) + ', confirmamos tu transferencia. Ya estamos preparando tu pedido y te avisamos cuando salga, con el número de seguimiento.</p>' + detalle(p, c), c), c);
}
function mailPagoTarjeta(p, c) {
  enviar(p.email, '¡Gracias por tu compra! Pedido ' + p.id, plantilla('¡Gracias, ' + esc(p.nombre) + '!',
    '<p>Tu pago con Mercado Pago fue aprobado. Ya estamos preparando tu pedido y te avisamos cuando salga, con el número de seguimiento.</p>' + detalle(p, c), c), c);
}
function mailDespacho(p, c) {
  var link = 'https://www.andreani.com/envio/' + p.tracking;
  enviar(p.email, 'Tu pedido de Los Perrines ya está en camino 🐾', plantilla('¡Tu pedido ya salió!',
    '<p>Hola ' + esc(p.nombre) + ', tu pedido <b>' + p.id + '</b> ya está en camino.</p>' + boton(link, 'Seguí tu envío') +
    '<p style="color:#5E6656;font-size:14px">Número de seguimiento: <b>' + p.tracking + '</b></p>' + detalle(p, c), c), c);
}
/* ================= VENDEDORES (16/11/2026) =================
   Cada vendedor tiene un código (hoja Cupones) con su mail y su comisión por funda.
   Regla del dueño: la comisión se GANA cuando el pedido queda pagado, aunque después el cliente
   lo devuelva o se cancele (el riesgo lo asume el negocio). Se paga una vez por semana, los viernes.
   Al pagarse un pedido con código se fija la comisión en la columna `comision` del pedido (no cambia
   si después se modifica la comisión del código) y se le avisa por mail al vendedor (sin datos del cliente). */
function cuponDe(codigo) { codigo = String(codigo || '').toUpperCase(); return codigo ? listaCupones().filter(function (k) { return k.codigo === codigo; })[0] : null; }
function esVendedor(cup) { return !!cup && (cup.comision > 0 || emailOk(cup.email)); }
function fundasDe(p) { var its = []; try { its = typeof p.items === 'string' ? JSON.parse(p.items) : (p.items || []); } catch (e) {} return its.reduce(function (a, it) { return a + num(it.cantidad); }, 0) || 1; }
function comisionDe(p, cup) { var c0 = String(p.comision == null ? '' : p.comision); return c0 !== '' ? num(c0) : (cup ? num(cup.comision) * fundasDe(p) : 0); }
function avisoVendedor(p, c) {
  try {
    var cup = cuponDe(p.cupon); if (!esVendedor(cup)) return;
    var unidades = fundasDe(p), monto = num(cup.comision) * unidades;
    var fila = pedido(p.id); if (fila) setear(H.pedidos, fila._fila, {comision: monto});
    if (!emailOk(cup.email)) return;
    var its = []; try { its = typeof p.items === 'string' ? JSON.parse(p.items) : (p.items || []); } catch (e) {}
    var hoy = ahora(), mes = Utilities.formatDate(hoy, TZ, 'yyyyMM'), fundasMes = 0, plataMes = 0;
    filas(H.pedidos).forEach(function (x) {
      if (String(x.cupon).toUpperCase() !== cup.codigo || !(x.pagado_el instanceof Date)) return;
      if (Utilities.formatDate(x.pagado_el, TZ, 'yyyyMM') !== mes) return;
      fundasMes += fundasDe(x); plataMes += comisionDe(x, cup);
    });
    var lista = its.map(function (it) { return num(it.cantidad) + ' × ' + esc(it.nombre || it.producto); }).join('<br>');
    var com = monto > 0 ? '<p style="font-size:18px">Tu comisión por esta venta: <b>' + plata(monto) + '</b></p>' : '';
    var acum = '<p>Este mes llevás <b>' + fundasMes + ' funda' + (fundasMes === 1 ? '' : 's') + '</b> vendida' + (fundasMes === 1 ? '' : 's') + (plataMes > 0 ? ' · <b>' + plata(plataMes) + '</b> de comisión' : '') + '.</p>';
    enviar(cup.email, '¡Vendiste con tu código ' + cup.codigo + '! 🐶', plantilla('¡Entró una venta con tu código!',
      '<p>Se acaba de pagar una compra con tu código <b>' + esc(cup.codigo) + '</b>:</p><p>' + lista + '</p>' + com + acum +
      '<p style="color:#5E6656;font-size:14px">Las comisiones se pagan <b>todos los viernes</b>. Gracias por recomendar Los Perrines.</p>', c), c);
  } catch (e) { console.log('avisoVendedor: ' + e.message); }
}
/* Lo que se le debe a cada vendedor: pedidos con su código que se pagaron (aunque después se hayan
   devuelto o cancelado) y que todavía no entraron en un pago de la hoja PagosVendedores. */
function vendedoresResumen() {
  hojaOk(H.pagosv);
  var pagos = filas(H.pagosv), pagados = {};
  pagos.forEach(function (x) { String(x.pedidos || '').split(',').forEach(function (id) { id = id.trim(); if (id) pagados[id] = 1; }); });
  var cups = listaCupones().filter(esVendedor), P = filas(H.pedidos);
  var vend = cups.map(function (cup) {
    var pend = [], cobradoF = 0;
    P.forEach(function (p) {
      if (String(p.cupon).toUpperCase() !== cup.codigo || !(p.pagado_el instanceof Date)) return;
      if (pagados[p.id]) { cobradoF += fundasDe(p); return; }
      pend.push({id: p.id, pagado_el: fmtFecha(p.pagado_el), ts: p.pagado_el.getTime(), fundas: fundasDe(p), monto: comisionDe(p, cup), estado: p.estado, items: textoItems(p, cfg())});
    });
    pend.sort(function (a, b) { return a.ts - b.ts; });
    var mios = pagos.filter(function (x) { return String(x.codigo).toUpperCase() === cup.codigo; });
    var ult = mios.length ? mios[mios.length - 1] : null;
    return {codigo: cup.codigo, email: cup.email, comision: cup.comision, activo: cup.activo, pendientes: pend,
      deuda: pend.reduce(function (a, x) { return a + x.monto; }, 0), fundasPend: pend.reduce(function (a, x) { return a + x.fundas; }, 0),
      cobrado: mios.reduce(function (a, x) { return a + num(x.monto); }, 0), fundasCobradas: cobradoF,
      ultimoPago: ult ? {fecha: fmtFecha(ult.fecha), monto: num(ult.monto)} : null};
  });
  vend.sort(function (a, b) { return b.deuda - a.deuda || (a.codigo < b.codigo ? -1 : 1); });
  return {vendedores: vend, pagos: pagos.slice(-30).reverse().map(function (x) { return {fecha: fmtFecha(x.fecha), codigo: x.codigo, monto: num(x.monto), fundas: num(x.fundas), pedidos: String(x.pedidos || '')}; }),
    deuda: vend.reduce(function (a, v) { return a + v.deuda; }, 0)};
}
/* En el resumen de las 20 h del jueves ("mañana") y del viernes ("hoy"): a quién hay que pagarle comisión. */
function lineaComisionesResumen() {
  try {
    var dia = String(new Date(Utilities.formatDate(ahora(), TZ, 'yyyy-MM-dd') + 'T12:00:00Z').getUTCDay()); if (dia !== '4' && dia !== '5') return '';   // 4 = jueves, 5 = viernes (hora de Argentina)
    var r = vendedoresResumen(), v = r.vendedores.filter(function (x) { return x.deuda > 0; }); if (!v.length) return '';
    return '<div style="background:#EEF1DB;border-radius:12px;padding:12px 14px;margin:18px 0 0"><b>' + (dia === '4' ? 'Mañana es viernes: comisiones para pagar' : 'Hoy es viernes: comisiones para pagar') + ' (' + plata(r.deuda) + ')</b>' +
      '<ul style="margin:6px 0 0;padding-left:18px">' + v.map(function (x) { return '<li><b>' + esc(x.codigo) + '</b>: ' + plata(x.deuda) + ' (' + x.fundasPend + ' funda' + (x.fundasPend === 1 ? '' : 's') + ')</li>'; }).join('') + '</ul>' +
      '<p style="margin:6px 0 0;color:#5E6656;font-size:14px">Cuando les transfieras, tocá "Le pagué" en el panel → Vendedores.</p></div>';
  } catch (e) { return ''; }
}
/* Registra el pago de todo lo pendiente de un vendedor. `monto` es el que vio el dueño en la pantalla:
   si mientras tanto entró otra venta, no paga de más sin avisar. */
function pagarVendedor(codigo, montoVisto) {
  var r = vendedoresResumen(), v = r.vendedores.filter(function (x) { return x.codigo === String(codigo || '').toUpperCase(); })[0];
  if (!v) throw new Error('No encontré ese vendedor.');
  if (!v.pendientes.length) throw new Error('No le debés nada a ' + v.codigo + '.');
  if (montoVisto != null && num(montoVisto) !== v.deuda) throw new Error('Entró otra venta mientras mirabas: ahora le debés ' + plata(v.deuda) + '. Tocá ↻ y revisá.');
  agregar(H.pagosv, {fecha: ahora(), codigo: v.codigo, monto: v.deuda, fundas: v.fundasPend, pedidos: v.pendientes.map(function (x) { return x.id; }).join(',')});
  var c = cfg();
  if (emailOk(v.email)) try {
    enviar(v.email, 'Te pagamos tu comisión · Los Perrines 🐶', plantilla('¡Te pagamos!',
      '<p>Te transferimos <b>' + plata(v.deuda) + '</b> por <b>' + v.fundasPend + ' funda' + (v.fundasPend === 1 ? '' : 's') + '</b> vendida' + (v.fundasPend === 1 ? '' : 's') + ' con tu código <b>' + esc(v.codigo) + '</b>.</p>' +
      '<p style="color:#5E6656;font-size:14px">Gracias por recomendar Los Perrines. Seguimos el próximo viernes.</p>', c), c);
  } catch (e) {}
  return {pagado: v.deuda, fundas: v.fundasPend};
}
function avisoDueño(asunto, p, c) {
  if (!c.email_aviso) return;
  enviar(c.email_aviso, asunto, plantilla(asunto, '<p>' + esc(p.nombre + ' ' + p.apellido) + ' · ' + esc(p.email) + ' · ' + esc(p.cel_cod + ' ' + p.cel_num) + '</p>' + detalle(p, c), c), c);
}
function enviar(to, asunto, html, c) {
  if (!to) return;   // pedidos mayoristas: al negocio no se le manda ningún mail (decisión del dueño, 20/11/2026)
  if (MailApp.getRemainingDailyQuota() < 1) throw new Error('Se alcanzó el límite diario de mails de Google. Los que faltan se pueden mandar mañana.');
  MailApp.sendEmail({to: to, subject: asunto, htmlBody: html, name: 'Los Perrines', replyTo: c.email_aviso || undefined});
}

/* ================= PRUEBA ================= */
function probarMail() {
  var c = cfg();
  if (!c.email_aviso) throw new Error('Cargá email_aviso en la hoja Config.');
  enviar(c.email_aviso, 'Prueba de mail de Los Perrines', plantilla('Funciona 🎉', '<p>Si ves este mail, los envíos funcionan.</p>', c), c);
}

/* ================= COSTOS ================= */
function leerCostos() {
  var sh = SpreadsheetApp.getActive().getSheetByName('Costos');
  if (!sh) return null;
  var v = sh.getRange(1, 1).getValue();
  return v ? JSON.parse(v) : null;
}
function guardarCostos(d) {
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName('Costos') || ss.insertSheet('Costos');
  var s = JSON.stringify(d || {});
  if (s.length > 45000) throw new Error('Demasiados datos de costos.');
  sh.getRange(1, 1).setValue(s);
  return {};
}

/* ================= PAGOS A PROVEEDORES ================= */
function leerDoc(nombre) {
  var sh = SpreadsheetApp.getActive().getSheetByName(nombre);
  if (!sh) return null;
  var v = sh.getRange(1, 1).getValue();
  return v ? JSON.parse(v) : null;
}
function guardarDoc(nombre, d) {
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(nombre) || ss.insertSheet(nombre);
  var s = JSON.stringify(d || {});
  if (s.length > 45000) throw new Error('Demasiados datos en ' + nombre + '.');
  sh.getRange(1, 1).setValue(s);
  return {};
}

/* ================= FOTOS Y VIDEOS ================= */
function carpetaMedia() {
  var it = DriveApp.getFoldersByName('Los Perrines - Fotos y videos');
  return it.hasNext() ? it.next() : DriveApp.createFolder('Los Perrines - Fotos y videos');
}
function listaMedia() {
  var sh = hoja(H.media); if (!sh) return [];
  return filas(H.media).map(function (m) {
    return {id: String(m.id), destino: String(m.destino), tipo: String(m.tipo), nombre: String(m.nombre), orden: num(m.orden), principal: m.principal === 'SI', drive: String(m.drive_id)};
  }).sort(function (a, b) { return a.destino === b.destino ? a.orden - b.orden : (a.destino < b.destino ? -1 : 1); });
}
function subirMedia(r) {
  asegurarHoja(H.media);
  var destino = limpiar(r.destino, 30) || 'portada', mime = String(r.mime || ''), tipo = /^video\//.test(mime) ? 'video' : 'img';
  if (!/^(image|video)\//.test(mime)) throw new Error('Solo se pueden subir fotos o videos.');
  if (!r.data) throw new Error('El archivo llegó vacío.');
  var blob = Utilities.newBlob(Utilities.base64Decode(r.data), mime, limpiar(r.nombre, 80) || ('archivo-' + Date.now()));
  var f = carpetaMedia().createFile(blob);
  f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var actuales = listaMedia().filter(function (m) { return m.destino === destino; });
  var orden = actuales.reduce(function (a, m) { return Math.max(a, m.orden); }, 0) + 1;
  var principal = tipo === 'img' && !actuales.some(function (m) { return m.principal; }) ? 'SI' : 'NO';
  var id = Utilities.getUuid().slice(0, 8);
  agregar(H.media, {id: id, fecha: ahora(), destino: destino, tipo: tipo, nombre: blob.getName(), orden: orden, principal: principal, drive_id: f.getId()});
  return {id: id, drive: f.getId()};
}
/* Video de YouTube por link (18/11/2026, pedido del dueño): en la web arranca solo, sin sonido y casi sin menú
   (con Drive el menú del reproductor tapaba el video). Se guarda como tipo 'yt' con el código del video en drive_id. */
function idYoutube(u) {
  u = String(u || '').trim();
  var m = u.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/|v\/))([A-Za-z0-9_-]{11})/);
  if (m) return m[1];
  return /^[A-Za-z0-9_-]{11}$/.test(u) ? u : '';
}
function linkMedia(r) {
  asegurarHoja(H.media);
  var yt = idYoutube(r.url);
  if (!yt) throw new Error('No reconozco ese link. Copiá el link del video de YouTube (por ejemplo https://youtu.be/...).');
  var destino = limpiar(r.destino, 30) || 'portada';
  var actuales = listaMedia().filter(function (m) { return m.destino === destino; });
  var orden = actuales.reduce(function (a, m) { return Math.max(a, m.orden); }, 0) + 1;
  var id = Utilities.getUuid().slice(0, 8);
  agregar(H.media, {id: id, fecha: ahora(), destino: destino, tipo: 'yt', nombre: 'YouTube ' + yt, orden: orden, principal: 'NO', drive_id: yt});
  return {id: id, yt: yt};
}
function filaMedia(id) { var m = filas(H.media).filter(function (x) { return String(x.id) === String(id); })[0]; if (!m) throw new Error('No encontré ese archivo.'); return m; }
function borrarMedia(id) {
  var m = filaMedia(id);
  if (String(m.tipo) !== 'yt') { try { DriveApp.getFileById(String(m.drive_id)).setTrashed(true); } catch (e) {} }
  hoja(H.media).deleteRow(m._fila);
  if (m.principal === 'SI') { var otra = listaMedia().filter(function (x) { return x.destino === String(m.destino) && x.tipo === 'img'; })[0]; if (otra) principalMedia(otra.id); }
  return {};
}
function ordenMedia(id, dir) {
  var m = filaMedia(id), mismos = filas(H.media).filter(function (x) { return String(x.destino) === String(m.destino); }).sort(function (a, b) { return num(a.orden) - num(b.orden); });
  var i = mismos.map(function (x) { return String(x.id); }).indexOf(String(id)), j = i + (num(dir) < 0 ? -1 : 1);
  if (j < 0 || j >= mismos.length) return {};
  mismos.forEach(function (x, k) { x.orden = k + 1; });
  var t = mismos[i].orden; mismos[i].orden = mismos[j].orden; mismos[j].orden = t;
  mismos.forEach(function (x) { setear(H.media, x._fila, {orden: x.orden}); });
  return {};
}
/* Ordenar todas las fotos de un destino de una vez (13/12/2026): ids en el orden elegido; las que no vienen quedan al final como estaban. */
function ordenMediaLista(destino, ids) {
  ids = (Array.isArray(ids) ? ids : []).map(String);
  var mismos = filas(H.media).filter(function (x) { return String(x.destino) === String(destino); }).sort(function (a, b) { return num(a.orden) - num(b.orden); });
  var pos = {}; ids.forEach(function (id, k) { if (!(id in pos)) pos[id] = k; });
  mismos.sort(function (a, b) { var pa = String(a.id) in pos ? pos[String(a.id)] : 1e6, pb = String(b.id) in pos ? pos[String(b.id)] : 1e6; return pa - pb || num(a.orden) - num(b.orden); });
  mismos.forEach(function (x, k) { if (num(x.orden) !== k + 1) setear(H.media, x._fila, {orden: k + 1}); });
  return {};
}
function principalMedia(id) {
  var m = filaMedia(id); if (String(m.tipo) !== 'img') throw new Error('La principal tiene que ser una foto.');
  filas(H.media).forEach(function (x) { if (String(x.destino) === String(m.destino)) setear(H.media, x._fila, {principal: String(x.id) === String(id) ? 'SI' : 'NO'}); });
  return {};
}

/* ================= RECUPERAR VENTAS ================= */
function hojaOk(n) { return asegurarHoja(n); }
function emailOk(e) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e || ''); }
var _bajas = null;
function dadoDeBaja(email) {
  if (!_bajas) { hojaOk(H.bajas); _bajas = {}; filas(H.bajas).forEach(function (b) { _bajas[String(b.email).toLowerCase()] = 1; }); }
  return !!_bajas[String(email || '').toLowerCase()];
}
function firmaBaja(email) {
  var props = PropertiesService.getScriptProperties(), k = props.getProperty('secreto_bajas');
  if (!k) { k = Utilities.getUuid(); props.setProperty('secreto_bajas', k); }
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(String(email).toLowerCase(), k)).slice(0, 16);
}
function linkBaja(email) { return ScriptApp.getService().getUrl() + '?baja=' + encodeURIComponent(email) + '&t=' + firmaBaja(email); }
function pieBaja(email) { return '<p style="font-size:12px;color:#8A9180;margin-top:18px">¿No querés recibir más recordatorios? <a href="' + linkBaja(email) + '" style="color:#8A9180">Darme de baja</a>.</p>'; }
function darDeBaja(email, t) {
  email = String(email || '').toLowerCase();
  var ok = emailOk(email) && t === firmaBaja(email);
  if (ok && !dadoDeBaja(email)) { agregar(H.bajas, {fecha: ahora(), email: email}); _bajas = null; }
  return HtmlService.createHtmlOutput('<div style="font-family:Arial;max-width:420px;margin:60px auto;text-align:center;color:#1E2418"><h2>🐾 Los Perrines</h2><p>' +
    (ok ? 'Listo, no vas a recibir más recordatorios.' : 'El link no es válido.') + '</p></div>').setTitle('Los Perrines');
}
function carritoDe(email) { hojaOk(H.carritos); email = String(email || '').toLowerCase(); return filas(H.carritos).filter(function (x) { return String(x.email).toLowerCase() === email; })[0]; }
function upsertCarrito(email, datos) {
  email = String(email || '').toLowerCase(); if (!emailOk(email)) return;
  var x = carritoDe(email);
  datos.actualizado = ahora();
  if (!x) { agregar(H.carritos, Object.assign({email: email, fecha: ahora(), estado: 'abierto', origen: 'carrito', recordatorio: '', segundo: ''}, datos)); return; }
  if (x.estado === 'compro' && datos.estado !== 'compro' && datos.estado !== 'pedido') return;
  setear(H.carritos, x._fila, datos);
}
function marcarCarritoPorPedido(id, estado) {
  try { hojaOk(H.carritos);
    filas(H.carritos).forEach(function (x) { if (String(x.pedido) === String(id) && x.estado !== 'compro') setear(H.carritos, x._fila, {estado: estado, actualizado: ahora()}); });
  } catch (e) {}
}
function guardarCarrito(r) {
  var email = limpiar(r.email, 100).toLowerCase();
  if (!emailOk(email) || dadoDeBaja(email)) return {};
  var x = carritoDe(email);
  if (x && (x.estado === 'pedido')) return {};
  var items = Array.isArray(r.items) ? r.items.filter(function (i) { return num(i.cantidad) > 0; }).map(function (i) { return {producto: i.producto === 'individual' ? 'individual' : 'doble', cantidad: Math.min(5, Math.floor(num(i.cantidad)))}; }) : [];
  upsertCarrito(email, {nombre: limpiar(r.nombre, 60), apellido: limpiar(r.apellido, 60), cel: limpiar(r.cel, 20), items: JSON.stringify(items), estado: 'abierto', origen: 'carrito'});
  return {};
}
function linkCarrito(itemsJson, extra) {
  var c = cfg(), its = []; try { its = JSON.parse(itemsJson || '[]'); } catch (e) {}
  var q = its.map(function (i) { return i.producto + ':' + i.cantidad; }).join(',');
  return (c.url_web || '').replace(/\/$/, '') + '/?carrito=' + encodeURIComponent(q) + (extra || '');
}
/* Lo que sale el carrito hoy, en pesos y con la promo vigente (01/01/2027, pedido del dueño: sin "% off", que suena a poco). */
function textoPrecioCarrito(itemsJson, c) {
  var its = [], tr = 0, tj = 0, n = Math.max(1, num(c.cuotas_max) || 1), ps = productos(c);
  try { its = JSON.parse(itemsJson || '[]'); } catch (e) {}
  (Array.isArray(its) ? its : []).forEach(function (i) {
    var p = ps.filter(function (x) { return x.id === i.producto; })[0], q = num(i.cantidad);
    if (p && q > 0) { tr += p.transferencia * q; tj += p.tarjeta * q; }
  });
  if (!tr || !tj) return '<p>Recordá: envío gratis a todo el país y hasta ' + n + ' cuotas sin interés.</p>';
  return '<p>Te queda en <b>' + plata(tr) + ' por transferencia</b>' + (n > 1 ? ', o ' + n + ' cuotas sin interés de <b>' + plata(tj / n) + '</b>' : ', o ' + plata(tj) + ' con tarjeta') + '. Con envío gratis a todo el país.</p>';
}
function enviarRecordatorios() {
  var c = cfg(), t = ahora().getTime(), H1 = 3600000;
  hojaOk(H.carritos);
  // 1 y 2: pedidos sin pagar
  filas(H.pedidos).forEach(function (p) {
    if (p.recordatorio || !emailOk(p.email) || dadoDeBaja(p.email)) return;
    var edad = t - new Date(p.fecha).getTime();
    if ((p.estado === 'reserva' || (p.estado === 'vencido' && p.pago === 'transferencia')) && edad >= 24 * H1) {
      enviar(p.email, 'Tu pedido ' + p.id + ' sigue reservado', plantilla('Tu funda te está esperando, ' + esc(p.nombre),
        '<p>Tu pedido <b>' + p.id + '</b> sigue reservado hasta el <b>' + fmtFecha(p.vence) + '</b>. Para confirmarlo, transferí <b>' + plata(p.total) + '</b>:</p>' +
        '<div style="background:#F7F8F3;border:1px dashed #D9DCCF;border-radius:12px;padding:14px;margin:14px 0">' + (c.alias ? 'Alias: <b>' + esc(c.alias) + '</b><br>' : '') + (c.cbu ? 'CBU/CVU: <b>' + esc(c.cbu) + '</b><br>' : '') + (c.titular ? 'Titular: ' + esc(c.titular) : '') + '</div>' +
        '<p>Después mandanos el comprobante por WhatsApp y despachamos tu pedido.</p>' + pieBaja(p.email), c), c);
      setear(H.pedidos, p._fila, {recordatorio: fmtFecha(ahora())});
    } else if ((p.estado === 'pendiente_mp' || (p.estado === 'vencido' && p.pago === 'tarjeta')) && edad >= H1) {
      var url = (c.url_web || '').replace(/\/$/, '') + '/?pedido=' + encodeURIComponent(p.id) + '&e=' + encodeURIComponent(p.email);
      enviar(p.email, '¿Tuviste algún problema con el pago?', plantilla('¿Pudiste terminar tu compra, ' + esc(p.nombre) + '?',
        '<p>Vimos que el pago de tu pedido <b>' + p.id + '</b> no se completó. Si tuviste algún problema, podés intentarlo de nuevo:</p>' + boton(url, 'Reintentar el pago') +
        pieBaja(p.email), c), c);
      setear(H.pedidos, p._fila, {recordatorio: fmtFecha(ahora())});
    }
  });
  // 3: datos cargados sin confirmar
  filas(H.carritos).forEach(function (x) {
    if (x.estado !== 'abierto' || x.recordatorio || dadoDeBaja(x.email)) return;
    if (t - new Date(x.actualizado).getTime() < 3 * H1) return;
    enviar(x.email, 'Te quedó una funda en el carrito 🐾', plantilla(x.nombre ? '¿Seguimos, ' + esc(x.nombre) + '?' : '¿Seguimos?',
      '<p>Empezaste tu compra en Los Perrines y no llegaste a terminarla. Tu carrito te está esperando:</p>' + boton(linkCarrito(x.items), 'Volver a mi carrito') +
      textoPrecioCarrito(x.items, c) + pieBaja(x.email), c), c);
    setear(H.carritos, x._fila, {recordatorio: fmtFecha(ahora())});
  });
}
// Un cliente se muestra SOLO despues de un primer correo enviado y registrado.
// Los pedidos pendientes se incluyen, aunque el carrito asociado este en estado 'pedido'.
function datosRecuperacion() {
  var c = cfg(); hojaOk(H.carritos); hojaOk(H.pedidos); hojaOk(H.bajas);
  var cs = filas(H.carritos), ps = filas(H.pedidos), bajas = {}, compraron = {}, porEmail = {};
  filas(H.bajas).forEach(function (x) { bajas[String(x.email || '').toLowerCase()] = true; });
  ps.forEach(function (p) { if (VENDIDO.indexOf(p.estado) >= 0) compraron[String(p.email || '').toLowerCase()] = true; });
  function incluir(em, dato) {
    if (!emailOk(em) || bajas[em] || compraron[em] || !dato.recordatorio) return;
    if (!porEmail[em] || dato._ts > porEmail[em]._ts) porEmail[em] = dato;
  }
  cs.forEach(function (x) {
    var em = String(x.email || '').trim().toLowerCase();
    if (!x.recordatorio || x.estado !== 'abierto') return;
    var fecha = x.actualizado || x.fecha, ts = new Date(fecha).getTime() || 0;
    incluir(em, {email:em, nombre:String(x.nombre||''), apellido:String(x.apellido||''), cel:String(x.cel||''),
      origen:'Carrito sin confirmar', items:textoItems({items:x.items,cantidad:1},c), fecha:fmtFecha(fecha),
      _ts:ts, recordatorio:fechaTxt(x.recordatorio), segundo:fechaTxt(x.segundo), pedido:''});
  });
  ps.forEach(function (p) {
    if (!p.recordatorio || ['reserva','pendiente_mp','vencido'].indexOf(p.estado) < 0) return;
    var em = String(p.email || '').trim().toLowerCase(), fecha = p.fecha, ts = new Date(fecha).getTime() || 0;
    var carrito = cs.filter(function (x) { return String(x.pedido||'') === String(p.id); })[0];
    incluir(em, {email:em, nombre:String(p.nombre||''), apellido:String(p.apellido||''),
      cel:String((p.cel_cod||'')+' '+(p.cel_num||'')).trim(),
      origen:p.pago === 'tarjeta' ? 'Tarjeta sin pagar' : 'Transferencia sin pagar',
      items:textoItems(p,c), fecha:fmtFecha(fecha), _ts:ts,
      recordatorio:fechaTxt(p.recordatorio), segundo:fechaTxt(carrito && carrito.segundo), pedido:String(p.id)});
  });
  return {porEmail:porEmail, carritos:cs, pedidos:ps, compraron:compraron};
}
function listaRecuperar() {
  var d = datosRecuperacion(), lista = Object.keys(d.porEmail).map(function (em) { return d.porEmail[em]; });
  var st = {recordatorios:0, segundos:0, recuperadas:0};
  d.carritos.forEach(function (x) {
    if (x.recordatorio && x.estado === 'abierto') st.recordatorios++;
    if (x.segundo) st.segundos++;
    if ((x.recordatorio || x.segundo) && (x.estado === 'compro' || d.compraron[String(x.email||'').toLowerCase()])) st.recuperadas++;
  });
  d.pedidos.forEach(function (p) {
    if (p.recordatorio) { st.recordatorios++; if (VENDIDO.indexOf(p.estado) >= 0) st.recuperadas++; }
  });
  lista.sort(function (a,b) { return b._ts - a._ts; });
  return {lista:lista, stats:st, cupones:listaCupones(), difusion:difusionDatos()};
}
function enviarSegundo(r) {
  var c = cfg(), d = datosRecuperacion(), emails = (r.emails || []).map(function (e) { return String(e).trim().toLowerCase(); });
  var asunto = limpiar(r.asunto,120), msg = String(r.mensaje || '').slice(0,3000);
  if (!emails.length) throw new Error('Elegí al menos un destinatario.');
  if (!asunto || !msg.trim()) throw new Error('Completá el asunto y el mensaje.');
  var cup = r.cupon ? listaCupones().filter(function (x) { return x.codigo === String(r.cupon).toUpperCase() && x.activo; })[0] : null;
  if (r.cupon && !cup) throw new Error('El código promocional no está activo.');
  var n=0, vistos={};
  emails.forEach(function (em) {
    if (vistos[em]) return; vistos[em]=true;
    var dato=d.porEmail[em];
    if (!dato || dato.segundo || dadoDeBaja(em)) return;
    var x=carritoDe(em);
    var nombre=dato.nombre || (x && x.nombre) || '';
    var cuerpo=esc(msg.replace(/\{nombre\}/g,nombre)).replace(/\n/g,'<br>');
    var cupHtml=cup ? '<div style="background:#D9E15A;border-radius:12px;padding:14px;margin:16px 0;text-align:center"><div style="font-size:13px">Tu código de descuento</div><div style="font-size:26px;font-weight:bold;letter-spacing:2px">'+esc(cup.codigo)+'</div><div style="font-size:13px">'+textoCupon(cup)+' pagando por transferencia'+(cup.vence?' · válido hasta el '+esc(cup.vence):'')+'</div></div>' : '';
    var items=x && x.items ? x.items : (dato.pedido ? JSON.stringify(itemsDe(d.pedidos.filter(function(p){return String(p.id)===dato.pedido;})[0])) : '[]');
    var url=linkCarrito(items,cup?'&cupon='+encodeURIComponent(cup.codigo):'');
    enviar(em,asunto,plantilla(esc(asunto),'<p>'+cuerpo+'</p>'+cupHtml+boton(url,'Ir a mi carrito')+pieBaja(em),c),c);
    // Solo se marca despues de que MailApp no haya reportado un error.
    var fecha=fmtFecha(ahora());
    if (x) setear(H.carritos,x._fila,{segundo:fecha});
    else if (dato.pedido) {
      // Permite el seguimiento de pedidos antiguos que no tienen fila en Carritos.
      agregar(H.carritos,{email:em,fecha:ahora(),actualizado:ahora(),nombre:dato.nombre,apellido:dato.apellido,
        cel:dato.cel,items:items,estado:'pedido',pedido:dato.pedido,origen:dato.origen,recordatorio:dato.recordatorio,segundo:fecha});
    }
    n++;
  });
  return {enviados:n};
}

/* ================= MAIL A CONTACTOS (24/11/2026) =================
   El dueño pega una lista (un mail por renglón, con el nombre si lo tiene) y manda de a tandas:
   Google deja ~100 mails por día con una cuenta gratis, y se guardan 10 para los mails de las ventas.
   Cada mail lleva el nombre, los precios de la web y el link para darse de baja (hoja Bajas). */
function parseContactos(txt) {
  var out = [];
  String(txt || '').split(/\r?\n/).forEach(function (l) {
    var m = l.match(/[^\s<>,;"']+@[^\s<>,;"']+\.[^\s<>,;"']+/); if (!m) return;
    var email = m[0].toLowerCase(), nombre = l.replace(m[0], '').replace(/[<>,;"'\t]/g, ' ').replace(/\s+/g, ' ').trim();
    out.push({email: email, nombre: limpiar(nombre.split(' ')[0], 40)});
  });
  return out;
}
function difusionDatos() {
  hojaOk(H.difusion); var F = filas(H.difusion), st = {pendiente: 0, enviado: 0, baja: 0, error: 0, total: F.length};
  F.forEach(function (x) { st[x.estado] = (st[x.estado] || 0) + 1; });
  var cuota = 0; try { cuota = MailApp.getRemainingDailyQuota(); } catch (e) {}
  st.cuota = cuota; st.hoy = Math.max(0, cuota - 10);
  return st;
}
function difusionCargar(r) {
  hojaOk(H.difusion); var ya = {}, res = {agregados: 0, repetidos: 0, bajas: 0, invalidos: 0};
  filas(H.difusion).forEach(function (x) { ya[String(x.email).toLowerCase()] = 1; });
  var lineas = String(r.texto || '').split(/\r?\n/).filter(function (l) { return l.trim(); });
  var lista = parseContactos(r.texto); res.invalidos = lineas.length - lista.length;
  lista.forEach(function (x) {
    if (!emailOk(x.email)) { res.invalidos++; return; }
    if (ya[x.email]) { res.repetidos++; return; }
    ya[x.email] = 1;
    if (dadoDeBaja(x.email)) { res.bajas++; agregar(H.difusion, {email: x.email, nombre: x.nombre, estado: 'baja', cargado: ahora()}); return; }
    agregar(H.difusion, {email: x.email, nombre: x.nombre, estado: 'pendiente', cargado: ahora()}); res.agregados++;
  });
  res.estado = difusionDatos();
  return res;
}
function mailDifusion(d, x, c) {
  var nom = x.nombre ? esc(x.nombre) : '';
  var txt = esc(String(d.texto || '').replace(/\{nombre\}/g, x.nombre || '').replace(/ ,/g, ',')).replace(/\n/g, '<br>');
  var url = (c.url_web || '').replace(/\/$/, ''), link = url + '/?utm_source=mail&utm_medium=email&utm_campaign=contactos';
  var prods = productos(c).filter(function (p) { return p.activo; }), n = Math.max(1, num(c.cuotas_max) || 1);
  var celdas = prods.map(function (p, i) {
    return '<td style="padding:14px;vertical-align:top;width:' + Math.floor(100 / prods.length) + '%' + (i < prods.length - 1 ? ';border-right:1px solid #D9DCCF' : '') + '">' +
      '<div style="font-size:12px;letter-spacing:1px;color:#5E6656;font-weight:bold">' + esc(String(p.nombre).toUpperCase()) + '</div>' +
      (n > 1 ? '<div style="font-size:14px;color:#5E6656;margin-top:4px">' + n + ' cuotas sin interés de</div><div style="font-size:24px;font-weight:bold">' + plata(Math.round(p.tarjeta / n)) + '</div>' : '<div style="font-size:24px;font-weight:bold">' + plata(p.tarjeta) + '</div>') +
      (p.transferencia < p.tarjeta ? '<div style="font-size:14px;margin-top:2px">o <b style="color:#2F7A3E;font-size:18px">' + plata(p.transferencia) + '</b> por transferencia</div>' : '') + '</td>';
  }).join('');
  return '<div style="background:#F2F3EC;padding:16px 8px;font-family:Arial,Helvetica,sans-serif;color:#1E2418">' +
    '<div style="max-width:560px;margin:0 auto;background:#fff">' +
    '<div style="padding:14px 20px;border-bottom:1px solid #D9DCCF;font-weight:bold;font-size:18px"><img src="' + url + '/logo.png" width="36" height="36" alt="" style="vertical-align:middle;border-radius:50%;margin-right:8px">Los Perrines</div>' +
    '<a href="' + link + '"><img src="' + url + '/img/mail-perro.jpg" width="560" alt="Funda canasto Los Perrines" style="display:block;width:100%;height:auto;border:0"></a>' +
    '<div style="padding:22px 22px 8px;font-size:16px;line-height:1.5">' +
    '<p style="margin:0 0 12px">Hola' + (nom ? ' <b>' + nom + '</b>' : '') + ',</p><p style="margin:0 0 16px">' + txt + '</p>' +
    (celdas ? '<table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #D9DCCF;border-radius:8px;margin:0 0 14px"><tr>' + celdas + '</tr></table>' : '') +
    '<p style="margin:0 0 16px;font-size:17px;text-align:center">🚚 <b>Envío gratis a todo el país</b>' + (d.extraEnvio ? '<br><span style="font-size:14px;color:#5E6656">' + esc(d.extraEnvio) + '</span>' : '') + '</p>' +
    (d.regalo ? '<div style="background:#D9E15A;border-radius:8px;padding:16px;text-align:center;margin:0 0 18px;font-size:15px;line-height:1.4">' + (function (l) { return '<div style="font-size:20px;font-weight:bold' + (l.length > 1 ? ';margin-bottom:6px' : '') + '">' + esc(l[0]) + '</div>' + esc(l.slice(1).join('\n')).replace(/\n/g, '<br>'); })(String(d.regalo).split(/\r?\n/)) + '</div>' : '') +
    '<a href="' + link + '" style="display:block;background:#4E5B3A;color:#fff;text-align:center;text-decoration:none;font-weight:bold;font-size:16px;letter-spacing:1px;border-radius:6px;padding:15px">VER LA FUNDA</a>' +
    (d.firma ? '<p style="margin:18px 0 4px;font-size:15px">' + esc(d.firma).replace(/\n/g, '<br>') + '</p>' : '') + '</div>' +
    '<div style="padding:14px 22px 20px;font-size:12px;color:#5E6656;border-top:1px solid #D9DCCF;line-height:1.5">Si no querés recibir más mails de Los Perrines, <a href="' + linkBaja(x.email) + '" style="color:#5E6656">tocá acá para darte de baja</a>.</div>' +
    '</div></div>';
}
function datosMailDifusion(r) {
  var d = {asunto: limpiar(r.asunto, 120), texto: String(r.texto || '').slice(0, 2000), regalo: String(r.regalo || '').slice(0, 300), firma: String(r.firma || '').slice(0, 200), extraEnvio: limpiar(r.extraEnvio, 80)};
  if (!d.asunto || !d.texto.trim()) throw new Error('Completá el asunto y el texto.');
  return d;
}
function difusionPrueba(r) {
  var c = cfg(), d = datosMailDifusion(r); if (!c.email_aviso) throw new Error('Falta tu email para avisos en Configuración.');
  enviar(c.email_aviso, '[Prueba] ' + d.asunto, mailDifusion(d, {email: c.email_aviso, nombre: limpiar(r.nombrePrueba, 40) || 'Ana'}, c), c);
  return {a: c.email_aviso};
}
function difusionEnviar(r) {
  var c = cfg(), d = datosMailDifusion(r), st = difusionDatos(), max = Math.min(Math.max(0, Math.floor(num(r.cantidad)) || 0), st.hoy);
  if (!st.pendiente) throw new Error('No quedan contactos pendientes. Pegá una lista nueva.');
  if (!max) throw new Error('Hoy ya no quedan mails disponibles (Google deja unos 100 por día y guardamos 10 para las ventas). Probá mañana.');
  var n = 0, bajas = 0, errores = 0;
  filas(H.difusion).some(function (x) {
    if (n >= max) return true;
    if (x.estado !== 'pendiente') return false;
    if (dadoDeBaja(x.email)) { setear(H.difusion, x._fila, {estado: 'baja'}); bajas++; return false; }
    try { enviar(String(x.email), d.asunto.replace(/\{nombre\}/g, x.nombre || '').replace(/^ ,\s*/, '').trim(), mailDifusion(d, x, c), c); setear(H.difusion, x._fila, {estado: 'enviado', enviado: ahora(), error: ''}); n++; }
    catch (e) { errores++; setear(H.difusion, x._fila, {estado: 'error', error: limpiar(e.message, 120)}); if (/límite diario/.test(e.message)) return true; }
    return false;
  });
  return {enviados: n, bajas: bajas, errores: errores, estado: difusionDatos()};
}
function difusionVaciar(r) {   // borra solo los pendientes (los enviados quedan para no repetirles)
  hojaOk(H.difusion); var F = filas(H.difusion).filter(function (x) { return x.estado === 'pendiente'; }).reverse();
  F.forEach(function (x) { hoja(H.difusion).deleteRow(x._fila); });
  return {borrados: F.length, estado: difusionDatos()};
}

/* ================= CÓDIGOS DE DESCUENTO ================= */
function listaCupones() {
  hojaOk(H.cupones);
  return filas(H.cupones).map(function (x) {
    var v = x.vence instanceof Date ? Utilities.formatDate(x.vence, TZ, 'dd/MM/yyyy') : String(x.vence || '');
    var de = x.desde instanceof Date ? Utilities.formatDate(x.desde, TZ, 'dd/MM/yyyy') : String(x.desde || '');
    return {codigo: String(x.codigo).toUpperCase(), porcentaje: num(x.porcentaje), monto: num(x.monto), vence: v, unico: x.unico === 'SI', activo: x.activo !== 'NO', email: String(x.email || ''), comision: num(x.comision),
      tarjeta: x.tarjeta === 'SI', desde: de};
  });
}
function venceDate(v) { var m = String(v || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/); return m ? new Date(+m[3], +m[2] - 1, +m[1], 23, 59, 59) : null; }
function validarCupon(codigo, email) {
  codigo = limpiar(codigo, 30).toUpperCase(); email = limpiar(email, 100).toLowerCase();
  if (!codigo) throw new Error('Escribí el código.');
  var x = listaCupones().filter(function (k) { return k.codigo === codigo; })[0];
  if (!x || !x.activo) throw new Error('El código no es válido.');
  var v = venceDate(x.vence); if (v && v < ahora()) throw new Error('El código está vencido.');
  var de = venceDate(x.desde); if (de && new Date(de.getFullYear(), de.getMonth(), de.getDate()) > ahora()) throw new Error('El código empieza a valer el ' + x.desde.slice(0, 5) + '.');
  if (x.unico && email) {
    var usado = filas(H.pedidos).some(function (p) { return String(p.cupon).toUpperCase() === codigo && String(p.email).toLowerCase() === email && ['cancelado','vencido'].indexOf(p.estado) < 0; });
    if (usado) throw new Error('Ya usaste este código.');
  }
  return {codigo: codigo, porcentaje: x.porcentaje, monto: x.monto, tarjeta: x.tarjeta};
}
/* Descuento de un código: monto fijo por funda (ej. $2.000 × cada funda, sin pasarse del total) o porcentaje. */
function descuentoCupon(cup, total, unidades) {
  if (num(cup.monto) > 0) return Math.min(total, Math.round(num(cup.monto) * Math.max(1, unidades || 1)));
  return Math.round(total * num(cup.porcentaje) / 100);
}
function textoCupon(cup) { return num(cup.monto) > 0 ? plata(cup.monto) + ' de descuento por funda' : cup.porcentaje + '% off extra'; }
function guardarCupon(r) {
  var cod = limpiar(r.codigo, 30).toUpperCase().replace(/[^A-Z0-9]/g, ''), pct = num(r.porcentaje), monto = Math.round(num(r.monto));
  if (!cod) throw new Error('Poné un código (solo letras y números).');
  if (monto > 0) pct = '';
  else if (!(pct > 0 && pct < 100)) throw new Error('Poné un porcentaje entre 1 y 99, o un monto en pesos por funda.');
  var mail = limpiar(r.email, 100).toLowerCase(), com = Math.round(num(r.comision));
  if (mail && !emailOk(mail)) throw new Error('El mail del vendedor no es válido.');
  var fechaTxt = function (f) { if (!f) return ''; var m = String(f).match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(f); };
  var vence = fechaTxt(r.vence), desde = fechaTxt(r.desde);
  hojaOk(H.cupones); var sh = hoja(H.cupones); sh.getRange('C:C').setNumberFormat('@'); sh.getRange('K:K').setNumberFormat('@');
  var x = filas(H.cupones).filter(function (k) { return String(k.codigo).toUpperCase() === cod; })[0];
  var datos = {codigo: cod, porcentaje: pct, monto: monto > 0 ? monto : '', email: mail, comision: com > 0 ? com : '', vence: vence, unico: r.unico ? 'SI' : 'NO', activo: r.activo === false ? 'NO' : 'SI',
    tarjeta: r.tarjeta ? 'SI' : 'NO', desde: desde};
  if (x) setear(H.cupones, x._fila, datos); else agregar(H.cupones, Object.assign({creado: ahora()}, datos));
  return {};
}
function borrarCupon(codigo) {
  var x = filas(H.cupones).filter(function (k) { return String(k.codigo).toUpperCase() === String(codigo).toUpperCase(); })[0];
  if (x) hoja(H.cupones).deleteRow(x._fila);
  return {};
}

/* =====================================================================
 * TALLER: insumos, proveedores, fichas de producto, tandas, compras y pagos.
 * Cada operación escribe todo lo que corresponde en un solo paso (con lock),
 * así el stock de insumos, el de la tienda y lo que se debe a cada proveedor
 * no pueden quedar desparejos.
 * ===================================================================== */
var T = {prov: 'TallerProveedores', ins: 'TallerInsumos', fichas: 'TallerFichas', gastos: 'TallerGastos',
         tandas: 'TallerTandas', stock: 'TallerStock', compras: 'TallerCompras', pagos: 'TallerPagos'};
var PRODUCTOS_ID = ['doble', 'individual'];
var MEDIDAS_KEYS = ['an','t1','t2','t3','la','lb','nl','nc','tf','tr','sr','sl','re','bt','ab','ad'];   // bt: cintas desde el borde · ab/ad: abertura del cinturón (largo y desde el borde), 15/11/2026
var AUTOS = ['tela', 'correas', 'cinta'];

function asegurarHoja(n) {
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(n);
  if (!sh) {
    sh = ss.insertSheet(n);
    sh.getRange(1, 1, 1, COLS[n].length).setValues([COLS[n]]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function tFilas(n) { asegurarHoja(n); return filas(n); }
function agregarVarios(n, objs) {
  if (!objs.length) return;
  var sh = asegurarHoja(n), cols = COLS[n], start = sh.getLastRow() + 1;
  sh.getRange(start, 1, objs.length, cols.length).setValues(objs.map(function (o) {
    return cols.map(function (c) { return o[c] === undefined || o[c] === null ? '' : o[c]; });
  }));
}
function upsert(n, key, obj) {
  var x = tFilas(n).filter(function (r) { return String(r[key]) === String(obj[key]); })[0];
  if (x) setear(n, x._fila, obj); else agregar(n, obj);
}
function r3(x) { return Math.round(num(x) * 1000) / 1000; }
function nuevoId(pref) { return pref + '-' + Utilities.getUuid().slice(0, 8).toUpperCase(); }
function idOk(v, pref) { v = String(v || ''); return /^[A-Za-z0-9_-]{1,40}$/.test(v) ? v : nuevoId(pref); }
function jsonDe(v, def) { if (v === '' || v == null) return def; try { return JSON.parse(v); } catch (e) { return def; } }
function fechaDe(v) { var m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : ahora(); }
function iso(d) { return d ? Utilities.formatDate(new Date(d), TZ, 'yyyy-MM-dd') : ''; }
function existe(n, id) { return tFilas(n).some(function (r) { return String(r.id) === String(id); }); }
function prodOk(p) { if (PRODUCTOS_ID.indexOf(p) < 0) throw new Error('Producto desconocido: ' + p); return p; }

/* ---------- lectura ---------- */
function tallerDatos() {
  var c = cfg(), stockIns = {};
  var movs = tFilas(T.stock).map(function (m) {
    var k = String(m.insumo), q = r3(m.cantidad);
    stockIns[k] = r3((stockIns[k] || 0) + q);
    return {fecha: fmtFecha(m.fecha), _ts: new Date(m.fecha).getTime() || 0, insumo: k, cantidad: q, tipo: String(m.tipo), ref: String(m.ref), detalle: String(m.detalle)};
  });
  movs.sort(function (a, b) { return b._ts - a._ts; });
  var mix = {tarjeta: 0, transferencia: 0};
  filas(H.pedidos).forEach(function (p) { if (VENDIDO.indexOf(p.estado) >= 0) mix[p.pago === 'tarjeta' ? 'tarjeta' : 'transferencia'] += num(p.cantidad) || 1; });
  var claves = ['rollo_ancho','rollo_largo','margen_costura','comision_mp','rentabilidad_objetivo','mix_tarjeta','producto','producto2',
                'precio_tarjeta','precio_transferencia','precio2_tarjeta','precio2_transferencia','activo2','taller_migrado'], conf = {};
  claves.forEach(function (k) { var d = CONFIG_DEF.filter(function (x) { return x[0] === k; })[0]; conf[k] = c[k] != null && c[k] !== '' ? c[k] : (d ? d[1] : ''); });
  return {
    proveedores: tFilas(T.prov).map(function (p) { return {id: String(p.id), nombre: String(p.nombre), telefono: String(p.telefono), lugar: String(p.lugar), web: String(p.web), notas: String(p.notas), activo: p.activo !== 'NO'}; }),
    insumos: tFilas(T.ins).map(function (i) { return {id: String(i.id), nombre: String(i.nombre), descripcion: String(i.descripcion), proveedor: String(i.proveedor), envase: String(i.envase), contenido: num(i.contenido), unidad: String(i.unidad), precio: num(i.precio), minimo: num(i.minimo), activo: i.activo !== 'NO', actualizado: fmtFecha(i.actualizado), stock: stockIns[String(i.id)] || 0}; }),
    fichas: tFilas(T.fichas).map(function (f) { return {producto: String(f.producto), medidas: jsonDe(f.medidas, {}), receta: jsonDe(f.receta, []), confeccion: num(f.confeccion), envio: num(f.envio), otros: jsonDe(f.otros, []), notas: String(f.notas), actualizado: fmtFecha(f.actualizado), bolsa: jsonDe(f.bolsa, null)}; }),
    gastos: tFilas(T.gastos).map(function (g) { return {id: String(g.id), concepto: String(g.concepto), total: num(g.total), activo: g.activo !== 'NO'}; }),
    tandas: tFilas(T.tandas).map(function (t) { return {id: String(t.id), fecha: iso(t.fecha), estado: String(t.estado), items: jsonDe(t.items, []), recibido: jsonDe(t.recibido, {}), proveedor: String(t.proveedor), notas: String(t.notas)}; }).reverse(),
    compras: tFilas(T.compras).map(function (x) { return {id: String(x.id), fecha: iso(x.fecha), tipo: String(x.tipo), proveedor: String(x.proveedor), detalle: String(x.detalle), items: jsonDe(x.items, []), total: num(x.total), ref: String(x.ref), notas: String(x.notas)}; }).reverse(),
    pagos: tFilas(T.pagos).map(function (x) { return {id: String(x.id), fecha: iso(x.fecha), proveedor: String(x.proveedor), monto: num(x.monto), medio: String(x.medio), nota: String(x.nota), compra: String(x.compra)}; }).reverse(),
    movimientos: movs.slice(0, 500),
    config: conf, productos: productos(c), stockTienda: stock(), ventas: mix,
    version: 5,
    medidasKeys: MEDIDAS_KEYS,   // el panel avisa si faltan medidas nuevas (hay que volver a pegar el Codigo.gs)
    viejos: {costos: !!leerDoc('Costos'), insumos: !!leerDoc('Insumos'), pagos: !!leerDoc('Pagos'), corte: !!leerDoc('Corte')}
  };
}

/* ---------- validación ---------- */
function sanProv(d, todos) {
  var o = {id: idOk(d.id, 'PV'), nombre: limpiar(d.nombre, 60), telefono: limpiar(d.telefono, 30), lugar: limpiar(d.lugar, 60),
           web: limpiar(d.web, 120), notas: limpiar(d.notas, 300), activo: d.activo === false ? 'NO' : 'SI'};
  if (!o.nombre) throw new Error('Poné el nombre del proveedor.');
  if ((todos || []).some(function (p) { return String(p.id) !== o.id && String(p.nombre).toLowerCase() === o.nombre.toLowerCase(); })) throw new Error('Ya hay un proveedor que se llama ' + o.nombre + '.');
  return o;
}
function sanIns(d) {
  var o = {id: idOk(d.id, 'IN'), nombre: limpiar(d.nombre, 80), descripcion: limpiar(d.descripcion, 200), proveedor: limpiar(d.proveedor, 40),
           envase: limpiar(d.envase, 30) || 'unidad', contenido: r3(d.contenido), unidad: limpiar(d.unidad, 10) || 'u',
           precio: Math.max(0, num(d.precio)), minimo: Math.max(0, r3(d.minimo)), activo: d.activo === false ? 'NO' : 'SI', actualizado: ahora()};
  if (!o.nombre) throw new Error('Poné el nombre del insumo.');
  if (!(o.contenido > 0)) throw new Error('Cargá cuánto trae cada ' + o.envase + ' (mayor a cero).');
  return o;
}
function sanFicha(d) {
  var med = {}, src = d.medidas || {};
  MEDIDAS_KEYS.forEach(function (k) { if (src[k] !== undefined && src[k] !== '') med[k] = r3(src[k]); });
  var receta = (Array.isArray(d.receta) ? d.receta : []).slice(0, 40).map(function (x) {
    var auto = AUTOS.indexOf(x.auto) >= 0 ? x.auto : '';
    var manual = x.uso === '' || x.uso == null ? null : r3(x.uso);
    if (!auto && manual == null) manual = 0;
    return {insumo: limpiar(x.insumo, 40), auto: auto, uso: manual};
  }).filter(function (x) { return x.insumo; });
  var otros = (Array.isArray(d.otros) ? d.otros : []).slice(0, 20).map(function (x) { return {concepto: limpiar(x.concepto, 80), monto: num(x.monto)}; }).filter(function (x) { return x.concepto; });
  return {producto: prodOk(d.producto), medidas: JSON.stringify(med), receta: JSON.stringify(receta), confeccion: Math.max(0, num(d.confeccion)),
          envio: Math.max(0, num(d.envio)), otros: JSON.stringify(otros), notas: limpiar(d.notas, 300), actualizado: ahora(),
          bolsa: d.bolsa ? JSON.stringify(sanBolsa(d.bolsa)) : ''};
}
/* Bolsa de guardado: una pieza de tela doblada, con sus insumos (tela, hilo, cierre…) y agregados (sublimación, etc.). */
function sanBolsa(b) {
  var calcs = ['tela', 'abertura', 'fija'];
  return {
    activa: b.activa !== false, ancho: Math.max(0, r3(b.ancho)), alto: Math.max(0, r3(b.alto)), costura: Math.max(0, r3(b.costura)), rollo: Math.max(0, r3(b.rollo)),
    items: (Array.isArray(b.items) ? b.items : []).slice(0, 20).map(function (x) {
      return {insumo: limpiar(x.insumo, 40), calc: calcs.indexOf(x.calc) >= 0 ? x.calc : 'fija', uso: x.uso === '' || x.uso == null ? null : r3(x.uso)};
    }).filter(function (x) { return x.insumo; }),
    confeccion: Math.max(0, num(b.confeccion)),
    proveedor: limpiar(b.proveedor, 40),   // 01/12/2026: el proveedor que cose la bolsa (vacío = la cose el dueño, sin costo)
    servicios: (Array.isArray(b.servicios) ? b.servicios : []).slice(0, 10).map(function (x) { return {concepto: limpiar(x.concepto, 60), monto: Math.max(0, num(x.monto))}; }).filter(function (x) { return x.concepto; })
  };
}
function sanGasto(d) {
  var o = {id: idOk(d.id, 'GA'), concepto: limpiar(d.concepto, 80), total: Math.max(0, num(d.total)), activo: d.activo === false ? 'NO' : 'SI'};
  if (!o.concepto) throw new Error('Poné el concepto del gasto.');
  return o;
}

/* ---------- catálogo ---------- */
function tallerGuardar(r) {
  var d = r.data || {}, o;
  if (r.tipo === 'proveedor') { o = sanProv(d, tFilas(T.prov)); upsert(T.prov, 'id', o); }
  else if (r.tipo === 'insumo') { o = sanIns(d); upsert(T.ins, 'id', o); }
  else if (r.tipo === 'ficha') { o = sanFicha(d); upsert(T.fichas, 'producto', o); }
  else if (r.tipo === 'gasto') { o = sanGasto(d); upsert(T.gastos, 'id', o); }
  else throw new Error('Tipo desconocido.');
  return {id: o.id || o.producto};
}
function tallerBorrar(r) {
  var id = String(r.id || ''), n = r.tipo === 'proveedor' ? T.prov : r.tipo === 'insumo' ? T.ins : r.tipo === 'gasto' ? T.gastos : null;
  if (!n) throw new Error('Tipo desconocido.');
  var x = tFilas(n).filter(function (f) { return String(f.id) === id; })[0];
  if (!x) throw new Error('No lo encontré.');
  var usado = false;
  if (r.tipo === 'insumo') usado = tFilas(T.stock).some(function (m) { return String(m.insumo) === id; }) ||
    tFilas(T.fichas).some(function (f) { return jsonDe(f.receta, []).some(function (e) { return e.insumo === id; }); });
  if (r.tipo === 'proveedor') usado = tFilas(T.ins).some(function (i) { return String(i.proveedor) === id; }) ||
    tFilas(T.compras).some(function (c) { return String(c.proveedor) === id; }) || tFilas(T.pagos).some(function (p) { return String(p.proveedor) === id; });
  if (usado) { setear(n, x._fila, {activo: 'NO'}); return {archivado: true}; }
  hoja(n).deleteRow(x._fila);
  return {borrado: true};
}

/* ---------- stock de insumos ---------- */
function stockAjuste(r) {
  var id = String(r.insumo || ''), q = r3(r.cantidad), det = limpiar(r.detalle, 150);
  if (!existe(T.ins, id)) throw new Error('No existe ese insumo.');
  if (!q) throw new Error('La cantidad no puede ser cero.');
  if (!det) throw new Error('Escribí el motivo del ajuste.');
  agregar(T.stock, {fecha: ahora(), insumo: id, cantidad: q, tipo: r.tipo === 'inicial' ? 'inicial' : 'ajuste', ref: '', detalle: det});
  return {};
}

/* ---------- compras y pagos ---------- */
function idCompra() { return 'C-' + Utilities.formatDate(ahora(), TZ, 'yyMMdd') + '-' + Utilities.getUuid().slice(0, 4).toUpperCase(); }
function compraRegistrar(r) {
  var prov = String(r.proveedor || '');
  if (!existe(T.prov, prov)) throw new Error('Elegí el proveedor.');
  var ins = {}; tFilas(T.ins).forEach(function (i) { ins[String(i.id)] = i; });
  var items = (Array.isArray(r.items) ? r.items : []).map(function (x) {
    var i = ins[String(x.insumo)]; if (!i) throw new Error('Hay un insumo que no existe en el catálogo.');
    var env = r3(x.envases), pr = Math.max(0, num(x.precio));
    if (!(env > 0)) return null;
    return {insumo: String(i.id), nombre: String(i.nombre), envases: env, precio: pr, cantidad: r3(env * num(i.contenido)), unidad: String(i.unidad), envase: String(i.envase), _fila: i._fila, _precioAnt: num(i.precio)};
  }).filter(Boolean);
  var extra = Math.max(0, num(r.extra)), total = items.reduce(function (a, x) { return a + x.envases * x.precio; }, 0) + extra;
  if (!items.length && !(num(r.total) > 0)) throw new Error('Cargá al menos un insumo o un monto.');
  if (!items.length) total = num(r.total);
  var tipo = items.length ? 'insumos' : (r.tipo === 'confeccion' ? 'confeccion' : 'otro');
  var id = idCompra(), fecha = fechaDe(r.fecha);
  var detalle = limpiar(r.detalle, 200) || items.map(function (x) { return x.nombre + ' ' + x.envases + ' ' + x.envase; }).join(', ');
  agregar(T.compras, {id: id, fecha: fecha, tipo: tipo, proveedor: prov, detalle: detalle,
    items: JSON.stringify(items.map(function (x) { return {insumo: x.insumo, envases: x.envases, precio: x.precio, cantidad: x.cantidad}; }).concat(extra ? [{extra: extra}] : [])),
    total: Math.round(total), ref: limpiar(r.ref, 40), notas: limpiar(r.notas, 300)});
  agregarVarios(T.stock, items.map(function (x) { return {fecha: fecha, insumo: x.insumo, cantidad: x.cantidad, tipo: 'compra', ref: id, detalle: x.envases + ' × ' + x.envase + ' a ' + plata(x.precio)}; }));
  if (r.actualizarPrecios !== false) items.forEach(function (x) { if (x.precio > 0 && x.precio !== x._precioAnt) setear(T.ins, x._fila, {precio: x.precio, actualizado: ahora()}); });
  var pagado = Math.max(0, num(r.pagado));
  if (pagado > 0) agregar(T.pagos, {id: nuevoId('PG'), fecha: fecha, proveedor: prov, monto: Math.min(pagado, Math.round(total)) || pagado, medio: limpiar(r.medio, 30) || 'Transferencia', nota: 'Pago de la compra ' + id, compra: id});
  return {id: id, total: Math.round(total)};
}
function compraAnular(r) {
  var x = tFilas(T.compras).filter(function (c) { return String(c.id) === String(r.id); })[0];
  if (!x) throw new Error('No encontré esa compra.');
  if (tFilas(T.pagos).some(function (p) { return String(p.compra) === String(x.id); })) throw new Error('Esta compra tiene pagos asociados. Borrá primero los pagos.');
  var movs = tFilas(T.stock).filter(function (m) { return String(m.ref) === String(x.id) && m.tipo === 'compra'; });
  agregarVarios(T.stock, movs.map(function (m) { return {fecha: ahora(), insumo: String(m.insumo), cantidad: -r3(m.cantidad), tipo: 'anulación', ref: String(x.id), detalle: 'Compra anulada'}; }));
  hoja(T.compras).deleteRow(x._fila);
  return {};
}
function pagoRegistrar(r) {
  var prov = String(r.proveedor || ''), m = Math.round(num(r.monto));
  if (!existe(T.prov, prov)) throw new Error('Elegí el proveedor.');
  if (!(m > 0)) throw new Error('Poné un monto mayor a cero.');
  agregar(T.pagos, {id: nuevoId('PG'), fecha: fechaDe(r.fecha), proveedor: prov, monto: m, medio: limpiar(r.medio, 30) || 'Transferencia', nota: limpiar(r.nota, 150), compra: limpiar(r.compra, 40)});
  return {};
}
function pagoBorrar(r) {
  var x = tFilas(T.pagos).filter(function (p) { return String(p.id) === String(r.id); })[0];
  if (!x) throw new Error('No encontré ese pago.');
  hoja(T.pagos).deleteRow(x._fila);
  return {};
}

/* ---------- tandas de producción ---------- */
function sanItems(lista) {
  var out = {};
  (Array.isArray(lista) ? lista : []).forEach(function (x) { var p = prodOk(x.producto), q = Math.max(0, Math.min(1000, Math.floor(num(x.cantidad)))); if (q) out[p] = (out[p] || 0) + q; });
  var items = Object.keys(out).map(function (p) { return {producto: p, cantidad: out[p]}; });
  if (!items.length) throw new Error('Poné cuántas fundas tiene la tanda.');
  return items;
}
function tandaCrear(r) {
  var items = sanItems(r.items), estado = r.estado === 'planificada' ? 'planificada' : 'en_confeccion';
  var pref = 'T-' + Utilities.formatDate(ahora(), TZ, 'yyMMdd') + '-', n = 0;
  tFilas(T.tandas).forEach(function (t) { var s = String(t.id); if (s.indexOf(pref) === 0) n = Math.max(n, num(s.slice(pref.length))); });
  var id = pref + (n + 1);
  agregar(T.tandas, {id: id, fecha: fechaDe(r.fecha), estado: estado, items: JSON.stringify(items), recibido: '{}', proveedor: limpiar(r.proveedor, 40), notas: limpiar(r.notas, 300), actualizado: ahora()});
  return {id: id};
}
function tanda(id) { var t = tFilas(T.tandas).filter(function (x) { return String(x.id) === String(id); })[0]; if (!t) throw new Error('No encontré la tanda ' + id); return t; }
function tandaEstado(r) {
  var t = tanda(r.id), de = String(t.estado), a = String(r.estado);
  var ok = {planificada: ['en_confeccion', 'cancelada'], en_confeccion: ['planificada', 'cancelada', 'recibida']}[de] || [];
  if (ok.indexOf(a) < 0) throw new Error('No se puede pasar de ' + de + ' a ' + a + '.');
  if (a === 'planificada' && Object.keys(jsonDe(t.recibido, {})).length) throw new Error('Ya recibiste fundas de esta tanda.');
  var cambios = {estado: a, actualizado: ahora()};
  if (r.items) cambios.items = JSON.stringify(sanItems(r.items));
  if (r.proveedor != null) cambios.proveedor = limpiar(r.proveedor, 40);
  if (r.notas != null) cambios.notas = limpiar(r.notas, 300);
  setear(T.tandas, t._fila, cambios);
  return {};
}
/* Editar una tanda planificada o en confección: cantidades, quién la cose y notas.
   No deja bajar una cantidad por debajo de lo que ya recibiste. Las reservas de insumos se recalculan solas. */
function tandaEditar(r) {
  var t = tanda(r.id);
  if (['planificada', 'en_confeccion'].indexOf(String(t.estado)) < 0) throw new Error('Solo se editan tandas planificadas o en confección.');
  var items = sanItems(r.items), rec = jsonDe(t.recibido, {});
  Object.keys(rec).forEach(function (p) {
    var it = items.filter(function (x) { return x.producto === p; })[0], q = it ? it.cantidad : 0;
    if (q < num(rec[p])) throw new Error('Ya recibiste ' + rec[p] + ' ' + (p === 'individual' ? 'individual' : 'doble') + (num(rec[p]) > 1 ? 's' : '') + ': no podés poner menos que eso.');
  });
  var cambios = {items: JSON.stringify(items), actualizado: ahora()};
  if (r.proveedor != null) cambios.proveedor = limpiar(r.proveedor, 40);
  if (r.notas != null) cambios.notas = limpiar(r.notas, 300);
  var completa = Object.keys(rec).length && items.every(function (it) { return num(rec[it.producto]) >= it.cantidad; });
  if (completa && t.estado === 'en_confeccion') cambios.estado = 'recibida';   // bajaste justo a lo que ya te entregó: queda cerrada
  setear(T.tandas, t._fila, cambios);
  return {cerrada: !!cambios.estado};
}
function tandaRecibir(r) {
  var t = tanda(r.id);
  if (t.estado !== 'en_confeccion') throw new Error('Solo se reciben fundas de una tanda en confección.');
  var rec = {}, total = 0;
  PRODUCTOS_ID.forEach(function (p) { var q = Math.max(0, Math.floor(num((r.recibido || {})[p]))); if (q) { rec[p] = q; total += q; } });
  if (!total && !r.cerrar) throw new Error('Poné cuántas fundas recibiste.');
  var ins = {}; tFilas(T.ins).forEach(function (i) { ins[String(i.id)] = 1; });
  var cons = (Array.isArray(r.consumos) ? r.consumos : []).map(function (x) { return {insumo: String(x.insumo), cantidad: r3(x.cantidad)}; })
    .filter(function (x) { if (!ins[x.insumo]) throw new Error('Hay un insumo de la receta que no existe.'); return x.cantidad > 0; });
  var fecha = ahora(), desc = PRODUCTOS_ID.filter(function (p) { return rec[p]; }).map(function (p) { return rec[p] + ' ' + (p === 'doble' ? 'doble' : 'individual') + (rec[p] > 1 ? 's' : ''); }).join(' + ');
  agregarVarios(T.stock, cons.map(function (x) { return {fecha: fecha, insumo: x.insumo, cantidad: -x.cantidad, tipo: 'consumo', ref: String(t.id), detalle: 'Tanda ' + t.id + ': ' + desc}; }));
  agregarVarios(H.mov, PRODUCTOS_ID.filter(function (p) { return rec[p]; }).map(function (p) { return {fecha: fecha, tipo: 'ingreso', cantidad: rec[p], motivo: 'Tanda ' + t.id + ' recibida', producto: p}; }));
  var conf = r.confeccion || {}, monto = Math.round(num(conf.total));
  if (monto > 0) {
    if (!existe(T.prov, conf.proveedor)) throw new Error('Elegí quién confeccionó.');
    agregar(T.compras, {id: idCompra(), fecha: fecha, tipo: 'confeccion', proveedor: String(conf.proveedor), detalle: 'Confección ' + desc + ' (tanda ' + t.id + ')', items: '[]', total: monto, ref: String(t.id), notas: ''});
  }
  var acum = jsonDe(t.recibido, {});
  Object.keys(rec).forEach(function (p) { acum[p] = (acum[p] || 0) + rec[p]; });
  var completa = sanItems(jsonDe(t.items, [])).every(function (it) { return (acum[it.producto] || 0) >= it.cantidad; });
  setear(T.tandas, t._fila, {recibido: JSON.stringify(acum), estado: (r.cerrar || completa) ? 'recibida' : 'en_confeccion', actualizado: ahora()});
  return {recibidas: total, cerrada: !!(r.cerrar || completa)};
}

/* ---------- migración desde las herramientas viejas ---------- */
function tallerMigrar(r) {
  var d = r.data || {};
  if (!r.forzar && (tFilas(T.ins).length || tFilas(T.fichas).length)) throw new Error('El taller ya tiene datos. No importé nada para no duplicar.');
  var provs = [], vistos = [];
  (d.proveedores || []).forEach(function (p) { var o = sanProv(p, vistos); vistos.push(o); provs.push(o); });
  agregarVarios(T.prov, provs);
  agregarVarios(T.ins, (d.insumos || []).map(sanIns));
  agregarVarios(T.fichas, (d.fichas || []).map(sanFicha));
  agregarVarios(T.gastos, (d.gastos || []).map(sanGasto));
  agregarVarios(T.stock, (d.stock || []).filter(function (x) { return r3(x.cantidad); }).map(function (x) { return {fecha: ahora(), insumo: String(x.insumo), cantidad: r3(x.cantidad), tipo: 'inicial', ref: '', detalle: limpiar(x.detalle, 150) || 'Stock inicial (importado)'}; }));
  agregarVarios(T.compras, (d.compras || []).map(function (x) { return {id: idOk(x.id, 'C'), fecha: fechaDe(x.fecha), tipo: 'otro', proveedor: String(x.proveedor), detalle: limpiar(x.detalle, 200), items: '[]', total: Math.round(num(x.total)), ref: '', notas: limpiar(x.notas, 300)}; }));
  agregarVarios(T.pagos, (d.pagos || []).filter(function (x) { return num(x.monto) > 0; }).map(function (x) { return {id: idOk(x.id, 'PG'), fecha: fechaDe(x.fecha), proveedor: String(x.proveedor), monto: Math.round(num(x.monto)), medio: limpiar(x.medio, 30), nota: limpiar(x.nota, 150), compra: limpiar(x.compra, 40)}; }));
  var conf = {}; Object.keys(d.config || {}).forEach(function (k) { if (['rollo_ancho','rollo_largo','margen_costura','comision_mp','rentabilidad_objetivo','mix_tarjeta'].indexOf(k) >= 0) conf[k] = String(num(d.config[k])); });
  conf.taller_migrado = fmtFecha(ahora());
  guardarConfig(conf);
  if (d.tanda && d.tanda.items) tandaCrear(d.tanda);
  return {proveedores: provs.length, insumos: (d.insumos || []).length};
}


/* ================= ACTUALIZARSE SOLO (15/11/2026) =================
   El dueño trabaja desde el celular y ahí no puede pegar código en Apps Script. Con esto, el panel
   (Configuración → Sistema) baja el Codigo.gs de GitHub, lo guarda en este mismo proyecto, crea una
   versión nueva y la publica en la implementación de la app web. Después el panel llama a
   'sistemaInstalar', que ya corre con el código nuevo y ejecuta instalar().
   Requisitos (una sola vez, desde la compu):
   1) script.google.com/home/usersettings → "API de Google Apps Script": activada.
   2) En appsscript.json, los permisos de OAUTH_ACTUALIZADOR (lo explica probarActualizador()).
   Si algo falla, no se toca nada: el código viejo sigue andando. */
var OAUTH_ACTUALIZADOR = ['https://www.googleapis.com/auth/script.projects', 'https://www.googleapis.com/auth/script.deployments'];
function gsApi(metodo, ruta, cuerpo) {
  var o = {method: metodo, muteHttpExceptions: true, headers: {Authorization: 'Bearer ' + ScriptApp.getOAuthToken()}};
  if (cuerpo) { o.contentType = 'application/json'; o.payload = JSON.stringify(cuerpo); }
  var r = UrlFetchApp.fetch('https://script.googleapis.com/v1/projects/' + ScriptApp.getScriptId() + ruta, o), c = r.getResponseCode(), t = r.getContentText();
  var j = {}; try { j = JSON.parse(t || '{}'); } catch (e) {}
  if (c >= 200 && c < 300) return j;
  var msg = (j.error && j.error.message) || t || ('código ' + c);
  if (/User has not enabled the Apps Script API/i.test(msg)) throw new Error('Falta activar la "API de Google Apps Script" en script.google.com/home/usersettings (una sola vez, se puede desde el celular).');
  if (/has not been used|is disabled|SERVICE_DISABLED/i.test(msg)) throw new Error('El Apps Script necesita su propio proyecto de Google Cloud con la "Apps Script API" habilitada. Lo que dijo Google: ' + msg.slice(0, 200));
  if (c === 401 || c === 403 || /insufficient|scope/i.test(msg)) throw new Error('Falta el permiso para actualizarse (hay que agregarlo una vez desde la compu, en appsscript.json). Detalle: ' + msg);
  throw new Error('Google respondió: ' + msg);
}
function ghBajar(ruta, crudo) {
  var r = UrlFetchApp.fetch('https://api.github.com/repos/' + REPO_GH + ruta, {muteHttpExceptions: true, headers: {Accept: crudo ? 'application/vnd.github.raw' : 'application/vnd.github+json', 'User-Agent': 'los-perrines-panel'}});
  if (r.getResponseCode() !== 200) throw new Error('No pude bajar la versión nueva de GitHub (código ' + r.getResponseCode() + '). Probá de nuevo en un rato.');
  return r.getContentText();
}
/* El archivo se baja de raw.githubusercontent.com: la API de GitHub limita a 60 pedidos por hora por dirección,
   y los servidores de Google son compartidos, así que casi siempre contestaba 403. Si raw falla, prueba con la API. */
function bajarCodigo() {
  var r = UrlFetchApp.fetch('https://raw.githubusercontent.com/' + REPO_GH + '/main/Codigo.gs?t=' + Date.now(), {muteHttpExceptions: true, headers: {'Cache-Control': 'no-cache'}});
  if (r.getResponseCode() === 200) return r.getContentText();
  return ghBajar('/contents/Codigo.gs?ref=main', true);
}
function versionDe(codigo) { var m = String(codigo).match(/var SISTEMA_VERSION = '([^']+)'/); return m ? m[1] : ''; }
function codigoNuevo() {
  var c = bajarCodigo();
  // controles antes de tocar nada: que sea el archivo completo, que se pueda seguir actualizando y que no tenga errores de escritura
  if (c.length < 50000 || c.indexOf('function rutear(') < 0 || c.indexOf('function actualizarSistema(') < 0 || !versionDe(c)) throw new Error('El archivo que bajé de GitHub no parece completo. No cambié nada.');
  try { new Function(c); } catch (e) { if (e instanceof SyntaxError) throw new Error('El archivo nuevo tiene un error (' + e.message + '). No cambié nada.'); }   // si Google no deja usar Function, sigue igual
  return c;
}
function sistemaEstado() {
  var o = {version: SISTEMA_VERSION, nueva: '', cambios: '', puede: false, motivo: ''};
  var falta = [];
  try { o.nueva = versionDe(bajarCodigo()); } catch (e) { falta.push(e.message); }
  try { var cm = JSON.parse(ghBajar('/commits?path=Codigo.gs&sha=main&per_page=1')); if (cm[0]) { o.cambios = String(cm[0].commit.message).split('\n')[0]; o.fecha = String(cm[0].commit.committer.date); } } catch (e) {}   // opcional: si GitHub limita, no muestra el último cambio
  try { gsApi('get', '/deployments'); } catch (e) { falta.push(e.message); }   // se revisa aunque GitHub falle, para decir todo lo que falta de una vez
  o.puede = !falta.length; o.motivo = falta.join(' · ');
  return o;
}
function actualizarSistema() {
  var codigo = codigoNuevo(), nueva = versionDe(codigo);
  var cont = gsApi('get', '/content'), files = cont.files || [];
  var este = files.filter(function (f) { return f.type === 'SERVER_JS' && String(f.source).indexOf('function rutear(') >= 0; })[0];
  if (!este) throw new Error('No encontré el archivo del sistema dentro del proyecto. No cambié nada.');
  var deps = (gsApi('get', '/deployments').deployments || []).filter(function (d) {
    return d.deploymentConfig && d.deploymentConfig.versionNumber && (d.entryPoints || []).some(function (e) { return e.entryPointType === 'WEB_APP'; });
  });
  if (!deps.length) throw new Error('No encontré la implementación de la app web. No cambié nada.');
  este.source = codigo;
  gsApi('put', '/content', {files: files.map(function (f) { return {name: f.name, type: f.type, source: f.source}; })});
  var ver = gsApi('post', '/versions', {description: 'Actualización desde el panel · ' + nueva});
  deps.forEach(function (d) {
    gsApi('put', '/deployments/' + d.deploymentId, {deploymentConfig: {scriptId: ScriptApp.getScriptId(), versionNumber: ver.versionNumber, manifestFileName: 'appsscript', description: 'Panel · ' + nueva}});
  });
  return {antes: SISTEMA_VERSION, version: nueva, numero: ver.versionNumber, implementaciones: deps.length};
}
/* Se ejecuta desde el editor (una vez, en la compu) para ver si el actualizador está listo. Escribe en el Registro qué falta. */
function probarActualizador() {
  try { var e = sistemaEstado(); Logger.log(e.puede ? 'LISTO: el panel ya puede actualizar el sistema. Versión actual ' + e.version + (e.nueva && e.nueva !== e.version ? ' · hay una nueva: ' + e.nueva : '') : 'Falta algo: ' + e.motivo); }
  catch (err) { Logger.log('Falta algo: ' + err.message); }
  Logger.log('Permisos que tiene que tener appsscript.json en "oauthScopes": ' + JSON.stringify(OAUTH_BASE.concat(OAUTH_ACTUALIZADOR)));
}
var OAUTH_BASE = ['https://www.googleapis.com/auth/spreadsheets', 'https://www.googleapis.com/auth/drive', 'https://www.googleapis.com/auth/script.external_request',
  'https://www.googleapis.com/auth/script.send_mail', 'https://www.googleapis.com/auth/script.scriptapp', 'https://www.googleapis.com/auth/analytics.readonly'];
