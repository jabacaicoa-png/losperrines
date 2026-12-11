const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
for(const p of [1,2,3,4,5]){const pg=await b.newPage({viewport:{width:1080,height:1080}});
await pg.goto('file://'+__dirname+'/inst3.html?limpio=1&p='+p); await pg.waitForFunction(()=>window.LISTO,{timeout:30000});
await pg.waitForTimeout(400); await pg.screenshot({path:__dirname+'/limpio'+p+'.png'}); await pg.close();}
await b.close();})();
