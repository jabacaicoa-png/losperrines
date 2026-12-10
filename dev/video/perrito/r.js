const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();
for(const v of ['ini','fin']){const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('file://'+__dirname+'/c.html?v='+v);await p.waitForTimeout(700);await p.screenshot({path:__dirname+'/'+v+'.png'});await p.close();}
await b.close();})();
