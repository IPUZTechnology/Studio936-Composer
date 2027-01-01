// node pruebas/pantalla/grabar.pantalla.js — el ● de los canales con un micrófono falso que toca a tiempo: sonido completo, sin retraso, de una parte a otra y con tomas viejas.
require('./correr.js')(`g.setDefaultTimeout(60000);g.on('console',m=>{if(/Track Recorder|Pistas|rror/.test(m.text()))console.log('CON',m.text().slice(0,200))});await g.goto(U);await g.waitForTimeout(1500);
await g.exposeFunction('__foto',(n)=>g.screenshot({path:__dirname+'/fotos/'+n+'.png'}));const r=await g.evaluate(${JSON.stringify('(' + require('./grabar-caso.js') + ')()')});
require(__dirname+'/grabar-juicio.js')(r,ok);`);
