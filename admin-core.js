/* Núcleo del panel: sesión, datos, navegación y las vistas de ventas y tienda.
   El taller (insumos, productos, tandas, proveedores, rentabilidad) está en admin-taller.js. */
window.LP=(function(){
"use strict";
var LOGO='<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="#4E5B3A"/><ellipse cx="20" cy="25" rx="7" ry="6" fill="#D9E15A"/><circle cx="12" cy="16" r="3.2" fill="#D9E15A"/><circle cx="18" cy="11.5" r="3.2" fill="#D9E15A"/><circle cx="25" cy="12" r="3.2" fill="#D9E15A"/><circle cx="29.5" cy="17.5" r="3.2" fill="#D9E15A"/></svg>';
var fmt=new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:0});
var QF=new Intl.NumberFormat("es-AR",{maximumFractionDigits:2});
function money(v){return fmt.format(Math.round(v||0));}
function q(v){return QF.format(Math.round((+v||0)*100)/100+0);}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function $(s,r){return (r||document).querySelector(s);}
function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));}
function nd(v){var s=String(v==null?"":v).trim(); if(/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s=s.replace(/\./g,""); var x=parseFloat(s.replace(",","."));return isFinite(x)?x:0;}
function qi(v){ return String(Math.round((+v||0)*100)/100).replace(".",","); }
function nm(v){var x=parseFloat(String(v==null?"":v).replace(/\./g,"").replace(",","."));return isFinite(x)?x:0;}
function toast(t,ms){var e=$("#toast");e.textContent=t;e.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(function(){e.classList.remove("show");},ms||2800);}
var S={token:sessionStorage.getItem("lp_token")||"", view:(location.hash||"#hoy").slice(1), filtro:"activos", data:null, taller:null, tallerError:"", menu:false};
var LABEL={reserva:"Reservado · espera transferencia",pendiente_mp:"Esperando pago con tarjeta",pagado:"Pagado · listo para exportar",exportado:"Exportado · falta el seguimiento",despachado:"Despachado · en camino",entregado:"Entregado",vencido:"Reserva vencida",cancelado:"Cancelado"};

function api(accion,data){
  var body=Object.assign({accion:accion,token:S.token},data||{});
  return fetch(API,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(body)})
    .then(function(r){return r.json();}).then(function(j){
      if(!j.ok){ if(j.error==="SESION"){ salir(); throw new Error("Tu sesión venció. Volvé a entrar."); } throw new Error(j.error||"Error"); }
      return j; });
}
function waNorm(v){   /* WhatsApp argentino: 549 + característica sin 0 + número sin 15. Ej. "(0266) 15 466-9910" → 5492664669910 */
  var d=String(v==null?"":v).replace(/\D/g,""); if(!d) return "";
  d=d.replace(/^00/,""); if(/^54/.test(d)) d=d.slice(2); if(/^9/.test(d)&&d.length===11) d=d.slice(1); d=d.replace(/^0/,"");
  if(d.length===12) for(var L=2;L<=4;L++){ if(d.substr(L,2)==="15"){ d=d.slice(0,L)+d.slice(L+2); break; } }
  return d.length===10?"549"+d:String(v).trim();
}
function salir(){ S.token=""; sessionStorage.removeItem("lp_token"); S.data=null; S.taller=null; render(); }
function cargarTaller(){
  return api("taller").then(function(t){ S.taller=t; S.tallerError=""; })
    .catch(function(e){ S.taller=null; S.tallerError=/desconocida/i.test(e.message)?"backend":e.message; });
}
function cargar(msg){
  return Promise.all([api("resumen").then(function(d){ S.data=d; }),cargarTaller()])
    .then(function(){ render(); if(msg) toast(msg); }).catch(function(e){ toast(e.message); });
}
function accion(nombre,datos,msg,btn){
  if(btn){ btn.disabled=true; btn.dataset.txt=btn.innerHTML; btn.innerHTML='<span class="spinner"></span>'; }
  return api(nombre,datos).then(function(r){ return cargar(msg).then(function(){return r;}); })
    .catch(function(e){ toast(e.message,4500); if(btn&&document.body.contains(btn)){ btn.disabled=false; btn.innerHTML=btn.dataset.txt; } });
}
function dlg(html,wide){
  var d=$("#dlg"), yaAbierto=d.open; d.className=wide?"wide":""; $("#dlgIn").innerHTML=html; if(!yaAbierto) d.showModal();
  // el cursor va al primer campo solo cuando la ventana se abre, nunca al actualizarla mientras escribís
  var f=$("#dlgIn input:not([type=checkbox]),#dlgIn select"); if(f&&!wide&&!yaAbierto) setTimeout(function(){ if(document.activeElement===document.body||!$("#dlgIn").contains(document.activeElement)) try{f.focus();}catch(e){} },40);
}
function cerrarDlg(){ var d=$("#dlg"); if(d.open) d.close(); }

/* ---------- navegación ---------- */
var VIEWS={}, ORDEN=[];
/* Menú (30/11/2026, pedido del dueño: había pantallas repetidas y cosas escondidas). Acá se decide el orden y el grupo
   de cada pantalla; las que no están en la lista existen igual (se llega con un botón) pero no aparecen en el menú:
   envios (lo mismo que Hoy → Etiquetar y Despachar) y planificar (botón "＋ Nueva tanda" en Tandas). Inicio se juntó con Hoy. */
var MENU=[["hoy",""],["pedidos","Ventas"],["nueva","Ventas"],["mayoristas","Ventas"],
  ["codigos","Promos y clientes"],["promo","Promos y clientes"],["vendedores","Promos y clientes"],["recuperar","Promos y clientes"],
  ["stock","Tienda"],["fotos","Tienda"],["config","Tienda"],
  ["tandas","Taller"],["productos","Taller"],["insumos","Taller"],["proveedores","Taller"],
  ["tablero","Números"],["publicidad","Números"],["rentabilidad","Números"]];
function vista(id,grupo,titulo,fn,badge,antes){ VIEWS[id]={id:id,grupo:grupo,titulo:titulo,fn:fn,badge:badge}; var i=antes?ORDEN.indexOf(antes):-1; if(i>=0) ORDEN.splice(i,0,id); else ORDEN.push(id); }
function ir(v){ if(!VIEWS[v]) v="hoy"; S.view=v; S.menu=false; if(location.hash!=="#"+v) history.replaceState(null,"","#"+v); render(); window.scrollTo(0,0); }

function render(){
  var r=$("#root");
  if(!/^https:\/\/script\.google\.com\//.test(API)){ r.innerHTML='<div class="login"><form><h1>Los Perrines</h1><p>Falta configurar la dirección del Apps Script en este archivo (variable API).</p></form></div>'; return; }
  if(!S.token){
    r.innerHTML='<div class="login"><form id="login"><h1>Los Perrines</h1><p>Panel de administración</p>'
      +'<label class="f">Contraseña<input type="password" id="pw" autocomplete="current-password" required></label>'
      +'<button class="btn main big" style="width:100%" id="loginBtn">Entrar</button><p class="err" id="lerr"></p></form></div>';
    return;
  }
  if(!S.data){ r.innerHTML='<div style="min-height:100vh;display:grid;place-items:center"><span class="spinner"></span></div>'; cargar(); return; }
  if(!VIEWS[S.view]) S.view="hoy";
  var V=VIEWS[S.view], grupos=[], gi={};
  MENU.forEach(function(m){ var x=VIEWS[m[0]]; if(!x) return; if(!gi.hasOwnProperty(m[1])){ gi[m[1]]=grupos.length; grupos.push({n:m[1],v:[]}); } grupos[gi[m[1]]].v.push(x); });
  var nav='<div class="brand">'+LOGO+'<span>Los Perrines<small>Administración</small></span></div>'
    +grupos.map(function(g){ return (g.n?'<div class="ngroup">'+esc(g.n)+'</div>':'')+g.v.map(function(x){ var b=x.badge?x.badge():null;
      return '<button class="nlink" data-go="'+x.id+'"'+(x.id===S.view?' aria-current="page"':'')+'><span>'+esc(x.titulo)+'</span>'+(b&&b.n?'<span class="pill'+(b.bad?' bad':'')+'">'+b.n+'</span>':'')+'</button>'; }).join(""); }).join("")
    +'<div class="foot" style="flex-wrap:wrap"><button class="btn ghost sm" data-a="refrescar">↻ Actualizar</button><button class="btn ghost sm" data-a="salir">Salir</button>'+(window.TALLER&&S.taller?'<button class="btn ghost sm" data-a="tExport" style="width:100%">⬇ Descargar datos del taller</button>':'')+'</div>'
    +(window.PANEL_VERSION?'<div class="muted small" style="padding:8px 4px 0">Versión del panel: '+esc(window.PANEL_VERSION)+'</div>':'');
  var body; try{ body=V.fn(S.data); }catch(e){ console.error(e); body='<div class="note bad">No pude mostrar esta sección: '+esc(e.message)+'</div>'; }
  var a=document.activeElement, fid=a&&a.id, pos=null; try{ pos=a&&a.selectionStart; }catch(e){}
  var navAnt=$("aside.nav"), navY=navAnt?navAnt.scrollTop:0;   // el menú queda donde estaba
  var y=window.scrollY;
  r.innerHTML='<div class="shell'+(S.menu?' menu':'')+'"><aside class="nav" aria-label="Secciones">'+nav+'</aside><div style="min-width:0">'
    +'<div class="topm"><button class="btn ghost sm" data-a="menu" aria-label="Abrir menú">☰ Menú</button><b>'+esc(V.titulo)+'</b><button class="btn ghost sm" data-a="refrescar" aria-label="Actualizar">↻</button></div>'
    +'<main id="main">'+body+'</main></div></div>';
  var navN=$("aside.nav"); if(navN) navN.scrollTop=navY;
  if(fid){ var el=document.getElementById(fid); if(el){ el.focus({preventScroll:true}); try{ if(pos!=null) el.setSelectionRange(pos,pos); }catch(e){} } }
  window.scrollTo(0,y);
}
/* re-render parcial de la sección actual (mantiene foco) */
function refrescar(){ render(); }

/* ---------- vistas de ventas y tienda ---------- */
function nombreProd(d,id){ var p=(d.productos||[]).filter(function(x){return x.id===id;})[0]; return p?p.nombre:(id==="individual"?"Individual":"Doble"); }
function idsActivos(d){ var ids=["doble"]; if(d.config.activo2==="SI"||(d.stock.individual&&d.stock.individual.ingresado>0)) ids.push("individual"); return ids; }
function heroes(d){ var min=Number(d.config.stock_minimo);
  return idsActivos(d).map(function(id){ return '<h3 style="margin:14px 0 8px">'+esc(nombreProd(d,id))+'</h3>'+stockHero(d.stock[id],min); }).join(""); }
function stockHero(s,min){
  var tot=Math.max(s.ingresado+s.ajustes,1);
  return '<div class="stock"><div class="avail"><b>'+Math.max(0,s.disponible)+'</b><span>disponibles para vender</span></div><div>'
    +'<div class="meter" aria-hidden="true"><i style="width:'+(s.vendidas/tot*100)+'%;background:#F2F3EC"></i><i style="width:'+(s.reservadas/tot*100)+'%;background:#E3A84B"></i><i style="width:'+(Math.max(0,s.disponible)/tot*100)+'%;background:#D9E15A"></i></div>'
    +'<div class="legend"><span style="--c:#F2F3EC">'+s.vendidas+' vendidas</span><span style="--c:#E3A84B">'+s.reservadas+' reservadas</span><span style="--c:#D9E15A">'+Math.max(0,s.disponible)+' disponibles</span><span style="--c:transparent">'+s.ingresado+' ingresadas'+(s.ajustes?', '+s.ajustes+' por ajustes':'')+'</span></div>'
    +(s.ingresado>0&&s.disponible<=min?'<div class="alert">Quedan '+Math.max(0,s.disponible)+' unidades. Es momento de planificar la próxima tanda.</div>':'')
    +(s.ingresado===0?'<div class="alert">Todavía no hay fundas en stock. Cuando recibas una tanda en Taller → Tandas, se suman solas.</div>':'')
    +'</div></div>';
}
/* Lo que era la pantalla Inicio: ahora va arriba y abajo de Hoy (30/11/2026). */
function inicioArriba(d){
  var c=d.config, abierta=c.tienda_abierta==="SI", v=d.ventasMes;
  var h='<div class="block store" style="margin-top:0"><div><b><span class="dot" style="background:'+(abierta?'var(--ok)':'var(--bad)')+'"></span>Tienda '+(abierta?'abierta al público':'cerrada')+'</b>'
    +'<div class="muted small" style="margin-top:4px">'+(abierta?'Cualquiera puede comprar en la web.':'El público ve "Muy pronto". Vos la ves con el link de vista previa.')+'</div></div>'
    +'<button class="btn '+(abierta?'ghost':'main')+'" data-a="tienda" data-v="'+(abierta?'NO':'SI')+'">'+(abierta?'Cerrar tienda':'Abrir tienda')+'</button></div>'
    +(!abierta?'<div class="block"><h3>Link de vista previa</h3><div class="copy">'+esc(d.urlVista)+'</div><p class="muted small" style="margin:8px 0 0">Abrilo en tu celular para ver y probar la tienda completa. Las compras que hagas son reales.</p></div>':'');
  var disp=idsActivos(d).map(function(id){ return {id:id,s:d.stock[id]}; });
  h+='<div class="cards">'+disp.map(function(x){ var s=x.s, bajo=s.ingresado>0&&s.disponible<=Number(c.stock_minimo); return '<div class="kpi'+(bajo?' warn':'')+'"><small>'+esc(nombreProd(d,x.id))+' en stock</small><b>'+Math.max(0,s.disponible)+'</b><span class="k2">'+s.reservadas+' reservadas · '+s.vendidas+' vendidas</span></div>'; }).join("")
    +'<div class="kpi"><small>Vendidas este mes</small><b>'+v.unidades+'</b><span class="k2">'+money(v.total)+' cobrado</span></div>'
    +'<div class="kpi"><small>Cobrado este mes</small><b>'+money(v.total)+'</b><span class="k2">'+money(v.transferencia)+' transf. · '+money(v.tarjeta)+' tarjeta</span></div></div>';
  return h;
}
function inicioAbajo(d){
  var c=d.config, h='';
  var todo=[];
  var falta=[]; if(!c.alias&&!c.cbu) falta.push("alias o CBU"); if(!c.email_aviso) falta.push("tu email"); if(!c.whatsapp||c.whatsapp.length<8) falta.push("WhatsApp"); if(!d.tokenMP) falta.push("token de Mercado Pago"); if(!c.plantilla_andreani_id) falta.push("plantilla de Andreani");
  if(falta.length) todo.push(['bad','Falta configurar: '+falta.join(", ")+'.','config','Configurar']);
  if(d.avisos.length && (d.stock.doble.disponible>0||d.stock.individual.disponible>0)) todo.push(['info',d.avisos.length+' persona'+(d.avisos.length>1?'s':'')+' esperan aviso de stock.','recuperar','Ver']);
  if(window.TALLER) todo=todo.concat(TALLER.pendientes());
  if(todo.length) h+='<div class="block"><h3>Otras cosas para hacer</h3>'+(todo.length?'<ul class="todo">'+todo.map(function(t){ return '<li class="'+t[0]+'"><span>'+esc(t[1])+'</span><button class="btn ghost sm" data-go="'+t[2]+'"'+(t[4]?' data-f="'+t[4]+'"':'')+'>'+esc(t[3])+'</button></li>'; }).join("")+'</ul>':'<p class="muted" style="margin:0">Todo al día.</p>')+'</div>';
  if(window.TALLER) h+=TALLER.inicio();
  return h;
}
function tarjetaPedido(p){
  var mano=p.entrega==="mano", dest=mano?'Entrega en mano':p.entrega==="sucursal"?'Retira en sucursal '+p.sucursal:(p.calle+' '+p.numero+(p.piso?' piso '+p.piso:'')+(p.depto?' '+p.depto:'')+' · '+p.prov_loc_cp);
  var MED={efectivo:"Efectivo",transferencia:"Transferencia",tarjeta:"Tarjeta",otro:"Otro medio"}, medio=MED[p.medio]||(p.pago==="transferencia"?"Transferencia":"Tarjeta");
  var acts='';
  if(p.estado==="reserva"||p.estado==="vencido"||p.estado==="pendiente_mp"){
    if(p.estado==="reserva"&&p._vence_ts){ var hs=Math.max(0,Math.ceil((p._vence_ts-Date.now())/3600000)); acts+='<span class="muted small">Vence en '+hs+' h</span>'; }
    acts+='<button class="btn main" data-a="pagado" data-id="'+esc(p.id)+'">Marcar como pagado</button><button class="btn ghost" data-a="cancelar" data-id="'+esc(p.id)+'">Cancelar</button>';
  }
  if(mano&&p.estado==="pagado") acts+='<button class="btn main" data-a="entregadoMano" data-id="'+esc(p.id)+'">Marcar como entregado</button>';
  else if(!mano&&p.estado==="despachado") acts+='<button class="btn main" data-a="entregadoEnvio" data-id="'+esc(p.id)+'">Marcar como entregado</button>';   /* en camino → entregado también desde Ventas (24/11/2026) */
  else if(p.estado==="pagado"||p.estado==="exportado"){
    acts+='<div class="inline" style="width:100%"><input class="inp" inputmode="numeric" placeholder="N° de seguimiento Andreani" id="tr-'+esc(p.id)+'"><button class="btn main" data-a="despachar" data-id="'+esc(p.id)+'">Despachar</button></div>';
  }
  if(p.origen!=="mayorista"&&["reserva","pagado","exportado","despachado","entregado"].indexOf(p.estado)>=0) acts+='<button class="btn ghost" data-a="reenviar" data-id="'+esc(p.id)+'">Reenviar mail</button>';
  var wa=String(p.cel_cod||"")+String(p.cel_num||""); if(wa) acts+='<a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/549'+esc(wa.replace(/\D/g,""))+'">WhatsApp</a>';
  return '<article class="order"><div class="head"><div class="who"><b>'+esc(p.nombre+" "+p.apellido)+'</b><small>'+esc(p.id)+' · '+esc(p.fecha)+'</small></div>'
    +'<div class="amt"><b>'+money(p.total)+'</b><small class="meta">'+medio+' · '+esc(p._items||(p.cantidad+' u.'))+'</small></div></div>'
    +'<div class="meta"><span class="st '+esc(p.estado)+'">'+esc(mano&&p.estado==="pagado"?"Pagado · para entregar en mano":(p.origen==="fuera"||p.origen==="mayorista")&&p.estado==="reserva"?(p.origen==="mayorista"?"Mayorista":"Vendido por fuera")+" · falta que te pague":LABEL[p.estado]||p.estado)+'</span>'+(p.origen==="fuera"?' <span class="pill">Fuera de la web'+(p.canal?' · '+esc(p.canal):'')+'</span>':p.origen==="mayorista"?' <span class="pill">Mayorista'+(p.canal?' · '+esc(p.canal):'')+'</span>':'')+'</div>'
    +'<div class="meta">'+esc(dest)+'</div><div class="meta">'+(p.dni?'DNI '+esc(p.dni)+' · ':'')+''+esc(p.email)+' · '+esc(p.cel_cod+" "+p.cel_num)+'</div>'
    +(p.tracking?'<div class="meta">Seguimiento: <a href="https://www.andreani.com/envio/'+esc(p.tracking)+'" target="_blank" rel="noopener">'+esc(p.tracking)+'</a></div>':'')
    +(p.cupon?'<div class="meta">Código '+esc(p.cupon)+': −'+money(p.descuento)+'</div>':'')
    +(!p.cupon&&(p.bonificacion||+p.descuento>0)?'<div class="meta">'+esc(p.bonificacion||"Precio especial")+(+p.descuento>0?': −'+money(p.descuento)+' vs la web':'')+'</div>':'')
    +(p.notas?'<div class="meta">Nota: '+esc(p.notas)+'</div>':'')
    +'<div class="acts" style="margin-top:12px">'+acts+'</div></article>';
}
function vPedidos(d){
  var fs=[["activos","Para atender"],["reserva","Esperan pago"],["pagado","Pagados"],["exportado","Exportados"],["despachado","En camino"],["entregado","Entregados"],["vencido","Vencidos"],["todos","Todos"]];
  var act=["reserva","pendiente_mp","pagado","exportado"];
  var list=d.pedidos.filter(function(p){ return S.filtro==="todos"?true:S.filtro==="activos"?act.indexOf(p.estado)>=0:p.estado===S.filtro; });
  return '<div class="ph"><div><h2>Pedidos</h2></div></div><div class="filters">'+fs.map(function(f){return '<button class="chip" data-f="'+f[0]+'" aria-pressed="'+(S.filtro===f[0])+'">'+f[1]+'</button>';}).join("")+'</div>'
    +(list.length?list.map(tarjetaPedido).join(""):'<div class="empty">No hay pedidos en este estado.</div>');
}
function vStock(d){
  var h='<div class="ph"><div><h2>Stock de fundas</h2><p class="sub">Las fundas terminadas que se venden en la web. Cuando recibís una tanda en el taller se suman solas y las ventas se descuentan solas.</p></div></div>'+heroes(d);
  h+='<div class="block"><h3>Corregir el stock a mano</h3><p class="muted small" style="margin:-4px 0 10px">Solo para casos especiales: una funda fallada, un regalo, una devolución.</p><div class="g3">'
    +'<label class="f">Producto<select id="mvProd"><option value="doble">'+esc(nombreProd(d,"doble"))+'</option><option value="individual">'+esc(nombreProd(d,"individual"))+'</option></select></label>'
    +'<label class="f">Tipo<select id="mvTipo"><option value="ajuste-">Resta (fallada, regalo)</option><option value="ajuste+">Suma (devolución)</option><option value="ingreso">Ingreso fuera de una tanda</option></select></label>'
    +'<label class="f">Cantidad<input id="mvCant" type="number" min="1" step="1" inputmode="numeric" value="1"></label></div>'
    +'<label class="f">Motivo<input id="mvMot" placeholder="Ej. Funda con falla de costura"></label>'
    +'<button class="btn main" data-a="mov">Guardar movimiento</button></div>';
  h+='<div class="block"><h3>Historial</h3>'+(d.movimientos.length?'<div class="tw"><table><thead><tr><th>Fecha</th><th>Producto</th><th>Movimiento</th><th class="n">Cantidad</th></tr></thead><tbody>'
    +d.movimientos.map(function(m){return '<tr><td>'+esc(m.fecha)+'</td><td>'+(m.producto==="individual"?"Individual":"Doble")+'</td><td>'+esc(m.motivo)+'</td><td class="n '+(m.cantidad>0?'pos':'neg')+'">'+(m.cantidad>0?'+':'')+m.cantidad+'</td></tr>';}).join("")
    +'</tbody></table></div>':'<p class="muted" style="margin:0">Sin movimientos todavía.</p>')+'</div>';
  h+='<div class="block"><h3>Avisame cuando vuelva</h3><p class="muted" style="margin:0">'+(d.avisos.length?d.avisos.length+' persona'+(d.avisos.length>1?'s':'')+' esperan que vuelva el stock.':'Nadie esperando aviso.')+' La lista y el botón para avisarles están en <button class="linkb" data-go="recuperar">Recuperar ventas</button>.</p></div>';
  return h;
}
function vEnvios(d){
  var pag=d.pedidos.filter(function(p){return p.estado==="pagado"&&p.entrega!=="mano";}), exp=d.pedidos.filter(function(p){return p.estado==="exportado";});
  var h='<div class="ph"><div><h2>Envíos</h2><p class="sub">Exportá los pedidos pagados, subí el Excel en andreani.com y después cargá el número de seguimiento de cada uno: al cliente le llega el mail con el link.</p></div></div>';
  h+='<div class="block" style="margin-top:0"><h3>1. Para exportar ('+pag.length+')</h3>';
  if(pag.length){
    h+='<div class="tw"><table><thead><tr><th>Pedido</th><th>Destinatario</th><th>Destino</th></tr></thead><tbody>'
      +pag.map(function(p){return '<tr><td>'+esc(p.id)+'</td><td>'+esc(p.nombre+" "+p.apellido)+'</td><td>'+(p.entrega==="sucursal"?'Sucursal '+esc(p.sucursal):esc(p.prov_loc_cp))+'</td></tr>';}).join("")
      +'</tbody></table></div><div style="margin-top:14px"><button class="btn main big" data-a="exportar">Exportar planilla para Andreani</button></div>';
  } else h+='<p class="muted" style="margin:0">No hay pedidos pagados pendientes.</p>';
  h+='</div><div class="block"><h3>2. Cargar seguimiento ('+exp.length+')</h3>'+(exp.length?exp.map(tarjetaPedido).join(""):'<p class="muted" style="margin:0">Nada pendiente.</p>')+'</div>';
  return h;
}
var CFG_LBL={alias:"Alias",cbu:"CBU / CVU",titular:"Titular de la cuenta",banco:"Banco o billetera",whatsapp:"WhatsApp (ej. 5492664123456)",email_aviso:"Tu email para avisos",instagram:"Instagram (sin @)",meta_pixel_id:"ID del píxel de Meta",meta_ad_account:"Número de la cuenta publicitaria (para la pantalla Publicidad)",ga_property_id:"ID de propiedad de Google Analytics (solo números, no el G-…)",meta_test_code:"Código de “Probar eventos” (solo mientras probás; después dejalo vacío)",consulta_entrega_dias:"Días después del despacho para preguntar “¿Ya te llegó?” (vacío = no preguntar)",precio_tarjeta:"Precio con tarjeta",precio_transferencia:"Precio por transferencia",cuotas_max:"Cuotas (máximo)",producto2:"Nombre del producto (el que ve el cliente)",precio2_tarjeta:"Precio con tarjeta",precio2_transferencia:"Precio por transferencia",activo2:"Mostrarlo en la web (SI / NO)",valor_envio:"Valor del envío que se muestra tachado (0 = no mostrar)",stock_minimo:"Stock mínimo para avisar",reserva_transferencia_horas:"Reserva por transferencia (horas)",reserva_tarjeta_horas:"Reserva por tarjeta (horas)",plantilla_andreani_id:"ID de la plantilla de Andreani",peso_gr:"Peso (g)",alto_cm:"Alto (cm)",ancho_cm:"Ancho (cm)",profundidad_cm:"Profundidad (cm)",valor_declarado:"Valor declarado",url_web:"Dirección de la web",producto:"Nombre del producto (el que ve el cliente)",sub1:"Descripción corta",promo_texto:"Texto de la franja (vacío = sin promo)",promo_codigo:"Código que se carga solo en el carrito (opcional)",promo_desde:"Se muestra desde",promo_hasta:"Hasta (inclusive)",promo_precio_tarjeta:"Precio promo 2 plazas con tarjeta (vacío = el de siempre)",promo_precio_transferencia:"Precio promo 2 plazas por transferencia (vacío = el de siempre)",promo_precio2_tarjeta:"Precio promo 1 plaza con tarjeta (vacío = el de siempre)",promo_precio2_transferencia:"Precio promo 1 plaza por transferencia (vacío = el de siempre)",medidas1:"Medidas y detalles",sub2:"Descripción corta",medidas2:"Medidas y detalles",clave_vista:"Clave de vista previa"};
var CFG_PROMO=["Promo en la web",["promo_texto","promo_codigo","promo_desde","promo_hasta","promo_precio_tarjeta","promo_precio_transferencia","promo_precio2_tarjeta","promo_precio2_transferencia"]];   // desde el 24/11/2026 está en Ventas → Promo en la web (pedido del dueño)
var CFG_GRUPOS=[
  ["Producto 1 (doble)",["producto","sub1","medidas1","precio_tarjeta","precio_transferencia"]],
  ["Producto 2 (individual)",["producto2","sub2","medidas2","precio2_tarjeta","precio2_transferencia","activo2"]],
  ["Cobros",["cuotas_max","alias","cbu","titular","banco"]],
  ["Contacto",["whatsapp","email_aviso","instagram"]],
  ["Envíos",["consulta_entrega_dias","valor_envio","plantilla_andreani_id","peso_gr","alto_cm","ancho_cm","profundidad_cm","valor_declarado"]],
  ["Stock y reservas",["stock_minimo","reserva_transferencia_horas","reserva_tarjeta_horas"]],
  ["Web",["url_web","clave_vista"]],
  ["Medición (Meta)",["meta_pixel_id","meta_ad_account","meta_test_code"]],
  ["Medición (Google Analytics)",["ga_property_id"]]
];
/* ---------- Sistema: actualizar el Codigo.gs desde el panel (15/11/2026) ---------- */
var SIS_PASOS='<b>Para activarlo (una sola vez, desde la compu):</b> pegá el Codigo.gs nuevo y seguí los pasos que te pasó Claude (activar la “API de Google Apps Script” y agregar los permisos).';
function sisBox(h){ var b=document.getElementById("sisBox"); if(b) b.innerHTML=h; }
function sisBuscar(t){ t.disabled=true; t.textContent="Buscando…";
  api("sistemaEstado").then(function(r){
    var hay=r.nueva&&r.nueva!==r.version, h='<p style="margin:0 0 8px">Versión instalada: <b>'+esc(r.version)+'</b>'+(r.nueva?'<br>Última versión: <b>'+esc(r.nueva)+'</b>':'')+'</p>';
    if(hay&&r.cambios) h+='<p class="muted small" style="margin:0 0 8px">Último cambio: '+esc(r.cambios)+'</p>';
    if(!r.puede) h+='<div class="note warn" style="margin:0 0 8px">Todavía no se puede actualizar desde acá. '+esc(r.motivo||"")+'</div>';
    else if(hay) h+='<button class="btn main" data-a="sisActualizar">Actualizar ahora</button>';
    else if(r.nueva) h+='<p class="pos" style="margin:0">Estás al día ✓</p>';
    sisBox(h);
  }).catch(function(e){ sisBox('<div class="note warn" style="margin:0">'+(/desconocida/i.test(e.message)?'Este botón empieza a andar después de pegar el Codigo.gs una vez más. '+SIS_PASOS:esc(e.message))+'</div>'); });
}
function sisActualizar(t){ if(!confirm("¿Actualizar el sistema ahora? Tarda menos de un minuto. Mientras tanto no cargues ventas.")) return;
  t.disabled=true; t.textContent="Actualizando…";
  api("actualizarSistema").then(function(r){ t.textContent="Terminando de instalar…";
    var intento=0; function fin(){ return api("sistemaInstalar").then(function(x){ return x; }).catch(function(e){ if(++intento<4) return new Promise(function(ok){ setTimeout(ok,4000); }).then(fin); throw e; }); }
    return fin().then(function(x){ sisBox('<p class="pos" style="margin:0"><b>Listo, actualizado ✓</b><br><span class="muted small">Ahora tenés la versión '+esc(x.version||r.version)+'.</span></p>'); toast("Sistema actualizado",5000); },
      function(e){ sisBox('<div class="note warn" style="margin:0">El código nuevo ya quedó instalado (versión '+esc(r.version)+'), pero no pude terminar el último paso: '+esc(e.message)+'<br><span class="small">Tocá “Buscar actualización” en un rato; si sigue, avisale a Claude.</span></div>'); });
  }).catch(function(e){ sisBox('<div class="note warn" style="margin:0">No se pudo actualizar: '+esc(e.message)+'<br><span class="small">El sistema sigue andando con la versión anterior.</span></div>'); });
}
function cfgFecha(v){ v=String(v||""); var m=v.match(/^(\d{4}-\d{2}-\d{2})/); if(m) return m[1]; m=v.match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m?m[3]+"-"+m[2]+"-"+m[1]:""; }
var cfgGrupo=function(g){ var c=(S.data&&S.data.config)||{};  return '<div class="block"><h3>'+esc(g[0])+'</h3>'+g[1].map(function(k){return '<div class="cfg-row"><label class="f" style="margin:0">'+esc(CFG_LBL[k]||k)+(/^medidas/.test(k)?'<textarea name="'+k+'" rows="5">'+esc(c[k]||"")+'</textarea><small style="font-weight:500">Un renglón por cada punto. Se muestran en “Medidas y detalles”.</small>':/^promo_(desde|hasta)$/.test(k)?'<input type="date" name="'+k+'" value="'+esc(cfgFecha(c[k]))+'">':'<input name="'+k+'" value="'+esc(c[k]||"")+'"'+(k==="promo_texto"?' maxlength="140" placeholder="Ej. 🖤 BLACK FRIDAY: 5% OFF con el código BLACK, con tarjeta o transferencia"':k==="promo_codigo"?' style="text-transform:uppercase" placeholder="Ej. BLACK"':'')+'>')+'</label></div>';}).join("")+(g[0]==="Promo en la web"?'<p class="muted small" style="margin:6px 0 0">Entre esas fechas la web muestra una franja negra arriba con tu texto (en lugar de la línea de venta por mayor) y un recuadro debajo del precio. Si ponés el código, se carga solo en el carrito. El código lo creás aparte, en Promos y clientes → Códigos de descuento, con las mismas fechas. Cuando termina la fecha, desaparece sola. Para revisarla antes, abrí tu link de vista previa.</p>':'')+'</div>'; };
function vConfig(d){
  var c=d.config;
  return '<div class="ph"><div><h2>Configuración</h2><p class="sub">Los precios también los podés probar y aplicar desde Precios y rentabilidad.</p></div></div>'
    +'<div class="block" style="margin-top:0"><b>Mercado Pago:</b> '+(d.tokenMP?'<span class="pos">conectado</span>':'<span class="neg">falta el Access Token</span> (se carga en Apps Script → Propiedades del script).')
    +(d.meta?'<div style="margin-top:8px"><b>Compras a Meta:</b> '+(d.meta.token?(d.meta.error?'<span class="neg">con error</span> · '+esc(d.meta.error):'<span class="pos">conectado</span>'+(d.meta.ok?' · último aviso: '+esc(d.meta.ok):'')):'<span class="neg">falta el token</span> (META_CAPI_TOKEN en Apps Script → Propiedades del script).')
      +(d.meta.token?' <button class="btn ghost sm" data-a="probarMeta" style="margin-left:6px">Probar conexión</button>':'')+'</div>':'')+'</div>'
    +'<form id="cfg">'+CFG_GRUPOS.map(cfgGrupo).join("")
    +'</form><button class="btn main big" data-a="guardarCfg" style="margin:14px 0 20px">Guardar cambios</button>'
    +'<div class="block"><h3>Sistema</h3><p class="muted small" style="margin:-4px 0 10px">Cuando Claude te diga que hay una versión nueva del sistema, la instalás desde acá, sin entrar a Apps Script.</p><div id="sisBox"><button class="btn ghost" data-a="sisBuscar">Buscar actualización</button></div></div>'
    +'<div class="block" style="border-color:var(--bad)"><h3>Empezar de cero</h3><p class="muted small" style="margin:-4px 0 10px">Para antes de abrir: borra los pedidos y carritos de prueba. <b>No toca</b> el taller (insumos, recetas, tandas, compras, pagos, proveedores), la configuración ni las fotos. Antes de borrar se guarda la planilla completa como Excel en tu Drive (carpeta “Los Perrines - Respaldos”).</p>'
    +'<button class="btn danger" data-a="ceroAbrir">Empezar de cero…</button></div>';
}
function dlgCero(p){
  dlg('<div class="row"><h3>Empezar de cero</h3><button class="x" data-a="cerrar" aria-label="Cerrar">×</button></div>'
    +'<p style="margin:0 0 8px"><b>Se borra:</b></p><ul style="margin:0 0 12px;padding-left:18px"><li>'+p.pedidos+' pedidos de prueba (con sus ventas, que dejan de contar en los números del mes)</li><li>'+p.carritos+' carritos y '+p.bajas+' bajas de recordatorios</li></ul>'
    +'<p style="margin:0 0 8px"><b>Queda igual:</b> insumos, recetas, tandas, compras, pagos, proveedores, configuración, fotos y los movimientos de stock de fundas.</p>'
    +'<label class="check" style="margin:12px 0 4px"><input type="checkbox" id="ceroAvisos"> Borrar también '+p.avisos.length+' aviso'+(p.avisos.length===1?'':'s')+' de “avisame cuando vuelva”</label>'
    +(p.avisos.length?'<p class="muted small" style="margin:0 0 8px 30px">'+p.avisos.map(esc).join(", ")+'. Si alguno es una persona real que dejó su mail en “Muy pronto”, no lo borres.</p>':'')
    +'<label class="check" style="margin:8px 0 4px"><input type="checkbox" id="ceroCupones"> Borrar también '+p.cupones.length+' código'+(p.cupones.length===1?'':'s')+' de descuento</label>'
    +(p.cupones.length?'<p class="muted small" style="margin:0 0 8px 30px">'+p.cupones.map(esc).join(", ")+'</p>':'')
    +'<h3 style="margin:16px 0 6px">Stock real de fundas</h3><p class="muted small" style="margin:0 0 8px">Contá las fundas terminadas que tenés para vender. Sin las ventas de prueba, el sistema calcula lo que figura abajo; si el conteo da distinto, cambialo y queda ese número.</p>'
    +'<div class="g2">'+p.productos.map(function(x){ return '<label class="f">'+esc(x.nombre)+'<input id="ceroSt-'+x.id+'" data-cero-stock="'+x.id+'" inputmode="numeric" value="'+(p.stockSinPruebas[x.id]||0)+'"></label>'; }).join("")+'</div>'
    +'<label class="f" style="margin-top:6px"><span>Para confirmar, escribí <b>BORRAR</b></span><input id="ceroConf" autocomplete="off" autocapitalize="characters"></label>'
    +'<div class="acts"><button class="btn ghost" data-a="cerrar">Cancelar</button><button class="btn danger" data-a="ceroOk">Borrar datos de prueba</button></div>');
}
var MED_DEST="portada", MED_ORD=null;   /* MED_ORD: modo "Ordenar" (lista de ids en el orden tocado) */
function urlImg(id,w){ return "https://lh3.googleusercontent.com/d/"+id+"=w"+(w||400); }
function vFotos(d){
  var dest=[["portada","Portada de la web"]].concat((d.productos||[]).map(function(p){return [p.id,p.nombre];}));
  if(!dest.some(function(x){return x[0]===MED_DEST;})) MED_DEST="portada";
  var lista=(d.media||[]).filter(function(m){return m.destino===MED_DEST;});
  var h='<div class="ph"><div><h2>Fotos y videos</h2><p class="sub">Elegí dónde van, subilos y ordenalos. La foto marcada con ★ es la principal (la que se ve primero).</p></div></div>'
    +'<div class="filters">'+dest.map(function(x){ var n=(d.media||[]).filter(function(m){return m.destino===x[0];}).length; return '<button class="chip" data-med="'+x[0]+'" aria-pressed="'+(MED_DEST===x[0])+'">'+esc(x[1])+(n?' ('+n+')':'')+'</button>'; }).join("")+'</div>'
    +'<div class="block" style="margin-top:0"><label class="btn main" style="cursor:pointer">＋ Subir fotos o videos<input type="file" id="medFile" accept="image/*,video/*" multiple hidden></label>'+' <button class="btn ghost" data-a="mYt">＋ Pegar link de YouTube</button>'
    +'<p class="muted small" style="margin:10px 0 0">Las fotos se achican solas para que la web cargue rápido. Videos: mejor por YouTube (subilo como <b>No listado</b> y pegá el link): en la web arranca solo, sin sonido y sin el menú que pone Drive.</p><div id="medProg" class="muted small" style="margin:8px 0 0"></div></div>';
  if(!lista.length) return h+'<div class="empty" style="margin-top:14px">Todavía no hay fotos ni videos acá.</div>';
  if(MED_ORD&&MED_ORD.dest!==MED_DEST) MED_ORD=null;
  if(lista.length>1) h+=MED_ORD
    ?'<div class="block medord-bar" style="margin-top:14px"><p style="margin:0 0 10px"><b>Tocá las fotos en el orden que querés.</b> La primera que toques va primero. Si te equivocás, volvé a tocarla y se le borra el número. Las que no toques quedan al final.</p><button class="btn main" data-a="mOrdOk"'+(MED_ORD.ids.length?'':' disabled')+'>Guardar orden ('+MED_ORD.ids.length+')</button> <button class="btn ghost" data-a="mOrdNo">Cancelar</button>'+(MED_ORD.ids.length?' <button class="btn ghost" data-a="mOrdCero">Empezar de nuevo</button>':'')+'</div>'
    :'<div style="margin-top:14px"><button class="btn ghost" data-a="mOrdIni">↕ Ordenar todas</button></div>';
  h+='<div class="medgrid" style="margin-top:14px">'+lista.map(function(m,i){
    if(MED_ORD){ var n=MED_ORD.ids.indexOf(m.id);
      var pv=m.tipo==="img"?'<img src="'+urlImg(m.drive,400)+'" alt="'+esc(m.nombre)+'" loading="lazy">':m.tipo==="yt"?'<div class="medvid" style="background:#000 url(https://i.ytimg.com/vi/'+esc(m.drive)+'/hqdefault.jpg) center/cover">▶<small>YouTube</small></div>':'<div class="medvid">▶<small>Video</small></div>';
      return '<div class="medcard medsel'+(n>=0?' on':'')+'" data-a="mOrdTap" data-id="'+esc(m.id)+'" role="button">'+pv+(n>=0?'<span class="mednum">'+(n+1)+'</span>':'')+'</div>'; }
    var prev=m.tipo==="img"?'<img src="'+urlImg(m.drive,400)+'" alt="'+esc(m.nombre)+'" loading="lazy">':m.tipo==="yt"?'<div class="medvid" style="background:#000 url(https://i.ytimg.com/vi/'+esc(m.drive)+'/hqdefault.jpg) center/cover">▶<small>YouTube</small></div>':'<div class="medvid">▶<small>Video</small></div>';
    return '<div class="medcard">'+prev+(m.principal?'<span class="medbadge">★ Principal</span>':'')
      +'<div class="medacts"><button class="btn ghost" data-a="mOrd" data-id="'+esc(m.id)+'" data-dir="-1" aria-label="Mover antes"'+(i===0?' disabled':'')+'>◀</button>'
      +'<button class="btn ghost" data-a="mOrd" data-id="'+esc(m.id)+'" data-dir="1" aria-label="Mover después"'+(i===lista.length-1?' disabled':'')+'>▶</button>'
      +(m.tipo==="img"&&!m.principal?'<button class="btn ghost" data-a="mPri" data-id="'+esc(m.id)+'" aria-label="Hacer principal">★</button>':'')
      +'<button class="btn ghost" style="color:var(--bad)" data-a="mDel" data-id="'+esc(m.id)+'" aria-label="Borrar">🗑</button></div></div>';
  }).join("")+'</div>';
  return h;
}
function achicar(file){ return new Promise(function(ok,bad){
  var img=new Image(), url=URL.createObjectURL(file);
  img.onload=function(){ var max=1600, w=img.naturalWidth, h=img.naturalHeight, k=Math.min(1,max/Math.max(w,h));
    var c=document.createElement("canvas"); c.width=Math.round(w*k); c.height=Math.round(h*k); c.getContext("2d").drawImage(img,0,0,c.width,c.height);
    URL.revokeObjectURL(url); ok({data:c.toDataURL("image/jpeg",0.82).split(",")[1],mime:"image/jpeg",nombre:file.name.replace(/\.[^.]+$/,"")+".jpg"}); };
  img.onerror=function(){ URL.revokeObjectURL(url); bad(new Error("No pude leer la imagen "+file.name)); };
  img.src=url; }); }
function leerB64(file){ return new Promise(function(ok,bad){ var r=new FileReader(); r.onload=function(){ ok({data:String(r.result).split(",")[1],mime:file.type,nombre:file.name}); }; r.onerror=function(){bad(new Error("No pude leer "+file.name));}; r.readAsDataURL(file); }); }
function subirArchivos(files){
  var prog=$("#medProg"), lista=Array.prototype.slice.call(files), i=0, ok=0;
  function sig(){
    if(i>=lista.length){ prog.textContent=ok+" de "+lista.length+" subidos."; cargar(ok?"Archivos subidos":null); return; }
    var f=lista[i++]; prog.innerHTML='<span class="spinner"></span> Subiendo '+i+' de '+lista.length+': '+esc(f.name);
    var esVid=/^video\//.test(f.type);
    if(!/^(image|video)\//.test(f.type)){ toast(f.name+": no es foto ni video"); return sig(); }
    if(esVid&&f.size>25*1024*1024){ toast(f.name+": el video pesa más de 25 MB"); return sig(); }
    (esVid?leerB64(f):achicar(f)).then(function(x){ return api("subirMedia",{destino:MED_DEST,nombre:x.nombre,mime:x.mime,data:x.data}); })
      .then(function(){ ok++; sig(); }).catch(function(e){ toast(e.message); sig(); });
  }
  sig();
}
var RC=null, RCsel={};
/* ---------- Mail a tus contactos (24/11/2026) ---------- */
var DIF_DEF={asunto:"🐶 Funda para llevar a tu perro en el auto: envío gratis + un regalo",
  texto:"Te presento Los Perrines: la funda canasto para llevar a tu perro atrás sin pelos ni barro en el auto.",
  envio:"",regalo:"🎁 $3.000 de descuento extra\nRespondé este mail y te pasamos tu código.",firma:"Los Perrines"};
function difGet(){ var d={}; try{ d=JSON.parse(localStorage.getItem("lp_dif2")||"{}"); }catch(e){} Object.keys(DIF_DEF).forEach(function(k){ if(d[k]==null) d[k]=DIF_DEF[k]; }); return d; }
function difLeer(){ var d={asunto:$("#difAsunto").value,texto:$("#difTexto").value,envio:$("#difEnvio").value,regalo:$("#difRegalo").value,firma:$("#difFirma").value}; try{ localStorage.setItem("lp_dif2",JSON.stringify(d)); }catch(e){} return {asunto:d.asunto,texto:d.texto,extraEnvio:d.envio,regalo:d.regalo,firma:d.firma}; }
function bloqueDifusion(st){
  var d=difGet(), cuantos=Math.min(st.pendiente||0,st.hoy||0);
  return '<div class="block"><h3>Mail a tus contactos</h3><p class="muted small" style="margin:-4px 0 10px">Para mandarle un mail promocional a gente que te conoce. Sale desde tu Gmail, con el nombre de cada uno, los precios de la web y un link para darse de baja (a los que se dan de baja no les llega más). Google deja unos 100 mails por día: guardamos 10 para los mails de las ventas, así que se manda de a tandas.</p>'
    +'<div class="g2" style="margin-bottom:10px"><div class="kpi"><small>Por mandar</small><b>'+(st.pendiente||0)+'</b></div><div class="kpi"><small>Ya enviados</small><b>'+(st.enviado||0)+'</b><span class="k2">'+(st.baja||0)+' de baja'+(st.error?' · '+st.error+' con error':'')+'</span></div></div>'
    +'<h3 style="margin-top:6px">1. Pegá los contactos</h3><label class="f">Un mail por renglón. Si ponés el nombre al lado, el mail dice “Hola Ana”.<textarea id="difLista" rows="5" placeholder="ana@gmail.com Ana&#10;juan@hotmail.com Juan"></textarea></label>'
    +'<button class="btn ghost" data-a="difCargar">Cargar contactos</button>'+(st.pendiente?' <button class="linkb small" data-a="difVaciar" style="margin-left:8px">Borrar los pendientes</button>':'')
    +'<h3 style="margin-top:16px">2. El mail</h3>'
    +'<label class="f">Asunto<input id="difAsunto" value="'+esc(d.asunto)+'"></label>'
    +'<label class="f">Texto (va después de “Hola Ana,”)<textarea id="difTexto" rows="3">'+esc(d.texto)+'</textarea></label>'
    +'<p class="muted small" style="margin:-4px 0 10px">Abajo del texto van solos los precios de la web (cuotas y transferencia) y “Envío gratis a todo el país”.</p>'
    +'<label class="f">Debajo de “Envío gratis” (opcional, ej. Llega en 2 a 4 días hábiles)<input id="difEnvio" value="'+esc(d.envio)+'"></label>'
    +'<label class="f">Recuadro amarillo (opcional · el primer renglón va grande)<textarea id="difRegalo" rows="2">'+esc(d.regalo)+'</textarea></label>'
    +'<label class="f">Firma<textarea id="difFirma" rows="2">'+esc(d.firma)+'</textarea></label>'
    +'<button class="btn ghost" data-a="difPrueba">Mandarme una prueba</button>'
    +'<h3 style="margin-top:16px">3. Mandar</h3>'
    +(st.pendiente?(cuantos?'<label class="f" style="max-width:200px">¿A cuántos ahora?<input id="difCant" inputmode="numeric" value="'+cuantos+'"></label><button class="btn main" data-a="difEnviar">Enviar ahora</button><p class="muted small" style="margin:8px 0 0">Hoy podés mandar hasta '+st.hoy+'. Los que queden, mañana tocás de nuevo “Enviar ahora”.</p>'
      :'<p class="muted small" style="margin:0">Hoy ya no quedan mails disponibles. Volvé mañana y tocá “Enviar ahora”.</p>')
      :'<p class="muted small" style="margin:0">Primero cargá los contactos.</p>')
    +'</div>';
}
function cargarRecuperar(){ api("recuperar").then(function(r){ RC=r; render(); }).catch(function(e){ toast(e.message); }); }
function waRecuperar(x){
  var tel=String(x.cel||"").replace(/\D/g,""); if(tel.length<8) return "";
  if(!/^54/.test(tel)) tel="549"+tel;
  var nombre=(x.nombre||"").split(" ")[0];
  var txt="Hola "+nombre+"! Te escribo de Los Perrines 🐾 Vi que te quedó pendiente "+(x.items||"tu funda")+". ¿Te quedó alguna duda con las medidas o con el envío? Te ayudo a terminar la compra.";
  return "https://wa.me/"+tel+"?text="+encodeURIComponent(txt);
}
function descTxt(c){ return +c.monto>0 ? money(c.monto)+' por funda' : c.porcentaje+'% off'; }   /* código con monto fijo o con % */
/* Fecha corta para la lista (23/12 03:04). Entiende dd/mm/aaaa hh:mm y también la que Google manda en inglés ("Wed Dec 23 2026 03:04:00 GMT-0300…"). */
function fechaCorta(v){
  var t=String(v||""), m=t.match(/^(\d{1,2})\/(\d{1,2})\/\d{4}(?: (\d{1,2}:\d{2}))?/);
  if(m) return m[1]+"/"+m[2]+(m[3]?" "+m[3]:"");
  m=t.match(/^\w{3} (\w{3}) (\d{1,2}) \d{4} (\d{2}:\d{2})/);
  var i=m?"JanFebMarAprMayJunJulAugSepOctNovDec".indexOf(m[1]):-1;
  return i<0?t:m[2]+"/"+("0"+(i/3+1)).slice(-2)+" "+m[3];
}
function vRecuperar(){
  if(!RC){ cargarRecuperar(); return '<div class="ph"><div><h2>Recuperar ventas</h2></div></div><p class="muted"><span class="spinner"></span> Cargando…</p>'; }
  var st=RC.stats||{}, L=RC.lista||[], cups=RC.cupones||[];
  var h='<div class="ph"><div><h2>Recuperar ventas</h2><p class="sub">Gente que se interesó y todavía no compró: los que esperan que vuelva el stock, y los que empezaron a comprar y no terminaron (ya recibieron el recordatorio automático). Escribiles por WhatsApp o mandales un segundo mail con un beneficio.</p></div></div>'
    +'<div class="cards" style="margin-top:0"><div class="kpi"><small>Recordatorios automáticos</small><b>'+(st.recordatorios||0)+'</b></div><div class="kpi"><small>Segundos mails</small><b>'+(st.segundos||0)+'</b></div><div class="kpi ok"><small>Ventas recuperadas</small><b>'+(st.recuperadas||0)+'</b></div><div class="kpi"><small>Sin comprar ahora</small><b>'+L.length+'</b></div></div>';
  var D=S.data||{avisos:[],stock:{doble:{},individual:{}}}, hayStock=(D.stock.doble.disponible>0||D.stock.individual.disponible>0);
  h+='<div class="block"><h3>Esperan aviso de stock ('+D.avisos.length+')</h3><p class="muted small" style="margin:-4px 0 10px">Dejaron su mail en “Avisame cuando vuelva” cuando no había fundas. Les llega solo un mail con el botón “Comprar ahora” apenas la tienda esté abierta y haya fundas (al recibir la tanda, al cargar stock o al abrir la tienda; y si no, dentro de la hora). Te mando un mail cuando salen. El botón sigue por si querés mandarlo a mano.</p>'
    +(D.avisos.length?'<ul style="margin:0 0 12px;padding-left:18px">'+D.avisos.map(function(a){return '<li>'+esc(a)+'</li>';}).join("")+'</ul><button class="btn main" data-a="avisar"'+(hayStock?'':' disabled')+'>Avisarles que hay stock</button>'+(hayStock?'':'<p class="muted small" style="margin:8px 0 0">Se habilita cuando haya fundas disponibles.</p>'):'<p class="muted" style="margin:0">Nadie esperando por ahora.</p>')+'</div>';
  h+='<div class="block"><h3>Clientes sin comprar</h3>';
  if(!L.length) h+='<p class="muted" style="margin:0">No hay nadie en la lista.</p>';
  else {
    h+='<label class="check" style="margin-bottom:8px"><input type="checkbox" id="rcAll"'+(L.every(function(x){return RCsel[x.email];})?' checked':'')+'> Seleccionar todos</label><div class="tw"><table class="rct"><thead><tr><th></th><th>Cliente</th><th>Qué dejó</th><th>Origen</th><th>Fecha</th><th>Mails</th><th></th></tr></thead><tbody>'
      +L.map(function(x){ var wa=waRecuperar(x); return '<tr><td><input type="checkbox" class="rcChk" data-em="'+esc(x.email)+'"'+(RCsel[x.email]?' checked':'')+' aria-label="Elegir '+esc(x.email)+'"></td><td><b>'+esc((x.nombre+" "+x.apellido).trim()||"—")+'</b><br><small class="muted">'+esc(x.email)+(x.cel?' · '+esc(x.cel):'')+'</small></td><td>'+esc(x.items)+'</td><td>'+esc(x.origen)+'</td><td>'+esc(fechaCorta(x.fecha))+'</td><td class="rcm"><small>'+(x.recordatorio?'<span>1° mail: '+esc(fechaCorta(x.recordatorio))+'</span>':'')+(x.segundo?'<span>2° mail: '+esc(fechaCorta(x.segundo))+'</span>':'')+(!x.recordatorio&&!x.segundo?'—':'')+'</small></td><td>'+(wa?'<a class="btn ghost sm" target="_blank" rel="noopener" href="'+esc(wa)+'">WhatsApp</a>':'')+'</td></tr>'; }).join("")
      +'</tbody></table></div>';
    var activos=cups.filter(function(c){return c.activo;});
    h+='<h3 style="margin-top:16px">Segundo mail promocional</h3>'
      +'<label class="f">Asunto<input id="rcAsunto" value="¡Tenemos un regalo para vos! 🐾"></label>'
      +'<label class="f">Mensaje (escribí {nombre} y se reemplaza por el nombre de cada cliente)<textarea id="rcMsg" rows="5">Hola {nombre}, vimos que te quedó pendiente tu funda. Para que te animes, te dejamos un descuento extra pagando por transferencia. ¡Tu mascota y tu auto te lo van a agradecer!</textarea></label>'
      +'<label class="f">Código de descuento (opcional)<select id="rcCupon"><option value="">Sin código</option>'+activos.map(function(c){return '<option value="'+esc(c.codigo)+'">'+esc(c.codigo)+' · '+descTxt(c)+(c.vence?' (hasta '+esc(c.vence)+')':'')+'</option>';}).join("")+'</select></label>'
      +'<button class="btn main big" data-a="rcEnviar">Enviar a los seleccionados ('+Object.keys(RCsel).filter(function(k){return RCsel[k];}).length+')</button>';
  }
  h+='</div>';
  h+=bloqueDifusion(RC.difusion||{});
  return h;
}

/* Códigos de descuento: pantalla propia desde el 30/11/2026 (antes estaban al final de Recuperar ventas). */
function vCodigos(){
  if(!RC){ cargarRecuperar(); return '<div class="ph"><div><h2>Códigos de descuento</h2></div></div><p class="muted"><span class="spinner"></span> Cargando…</p>'; }
  var cups=RC.cupones||[];
  var h='<div class="ph"><div><h2>Códigos de descuento</h2><p class="sub">Los códigos que la gente escribe en el carrito: promos, SANLUIS, los de cada vendedor. Para mostrar uno en la web usá <button class="linkb" data-go="promo">Promo en la web</button>.</p></div></div>';
  h+='<div class="block" style="margin-top:0"><h3>Tus códigos</h3><p class="muted small" style="margin:-4px 0 10px">Se aplican pagando por transferencia, sobre el precio de transferencia. Si tildás “También con tarjeta”, valen además con tarjeta, sobre el precio con tarjeta (los de vendedores, dejalos solo para transferencia).</p>'
    +(cups.length?'<div class="tw"><table><thead><tr><th>Código</th><th>Descuento</th><th>Vale</th><th>Uso</th><th>Estado</th><th></th></tr></thead><tbody>'+cups.map(function(c){ return '<tr><td><b>'+esc(c.codigo)+'</b>'+(c.email?'<br><span class="muted small">'+esc(c.email)+(+c.comision>0?' · '+money(c.comision)+' por funda':'')+'</span>':'')+'</td><td>'+descTxt(c)+'<br><span class="muted small">'+(c.tarjeta?'Transferencia y tarjeta':'Solo transferencia')+'</span></td><td>'+(c.desde?'Desde '+esc(c.desde)+'<br>':'')+(c.vence?'Hasta '+esc(c.vence):(c.desde?'':'—'))+'</td><td>'+(c.unico?'Una vez por cliente':'Ilimitado')+'</td><td>'+(c.activo?'<span class="pill ok">Activo</span>':'<span class="pill mute">Pausado</span>')+'</td><td style="white-space:nowrap"><button class="btn ghost sm" data-a="cupToggle" data-cod="'+esc(c.codigo)+'">'+(c.activo?'Pausar':'Activar')+'</button> <button class="btn danger sm" data-a="cupDel" data-cod="'+esc(c.codigo)+'">Borrar</button></td></tr>'; }).join("")+'</tbody></table></div>':'<p class="muted">Todavía no creaste códigos.</p>')
    +'<div class="g2" style="margin-top:12px"><label class="f">Código<input id="cpCod" placeholder="Ej. VOLVE10" style="text-transform:uppercase"></label><label class="f">% de descuento<input id="cpPct" type="number" min="0" max="99" placeholder="0"></label></div>'
    +'<label class="f">o descuento fijo en $ por funda (opcional)<input id="cpMonto" inputmode="numeric" placeholder="Ej. 2000 · si lo ponés, no se usa el %"></label>'
    +'<div class="g2"><label class="f">Mail del vendedor (opcional)<input id="cpMail" type="email" inputmode="email" placeholder="Le avisamos cada venta"></label><label class="f">Su comisión por funda<input id="cpCom" inputmode="numeric" placeholder="Ej. 2000"></label></div>'
    +'<p class="muted small" style="margin:-4px 0 10px">Si ponés el mail, al vendedor le llega un aviso cada vez que se paga una compra con su código (sin datos del cliente). Para agregarle el mail a un código que ya existe, crealo de nuevo con el mismo nombre.</p>'
    +'<div class="g2"><label class="f">Empieza (opcional)<input id="cpDesde" type="date"></label><label class="f">Vence (opcional)<input id="cpVence" type="date"></label></div>'
    +'<div class="g2"><label class="check"><input type="checkbox" id="cpUnico" checked> Una vez por cliente</label><label class="check"><input type="checkbox" id="cpTarj"> También con tarjeta</label></div>'
    +'<button class="btn main" data-a="cupCrear">Crear código</button></div>';
  return h;
}
/* registro de vistas (el taller agrega las suyas) */
function pendientesPedidos(){ var P=S.data?S.data.pedidos:[]; return P.filter(function(p){return ["reserva","pagado","exportado"].indexOf(p.estado)>=0;}).length; }
vista("pedidos","Ventas","Pedidos",vPedidos,function(){ return {n:pendientesPedidos()}; });
vista("envios","Ventas","Envíos",vEnvios,function(){ var P=S.data?S.data.pedidos:[]; return {n:P.filter(function(p){return (p.estado==="pagado"&&p.entrega!=="mano")||p.estado==="exportado";}).length}; });
vista("recuperar","Ventas","Recuperar ventas",vRecuperar);
/* Promo en la web: antes estaba en Configuración; el dueño la buscaba en Ventas (24/11/2026). Mismo guardado (guardarCfg lee #cfg). */
function vPromo(d){
  var c=d.config||{}, de=cfgFecha(c.promo_desde), ha=cfgFecha(c.promo_hasta), hoy=new Date(), h0=hoy.getFullYear()+"-"+String(hoy.getMonth()+1).padStart(2,"0")+"-"+String(hoy.getDate()).padStart(2,"0");
  var ff=function(x){ return x?x.slice(8,10)+"/"+x.slice(5,7):""; }, est;
  if(!String(c.promo_texto||"").trim()) est='<div class="note">Ahora <b>no hay promo</b> cargada.</div>';
  else if(ha&&h0>ha) est='<div class="note">La promo <b>ya terminó</b> ('+ff(ha)+'). Ya no se ve en la web.</div>';
  else if(de&&h0<de) est='<div class="note ok">Promo <b>programada</b>: aparece sola el <b>'+ff(de)+' a las 00:00</b>'+(ha?' y se va sola al terminar el '+ff(ha):'')+'.</div>';
  else est='<div class="note ok"><b>Se está viendo ahora en la web</b>'+(ha?' hasta el '+ff(ha)+' inclusive':'')+'.</div>';
  return '<div class="ph"><div><h2>Promo en la web</h2><p class="sub">Una franja arriba de la web y un recuadro bajo el precio, entre las fechas que elijas. Si cargás <b>precios promo</b>, la web los cobra entre esas fechas y muestra el de siempre tachado; el día después de la fecha de fin vuelve sola a los precios de siempre.</p></div></div>'+est
    +'<form id="cfg">'+cfgGrupo(CFG_PROMO)+'</form><button class="btn main big" data-a="guardarCfg" style="margin:14px 0 20px">Guardar promo</button>'
    +((!ha||h0<=ha)&&(String(c.promo_texto||"").trim()||ha)?'<div class="block"><h3>Quitar la promo</h3><p class="muted small" style="margin:-4px 0 10px">Por si hubo un error o querés cortarla antes. Se van el cartel y los precios rebajados, y la web vuelve a los precios de siempre. El texto y los precios promo quedan guardados: para volver a prenderla, poné otra fecha en “Hasta” y guardá.</p><button class="btn ghost" data-a="promoQuitar" style="color:var(--bad)">Quitar promo ahora</button></div>':'')
    +'<p class="muted small">El código de descuento se crea aparte en <button class="linkb" data-go="codigos">Códigos de descuento</button>.</p>';
}
vista("promo","Ventas","Promo en la web",vPromo);
vista("codigos","Promos y clientes","Códigos de descuento",vCodigos);

/* ---------- eventos ---------- */
var CLICK={}, INPUT={};   // el taller registra sus manejadores acá
document.addEventListener("change",function(e){
  var t=e.target;
  if(t.id==="rcAll"){ (RC&&RC.lista||[]).forEach(function(x){ RCsel[x.email]=t.checked; }); render(); return; }
  if(t.classList&&t.classList.contains("rcChk")){ RCsel[t.dataset.em]=t.checked; render(); return; }
  if(t.id==="medFile"&&t.files.length){ subirArchivos(t.files); t.value=""; return; }
  if(t.dataset&&t.dataset.ch&&INPUT[t.dataset.ch+":change"]) INPUT[t.dataset.ch+":change"](t,e);
});
document.addEventListener("input",function(e){ var t=e.target; if(t.dataset&&t.dataset.in&&INPUT[t.dataset.in]) INPUT[t.dataset.in](t,e); });
document.addEventListener("submit",function(e){
  if(e.target.id!=="login"){ return; } e.preventDefault();
  var b=$("#loginBtn"); b.disabled=true; b.innerHTML='<span class="spinner"></span>';
  api("login",{password:$("#pw").value}).then(function(r){ S.token=r.token; sessionStorage.setItem("lp_token",r.token); S.data=null; render(); })
    .catch(function(x){ $("#lerr").textContent=x.message; b.disabled=false; b.textContent="Entrar"; });
});
window.addEventListener("hashchange",function(){ var v=location.hash.slice(1); if(v&&v!==S.view&&VIEWS[v]){ S.view=v; render(); } });
document.addEventListener("click",function(e){
  var t=e.target.closest("button,[data-a]"); if(!t||t.disabled) return;
  if(t.dataset.go){ if(t.dataset.f) S.filtro=t.dataset.f; if(t.dataset.go==="recuperar") RC=null; ir(t.dataset.go); return; }
  if(t.dataset.med){ MED_DEST=t.dataset.med; render(); return; }
  if(t.classList.contains("chip")&&t.dataset.f){ S.filtro=t.dataset.f; render(); return; }
  var a=t.dataset.a, id=t.dataset.id; if(!a) return;
  if(CLICK[a]){ CLICK[a](t,e); return; }
  if(a==="menu"){ S.menu=!S.menu; render(); }
  else if(a==="salir") salir();
  else if(a==="refrescar") cargar("Actualizado");
  else if(a==="cerrar") cerrarDlg();
  else if(a==="copiar"){ var txt=t.dataset.txt||"", listo=function(){ toast("Copiado: ya lo podés pegar"); var o=t.innerHTML; t.innerHTML="✓ Copiado"; setTimeout(function(){ if(document.body.contains(t)) t.innerHTML=o; },2000); };
    if(navigator.clipboard&&window.isSecureContext) navigator.clipboard.writeText(txt).then(listo,function(){ prompt("Copiá este texto:",txt); });
    else { var ta=document.createElement("textarea"); ta.value=txt; ta.style.position="fixed"; ta.style.opacity="0"; document.body.appendChild(ta); ta.select(); try{ document.execCommand("copy"); listo(); }catch(e){ prompt("Copiá este texto:",txt); } ta.remove(); } }
  else if(a==="tienda"){ if(t.dataset.v==="SI" && !confirm("¿Abrir la tienda al público? Cualquiera va a poder comprar.")) return; accion("guardarConfig",{valores:{tienda_abierta:t.dataset.v}},t.dataset.v==="SI"?"Tienda abierta":"Tienda cerrada",t); }
  else if(a==="pagado"){ if(confirm("¿Confirmás que recibiste el pago del pedido "+id+"? Le llega un mail al cliente.")) accion("pagado",{id:id},"Pedido marcado como pagado",t); }
  else if(a==="cancelar"){ if(confirm("¿Cancelar el pedido "+id+"? Se libera el stock.")) accion("cancelar",{id:id},"Pedido cancelado",t); }
  else if(a==="reenviar") accion("reenviar",{id:id},"Mail reenviado",t);
  else if(a==="entregadoEnvio"){ if(confirm("¿Al cliente ya le llegó el pedido "+id+"? Le mandamos un mail de gracias pidiéndole una foto de su mascota con la funda.")) accion("entregado",{ids:[id]},null,t).then(function(r){ if(r) toast(r.errores&&r.errores.length?r.errores[0].error||"No se pudo":"Listo: pedido entregado"); }); }
  else if(a==="entregadoMano"){ if(confirm("¿Ya le entregaste el pedido "+id+"? A los 2 días le mandamos un mail pidiéndole una foto de su mascota con la funda.")) accion("entregado",{ids:[id]},null,t).then(function(r){ if(r) toast(r.errores&&r.errores.length?r.errores[0].error||"No se pudo":"Listo: pedido entregado"); }); }
  else if(a==="despachar"){ var v=($("#tr-"+CSS.escape(id))||{}).value||""; if(!v.trim()){ toast("Poné el número de seguimiento."); return; } accion("despachar",{id:id,tracking:v},"Despachado: le avisamos al cliente",t); }
  else if(a==="mov"){
    var tipo=$("#mvTipo").value, cant=parseInt($("#mvCant").value,10), mot=$("#mvMot").value.trim();
    if(!(cant>0)){ toast("Poné una cantidad mayor a cero."); return; } if(!mot){ toast("Escribí el motivo."); return; }
    accion("movimiento",{producto:$("#mvProd").value,tipo:tipo==="ingreso"?"ingreso":"ajuste",cantidad:tipo==="ajuste-"?-cant:cant,motivo:mot},"Movimiento guardado",t);
  }
  else if(a==="avisar") accion("avisar",{},null,t).then(function(r){ if(r) toast("Avisos enviados: "+r.avisados+(r.faltan?". Faltan "+r.faltan+" por el límite diario de mails: probá mañana.":""),6000); });
  else if(a==="mOrd") accion("ordenMedia",{id:id,dir:t.dataset.dir},null,t);
  else if(a==="mOrdIni"){ MED_ORD={dest:MED_DEST,ids:[]}; render(); }
  else if(a==="mOrdNo"){ MED_ORD=null; render(); }
  else if(a==="mOrdCero"){ MED_ORD.ids=[]; render(); }
  else if(a==="mOrdTap"){ var k=MED_ORD.ids.indexOf(id); if(k>=0) MED_ORD.ids.splice(k,1); else MED_ORD.ids.push(id); render(); }
  else if(a==="mOrdOk"){ var ids=MED_ORD.ids.slice(); accion("ordenMediaLista",{destino:MED_DEST,ids:ids},"Orden guardado",t).then(function(r){ if(r) MED_ORD=null; render(); }); }
  else if(a==="mPri") accion("principalMedia",{id:id},"Foto principal actualizada",t);
  else if(a==="mYt"){ var u=prompt("Pegá el link del video de YouTube (subilo como «No listado»):"); if(u&&u.trim()) accion("linkMedia",{destino:MED_DEST,url:u.trim()},"Video agregado",t); }
  else if(a==="mDel"){ if(confirm("¿Borrar este archivo de la web? (Si es un video de YouTube, sigue en tu canal.)")) accion("borrarMedia",{id:id},"Archivo borrado",t); }
  else if(a==="rcEnviar"){
    var ems=Object.keys(RCsel).filter(function(k){return RCsel[k];});
    if(!ems.length){ toast("Elegí al menos un cliente."); return; }
    if(!confirm("¿Enviar el mail a "+ems.length+" cliente"+(ems.length>1?"s":"")+"?")) return;
    t.disabled=true; api("enviarSegundo",{emails:ems,asunto:$("#rcAsunto").value,mensaje:$("#rcMsg").value,cupon:$("#rcCupon").value}).then(function(r){ toast("Mails enviados: "+r.enviados); RCsel={}; cargarRecuperar(); }).catch(function(e){ toast(e.message); t.disabled=false; });
  }
  else if(a==="difCargar"){ difLeer(); var tx=$("#difLista").value; if(!tx.trim()){ toast("Pegá al menos un mail."); return; }
    t.disabled=true; api("difusionCargar",{texto:tx}).then(function(r){ toast("Cargados: "+r.agregados+(r.repetidos?" · ya estaban: "+r.repetidos:"")+(r.bajas?" · dados de baja: "+r.bajas:"")+(r.invalidos?" · sin mail válido: "+r.invalidos:""),7000); RC.difusion=r.estado; render(); }).catch(function(e){ toast(e.message); t.disabled=false; }); }
  else if(a==="difPrueba"){ var dp=difLeer(); t.disabled=true; api("difusionPrueba",dp).then(function(r){ toast("Te mandé la prueba a "+r.a+". Fijate cómo se ve en el celular.",6000); t.disabled=false; }).catch(function(e){ toast(e.message); t.disabled=false; }); }
  else if(a==="difEnviar"){ var de=difLeer(), nn=parseInt($("#difCant").value,10)||0; if(nn<1){ toast("Poné a cuántos."); return; }
    if(!confirm("¿Mandar el mail a "+nn+" contactos? ¿Ya te mandaste la prueba y la revisaste?")) return;
    de.cantidad=nn; t.disabled=true; t.textContent="Enviando… (puede tardar un minuto)"; api("difusionEnviar",de).then(function(r){ toast("Enviados: "+r.enviados+(r.bajas?" · de baja: "+r.bajas:"")+(r.errores?" · con error: "+r.errores:"")+". Quedan "+r.estado.pendiente+".",8000); RC.difusion=r.estado; render(); }).catch(function(e){ toast(e.message,7000); t.disabled=false; t.textContent="Enviar ahora"; }); }
  else if(a==="difVaciar"){ if(!confirm("¿Borrar los contactos que todavía no recibieron el mail? (los ya enviados quedan anotados para no repetirles)")) return;
    api("difusionVaciar",{}).then(function(r){ toast("Borrados: "+r.borrados); RC.difusion=r.estado; render(); }).catch(function(e){ toast(e.message); }); }
  else if(a==="cupCrear"){ var cod=$("#cpCod").value.trim(); if(!cod){ toast("Poné el código."); return; }
    t.disabled=true; api("guardarCupon",{codigo:cod,porcentaje:$("#cpPct").value,monto:nm($("#cpMonto").value),email:$("#cpMail").value.trim(),comision:nm($("#cpCom").value),vence:$("#cpVence").value,desde:$("#cpDesde").value,unico:$("#cpUnico").checked,tarjeta:$("#cpTarj").checked}).then(function(){ toast("Código creado"); cargarRecuperar(); }).catch(function(e){ toast(e.message); t.disabled=false; }); }
  else if(a==="cupToggle"){ var c0=(RC.cupones||[]).filter(function(x){return x.codigo===t.dataset.cod;})[0]; if(!c0) return;
    var vv=c0.vence?c0.vence.split("/").reverse().join("-"):"", dd=c0.desde?c0.desde.split("/").reverse().join("-"):""; api("guardarCupon",{codigo:c0.codigo,porcentaje:c0.porcentaje,monto:c0.monto,email:c0.email,comision:c0.comision,vence:vv,desde:dd,unico:c0.unico,tarjeta:c0.tarjeta,activo:!c0.activo}).then(function(){ cargarRecuperar(); }).catch(function(e){ toast(e.message); }); }
  else if(a==="cupDel"){ if(confirm("¿Borrar el código "+t.dataset.cod+"?")) api("borrarCupon",{codigo:t.dataset.cod}).then(function(){ cargarRecuperar(); }).catch(function(e){ toast(e.message); }); }
  else if(a==="ceroAbrir"){ t.disabled=true; api("ceroPreview").then(function(p){ t.disabled=false; dlgCero(p); }).catch(function(e){ toast(/desconocida/i.test(e.message)?"Primero pegá el Codigo.gs nuevo en Apps Script.":e.message,6000); t.disabled=false; }); }
  else if(a==="ceroOk"){
    if(($("#ceroConf").value||"").trim()!=="BORRAR"){ toast("Escribí BORRAR en mayúsculas para confirmar."); return; }
    var st={}; $$("[data-cero-stock]").forEach(function(i){ st[i.dataset.ceroStock]=i.value.trim(); });
    t.disabled=true; t.innerHTML='<span class="spinner"></span>';
    api("dejarEnCero",{confirmar:"BORRAR",avisos:!!($("#ceroAvisos")||{}).checked,cupones:!!($("#ceroCupones")||{}).checked,stock:st}).then(function(r){
      dlg('<div class="row"><h3>Listo: arrancás de cero 🎉</h3><button class="x" data-a="cerrar" aria-label="Cerrar">×</button></div>'
        +'<ul style="margin:0 0 12px;padding-left:18px"><li>'+r.pedidos+' pedidos y '+r.carritos+' carritos de prueba borrados.</li>'
        +(r.avisos?'<li>'+r.avisos+' avisos de stock borrados.</li>':'')+(r.cupones?'<li>'+r.cupones+' códigos de descuento borrados.</li>':'')
        +r.ajustes.map(function(x){ return '<li>Stock de '+esc(x.producto==="individual"?"la individual":"la doble")+': queda en '+x.queda+' ('+(x.cantidad>0?'+':'')+x.cantidad+' por el conteo).</li>'; }).join("")+'</ul>'
        +(r.respaldo?'<p class="muted small" style="margin:0 0 12px">La copia de respaldo quedó en tu Drive: <a href="'+esc(r.respaldo)+'" target="_blank" rel="noopener">abrir respaldo</a>.</p>':'')
        +'<div class="acts"><button class="btn main" data-a="cerrar">Cerrar</button></div>');
      cargar();
    }).catch(function(e){ toast(e.message,6000); t.disabled=false; t.textContent="Borrar datos de prueba"; });
  }
  else if(a==="sisBuscar"){ sisBuscar(t); }
  else if(a==="sisActualizar"){ sisActualizar(t); }
  else if(a==="probarMeta"){ t.disabled=true; api("probarMeta").then(function(r){ toast("Listo: fijate en Probar eventos de Meta (código "+r.codigo+"). Tiene que aparecer una Compra de $1.",7000); cargar(); }).catch(function(e){ toast(e.message,8000); t.disabled=false; }); }
  else if(a==="promoQuitar"){   // "Hasta" = ayer: así se van juntos el cartel y los precios rebajados (31/12/2026, pedido del dueño)
    if(!confirm("¿Quitar la promo de la web ahora?\n\nLa web vuelve a los precios de siempre.")) return;
    var ay=new Date(); ay.setDate(ay.getDate()-1);
    accion("guardarConfig",{valores:{promo_hasta:ay.getFullYear()+"-"+String(ay.getMonth()+1).padStart(2,"0")+"-"+String(ay.getDate()).padStart(2,"0")}},"Promo quitada: la web vuelve a los precios de siempre",t);
  }
  else if(a==="guardarCfg"){ var vals={}; new FormData($("#cfg")).forEach(function(v,k){vals[k]=v;});
    if(vals.whatsapp!=null&&String(vals.whatsapp).trim()){ var w=waNorm(vals.whatsapp); if(!/^549\d{10}$/.test(w)){ toast("Revisá el WhatsApp: tiene que tener característica y número, por ejemplo 2664669910.",6000); return; } vals.whatsapp=w; }
    accion("guardarConfig",{valores:vals},"Configuración guardada",t); }
  else if(a==="exportar"){
    accion("exportar",{},null,t).then(function(r){ if(!r) return;
      dlg('<div class="row"><h3>Planilla lista</h3><button class="x" data-a="cerrar" aria-label="Cerrar">×</button></div>'
        +'<p class="muted" style="margin:0 0 12px">'+r.cantidad+' envíos ('+r.domicilio+' a domicilio, '+r.sucursal+' a sucursal). Descargala y subila en andreani.com.</p>'
        +'<a class="btn main big" style="display:flex" href="'+esc(r.url)+'" target="_blank" rel="noopener">Descargar Excel</a>'
        +'<p class="muted small" style="margin:12px 0 0">También queda guardada en tu Drive, en la carpeta "Los Perrines - Envíos Andreani".</p>'); });
  }
});
$("#dlg").addEventListener("click",function(e){ if(e.target===this) this.close(); });
document.addEventListener("keydown",function(e){ if(e.key==="Escape"&&S.menu){ S.menu=false; render(); } });

/* lo que usa admin-taller.js */
return {inicioArriba:inicioArriba,inicioAbajo:inicioAbajo,S:S,api:api,cargar:cargar,cargarTaller:cargarTaller,accion:accion,render:render,refrescar:refrescar,dlg:dlg,cerrarDlg:cerrarDlg,toast:toast,ir:ir,vista:vista,
  CLICK:CLICK,INPUT:INPUT,money:money,q:q,qi:qi,esc:esc,$:$,$$:$$,nd:nd,nm:nm,
  arrancar:function(){
    vista("stock","Tienda","Stock de fundas",vStock);
    vista("fotos","Tienda","Fotos y videos",vFotos);
    vista("config","Tienda","Configuración",vConfig);
    render();
  }};
})();
