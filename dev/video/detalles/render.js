const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('file://'+__dirname+'/detalles.html'); await p.waitForFunction(()=>window.LISTO); await p.waitForTimeout(500);
const N=Math.round((await p.evaluate(()=>DUR))*30);
for(let i=0;i<N;i++){ await p.evaluate(t=>frame(t),i/30); await p.screenshot({path:__dirname+'/fr/f'+String(i).padStart(4,'0')+'.jpg',type:'jpeg',quality:90}); }
await b.close(); console.log('cuadros',N);})();
