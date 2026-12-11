const {chromium}=require('playwright'); const fs=require('fs');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1080,height:1920}}); p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('file://'+__dirname+'/vid.html'); await p.waitForFunction(()=>window.LISTO,{timeout:60000});
const solo=process.argv[2]; const FPS=30, dur=await p.evaluate(()=>DUR);
if(solo){ for(const t of solo.split(',')){ await p.evaluate(x=>frame(+x),t); await p.screenshot({path:__dirname+'/t'+t+'.jpg',type:'jpeg',quality:85}); } await b.close(); return; }
fs.mkdirSync(__dirname+'/fr',{recursive:true}); const N=Math.round(dur*FPS), t0=Date.now();
for(let i=0;i<N;i++){ await p.evaluate(t=>frame(t),i/FPS); await p.screenshot({path:__dirname+'/fr/f'+String(i).padStart(4,'0')+'.jpg',type:'jpeg',quality:90}); if(i%60==0) console.log(i,'/',N,((Date.now()-t0)/1000|0)+'s'); }
await b.close(); console.log('listo');})();
