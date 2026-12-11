const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
for(const p of (process.argv[2]||'1,2').split(',')){const pg=await b.newPage({viewport:{width:1080,height:1080}});
pg.on('console',m=>console.log('LOG',m.text())); pg.on('pageerror',e=>console.log('ERR',e.message));
await pg.goto('file://'+__dirname+'/inst3.html?p='+p); await pg.waitForFunction(()=>window.LISTO,{timeout:30000}).catch(e=>console.log('timeout'));
await pg.waitForTimeout(500); await pg.screenshot({path:__dirname+'/p3_'+p+'.png'}); await pg.close();}
await b.close();})();
