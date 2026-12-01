const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('file://'+__dirname+'/capas3.html'); await p.waitForTimeout(1500);
const dur=await p.evaluate(()=>window.DUR), FPS=30, N=Math.round(dur*FPS); const t0=Date.now();
for(let i=0;i<N;i++){ await p.evaluate(t=>frame(t),i/FPS); await p.screenshot({path:__dirname+'/fr3/f'+String(i).padStart(4,'0')+'.jpg',type:'jpeg',quality:92}); if(i%90==0) console.log(i,'/',N, ((Date.now()-t0)/1000|0)+'s'); }
await b.close(); console.log('listo');})();
