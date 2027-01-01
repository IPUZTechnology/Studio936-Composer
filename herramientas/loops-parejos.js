// Mide en silencio cada sonido de los loops del estudio y escribe en js/loops.js cuánto hay que subirlo o bajarlo para que queden parejos. Correrla al cambiar un sonido: node herramientas/loops-parejos.js
require('../pruebas/pantalla/correr.js')(`{await g.goto(U);await g.waitForTimeout(1000);
const r=await g.evaluate(async()=>{const L=Studio936Loops,M=Studio936Sintetizador,out={};for(const id of Object.keys(L.PROPIOS)){const x=L.sonido(id);if(x)out[id]=Math.round((await M.parejo({...x,par:1})).par*1000)/1000}return out});
const fs=require('fs'),f=__dirname+'/../../js/loops.js',s=fs.readFileSync(f,'utf8');fs.writeFileSync(f,s.replace(/const PAR = \\{[^}]*\\};/,'const PAR = '+JSON.stringify(r).replace(/"/g,'').replace(/:/g,': ').replace(/,/g,', ').replace('{','{ ').replace('}',' }')+';'));console.log(r)}
`, false);
