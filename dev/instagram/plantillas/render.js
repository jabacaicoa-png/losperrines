// Uso: node render.js <plantilla.html> <salida.jpg>
// La carpeta de la plantilla tiene que tener foto.jpg (foto real) y logo.png (el del repo).
// Tamaño según la plantilla: estado/historia 1080x1920, post 1080x1350, mkp 1080x1080.
const {chromium}=require('playwright'), path=require('path');
const [,, html, out]=process.argv; const tam={estado:1920,historia:1920,post:1350,mkp:1080}[path.basename(html,'.html')]||1920;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:tam}});
await p.goto('file://'+path.resolve(html));await p.waitForTimeout(800);
await p.screenshot({path:out,type:'jpeg',quality:92});await b.close();console.log('listo',out);})();
