// En la práctica, Ver, Oír, Compases, el instrumento y el estilo nunca quedan abiertos a la vez.
require('./correr.js')(`await g.setViewportSize({width:1864,height:984});await g.goto(U);await g.waitForTimeout(2500);const pill=g.locator('.s936pr-pill');if(await pill.getAttribute('aria-expanded')==='true')await pill.click();
const ver=g.locator('.s936pr-bt').filter({hasText:'Ver'}),oir=g.locator('.s936pr-bt').filter({hasText:'Oír'}),com=g.locator('.s936pr-cual');await g.locator('.s936pr .s936sc-chip button').first().click();await g.waitForTimeout(700);
const abiertos=()=>g.evaluate(()=>[...document.querySelectorAll('.s936pr-bt[aria-expanded=true]')].map(b=>b.textContent.replace(/[^A-Za-zÍí0-9 ]/g,'')).concat(document.querySelector('.es-win')?'ventana':[]));
const unir=async(n,espera)=>{await g.waitForTimeout(650);const a=await abiertos();ok(n,a.length===espera.length&&a.every((x,i)=>x.startsWith(espera[i])),a)};
await unir('una parte abre sus compases',['Compases']);await oir.click();await unir('Oír recoge los compases',['Oír']);await g.screenshot({path:__dirname+'/fotos/up1.png',animations:'disabled'});
await ver.click();await unir('Ver cierra Oír',['Ver']);await com.click();await unir('Compases cierra Ver',['Compases']);await g.screenshot({path:__dirname+'/fotos/up2.png',animations:'disabled'});
await com.click();await unir('Compases se suelta solo',[]);await oir.click();await unir('Oír abre solo',['Oír']);await oir.click();await unir('Oír se suelta',[]);
await com.focus();await g.keyboard.press('Enter');await oir.focus();await g.keyboard.press('Enter');await unir('con el teclado, igual',['Oír']);await com.focus();await g.keyboard.press('Enter');await unir('y de vuelta',['Compases']);
await oir.click();await g.locator('.is-style button').first().click();await unir('el estilo cierra Oír',['ventana']);`,true)
