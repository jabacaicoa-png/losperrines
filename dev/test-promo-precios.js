// Precios de promo con tachado entre fechas (14/12/2026): node dev/test-promo-precios.js
process.env.TZ='America/Argentina/Buenos_Aires';
const {makeEnv}=require('./gas-emu'); const assert=require('assert');
const env=makeEnv({file:require('path').join(__dirname,'..','Codigo.gs')}); env.ctx.instalar(); require('./seed-store.js')(env);
const tok=env.token, P=b=>{const r=env.post(b); if(!r.ok) throw new Error(b.accion+': '+r.error); return r;};
const f=d=>{const x=new Date(Date.now()+d*864e5); return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');};
const cfgPromo=(de,ha)=>P({accion:'guardarConfig',token:tok,valores:{promo_texto:'Promo de diciembre',promo_desde:de,promo_hasta:ha,
  promo_precio_tarjeta:'77700',promo_precio_transferencia:'69900',promo_precio2_tarjeta:'56700',promo_precio2_transferencia:'50900'}});
const pub=()=>env.post({accion:'config'}), prod=id=>pub().productos.find(p=>p.id===id);
const datos={nombre:'Ana',apellido:'P',dni:'30111222',email:'ana@x.com',cel_cod:'266',cel_num:'4111111',cp:'5700',prov_loc_cp:'SAN LUIS / SAN LUIS / 5700',entrega:'sucursal',sucursal:'San Luis Centro'};
// vigente
cfgPromo(f(-1),f(1));
let d=prod('doble'), i=prod('individual');
assert.equal(d.precio_tarjeta,77700); assert.equal(d.antes_tarjeta,95000); assert.equal(d.precio_transferencia,69900); assert.equal(d.antes_transferencia,85500);
assert.equal(i.precio_tarjeta,56700); assert.equal(i.antes_transferencia,58500);
assert.equal(pub().precio_tarjeta,77700,'precio general de la web');
const o=P(Object.assign({accion:'pedido',items:[{producto:'doble',cantidad:1},{producto:'individual',cantidad:1}]},datos));
assert.equal(o.total,69900+50900,'el pedido cobra el precio promo');
// antes de empezar: precios de siempre
cfgPromo(f(2),f(5)); d=prod('doble'); assert.equal(d.precio_tarjeta,95000); assert(!d.antes_tarjeta);
// ya terminó: precios de siempre
cfgPromo(f(-5),f(-1)); d=prod('doble'); assert.equal(d.precio_transferencia,85500); assert(!d.antes_transferencia);
// sin fecha de fin: no se aplica nunca
cfgPromo(f(-1),''); d=prod('doble'); assert.equal(d.precio_tarjeta,95000);
// precio promo más alto que el de siempre: se ignora
P({accion:'guardarConfig',token:tok,valores:{promo_desde:f(-1),promo_hasta:f(1),promo_precio_tarjeta:'99000',promo_precio_transferencia:''}});
d=prod('doble'); assert.equal(d.precio_tarjeta,95000); assert.equal(d.precio_transferencia,85500);
console.log('PROMO PRECIOS OK');
