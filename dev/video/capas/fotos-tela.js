const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1080,height:1080}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
for(const i of [1,2,3]){await p.goto('file://'+__dirname+'/fotos.html?img='+i);await p.waitForTimeout(1200);await p.screenshot({path:__dirname+'/tela-'+i+'.png'});}
console.log(errs);await b.close();})();
