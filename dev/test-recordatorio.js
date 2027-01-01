// Mail de carrito sin terminar: precio en pesos, con la promo vigente y sin "% off" (01/01/2027): node dev/test-recordatorio.js
process.env.TZ='America/Argentina/Buenos_Aires';
const {makeEnv}=require('./gas-emu'); const assert=require('assert');
const env=makeEnv({file:require('path').join(__dirname,'..','Codigo.gs')}); env.ctx.instalar(); require('./seed-store.js')(env);
const P=b=>{const r=env.post(b); if(!r.ok) throw new Error(b.accion+': '+r.error); return r;};
const txt=it=>env.ctx.textoPrecioCarrito(JSON.stringify(it),env.ctx.cfg()).replace(/<[^>]+>/g,'');
let h=txt([{producto:'doble',cantidad:1}]); assert(/\$85\.500 por transferencia/.test(h)&&/3 cuotas sin interés de \$31\.667/.test(h),h);
P({accion:'guardarConfig',token:env.token,valores:{promo_texto:'x',promo_desde:'2020-01-01',promo_hasta:'2099-01-01',promo_precio_tarjeta:'75000',promo_precio_transferencia:'69900'}});
h=txt([{producto:'doble',cantidad:1}]); assert(/\$69\.900 por transferencia/.test(h)&&/\$25\.000/.test(h),h);
h=txt([{producto:'doble',cantidad:1},{producto:'individual',cantidad:2}]); assert(/\$186\.900 por transferencia/.test(h),h);
assert(/envío gratis/.test(txt([]))&&!/NaN|\$0/.test(txt([])));
// el mail de verdad
env.ctx.agregar('Carritos',{email:'sin@nombre.com',fecha:new Date(Date.now()-5*36e5),actualizado:new Date(Date.now()-5*36e5),items:JSON.stringify([{producto:'doble',cantidad:1}]),estado:'abierto',origen:'carrito'});
const n=env.mails.length; env.ctx.enviarRecordatorios(); const m=env.mails[n];
assert(m,'salió el mail'); assert(/¿Seguimos\?/.test(m.htmlBody)); assert(/\$69\.900 por transferencia/.test(m.htmlBody)); assert(!/% ?off/i.test(m.htmlBody));
env.ctx.enviarRecordatorios(); assert.equal(env.mails.length,n+1,'no se repite');
console.log('RECORDATORIO OK');
