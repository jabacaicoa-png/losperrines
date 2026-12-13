// Ordenar todas las fotos de una vez (13/12/2026): node dev/test-orden-fotos.js
const {makeEnv}=require('./gas-emu'); const assert=require('assert');
const env=makeEnv({file:require('path').join(__dirname,'..','Codigo.gs')});
env.ctx.instalar(); require('./seed-store')(env);
const A=(a,d)=>env.post(Object.assign({accion:a,token:env.token},d||{}));
const vids=['AAAAAAAAAA1','BBBBBBBBBB2','CCCCCCCCCC3','DDDDDDDDDD4'];
const ids=vids.map(v=>{const r=A('linkMedia',{destino:'doble',url:'https://youtu.be/'+v}); assert(r.ok,r.error); return r.id;});
const orden=()=>env.post({accion:'config'}).media.filter(x=>x.destino==='doble').map(x=>x.drive);
assert.deepStrictEqual(orden(),vids);
assert(A('ordenMediaLista',{destino:'doble',ids:[ids[2],ids[0]]}).ok);              // 3,1 primero; 2 y 4 al final como estaban
assert.deepStrictEqual(orden(),[vids[2],vids[0],vids[1],vids[3]]);
assert(A('ordenMediaLista',{destino:'doble',ids:[ids[3],ids[2],ids[1],ids[0]]}).ok); // todas al revés
assert.deepStrictEqual(orden(),[vids[3],vids[2],vids[1],vids[0]]);
assert(A('ordenMediaLista',{destino:'portada',ids:[ids[0]]}).ok);                   // otro destino: no toca estas
assert.deepStrictEqual(orden(),[vids[3],vids[2],vids[1],vids[0]]);
assert(A('ordenMedia',{id:ids[0],dir:-1}).ok);                                      // las flechas siguen andando
assert.deepStrictEqual(orden(),[vids[3],vids[2],vids[0],vids[1]]);
console.log('ORDEN FOTOS OK');
