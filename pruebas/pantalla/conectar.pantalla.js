// node pruebas/pantalla/conectar.pantalla.js — «Conectar mi equipo» con un Flow 8 de mentira: reconocer, probar, medir y grabar voz y guitarra a la vez.
require('./correr.js')(`g.setDefaultTimeout(60000);g.on('console',m=>{if(/Track Recorder|Pistas|Conectar|rror/.test(m.text()))console.log('CON',m.text().slice(0,200))});await g.goto(U);await g.waitForTimeout(1500);
await g.exposeFunction('__foto',(n)=>g.screenshot({path:__dirname+'/fotos/conectar'+n+'.png'}));const r=await g.evaluate(${JSON.stringify('(' + require('./conectar-caso.js') + ')()')});
require(__dirname+'/conectar-juicio.js')(r,ok);`);
