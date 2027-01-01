// node pruebas/pantalla/recorrido.pantalla.js — como un cliente nuevo, sin cuenta: del video de entrada a «Enviar a revisión», en portátil, iPad y celular. W=1366 H=768 para un solo tamaño. SITIO=https://… para recorrer la página ya publicada. Nada fuera de la pantalla, nada montado.
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),p=require('path');const SIZES=[[1366,768],[1194,834],[834,1194],[390,844]];if(!process.env.W){const{spawn}=require('child_process');let bad=0,left=SIZES.length;for(const[w,h]of SIZES){let t='';const k=spawn(process.execPath,[__filename],{env:{...process.env,W:w,H:h}});k.stdout.on('data',d=>t+=d);k.stderr.on('data',d=>t+=d);k.on('exit',c=>{if(c)bad++;console.log('== '+w+' × '+h+'\n'+t);if(!--left){console.log(bad?'FALLAS '+bad:'TODO BIEN');process.exit(bad?1:0)}})}return}
const R=p.join(__dirname,'..','..'),w=+process.env.W,h=+process.env.H,OUT=p.join(__dirname,'fotos','recorrido-'+w);let malo=0;fs.mkdirSync(OUT,{recursive:true});
const mime={'.mjs':'text/javascript','.wasm':'application/wasm','.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.mp4':'video/mp4','.webp':'image/webp'};
const s=http.createServer((q,r)=>{const f=p.join(R,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':mime[p.extname(f)]||'x'});if(e)console.log('404',q.url);r.end(d)})}).listen(0,async()=>{
const SITIO=process.env.SITIO,AQUI=SITIO||'http://localhost:'+s.address().port+'/';const b=await chromium.launch({...(SITIO&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{}),args:['--autoplay-policy=no-user-gesture-required','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']}),c=await b.newContext({viewport:{width:w,height:h},hasTouch:w<1300,permissions:['microphone']}),g=await c.newPage();g.setDefaultTimeout(6000);
g.on('pageerror',e=>(malo++,console.log('FALLA',e.message,(e.stack||'').split('\n')[1])));g.on('console',m=>m.type()==='error'&&!/ERR_FAILED|401|404/.test(m.text())&&console.log('CON',m.text().slice(0,200)));
if(SITIO)g.on('response',r=>r.status()>=400&&r.status()!==401&&(malo++,console.log('FALLA',r.status(),r.url().slice(0,140))));else await c.route(u=>u.hostname!=='localhost',r=>/workers\.dev/.test(r.request().url())?r.fulfill({status:401,json:{error:'sin_sesion'},headers:{'access-control-allow-origin':'http://localhost:'+s.address().port,'access-control-allow-credentials':'true','access-control-allow-headers':'content-type'}}):r.abort());
const wait=t=>g.waitForTimeout(t);let n=0;
const mira=()=>g.evaluate(()=>{const W=innerWidth,out=[];const vis=e=>{const r=e.getBoundingClientRect();if(r.width<4||r.height<4)return null;const x=Math.min(Math.max(r.left+r.width/2,1),W-1),y=r.top+r.height/2;if(y<0||y>innerHeight)return null;const t=document.elementFromPoint(x,y);return t&&(e.contains(t)||t.contains(e))?r:null};
 const scr=e=>{for(let q=e.parentElement;q;q=q.parentElement){const o=getComputedStyle(q).overflowX;if((o==='auto'||o==='scroll')&&q.scrollWidth>q.clientWidth+2)return true}return false};
 for(const e of document.querySelectorAll('button,input,select,a,[role=button],h1,h2,h3,strong,label')){const r=vis(e);if(!r)continue;if((r.right>W+3||r.left<-3)&&!scr(e))out.push('FUERA '+(e.innerText||e.getAttribute('aria-label')||e.id||e.className+'').trim().slice(0,30)+' '+Math.round(r.left)+'-'+Math.round(r.right));
  if(e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+3&&getComputedStyle(e).overflow!=='visible')out.push('CORTA '+(e.innerText||e.id).trim().slice(0,30)+' '+e.scrollWidth+'>'+e.clientWidth)}
 const caja=e=>{const r=document.createRange();r.selectNodeContents(e);return r.getBoundingClientRect()},junto=(l,t)=>l.forEach((a,i)=>l.slice(i+1).forEach(b=>{const x=Math.min(a[1].right,b[1].right)-Math.max(a[1].left,b[1].left),y=Math.min(a[1].bottom,b[1].bottom)-Math.max(a[1].top,b[1].top);if(x>3&&y>3)out.push('MONTADO '+t+': '+a[0]+' y '+b[0])}));
 const letras=q=>[...document.querySelectorAll(q)].filter(e=>vis(e)).map(e=>[e.textContent.trim().slice(0,20),caja(e)]);junto(letras('.ct-insts b'),'instrumentos');junto(letras('.crt-knob b,.crt-knob small,.crt-left .crt-group>b'),'perillas');junto([...document.querySelectorAll('.cb-who:not(.is-seat) b')].map(e=>[e.textContent,e.getBoundingClientRect()]),'nombres de músicos');junto(letras('.l-body>.l-top .l-back,.l-body>.l-top .l-add'),'botones');
 const T=document.querySelector('header .tempo-zone')?.getBoundingClientRect(),H=document.querySelector('header')?.getBoundingClientRect();if(T&&H&&T.width&&T.right>H.right+1)out.push('FUERA el tempo '+Math.round(T.right)+'>'+Math.round(H.right));
 if(document.documentElement.scrollWidth>W+2)out.push('PAGINA ANCHA '+document.documentElement.scrollWidth);return [...new Set(out)].slice(0,12)});
const paso=async(t,f)=>{const k=String(++n).padStart(2,'0')+'-'+t;try{if(f)await f();await wait(500);await g.screenshot({path:OUT+'/'+k+'.png'});const m=await mira();if(m.length)malo++;console.log((m.length?'FALLA ':'BIEN  ')+k,m.join(' | '))}catch(e){malo++;console.log('FALLA',k,e.message.split('\n').slice(0,3).join(' '));await g.screenshot({path:OUT+'/'+k+'-falla.png'}).catch(()=>{})}};
const js=(t)=>g.evaluate(t);
await g.goto(AQUI,{waitUntil:'commit'});
await paso('llegada',()=>wait(1500));await paso('que-hacemos',async()=>{await g.locator('.s936in').getByRole('button',{name:'Saltar'}).click({timeout:1500}).catch(()=>{});await g.getByRole('heading',{name:'¿Qué hacemos hoy?'}).waitFor()});
await paso('ritmos',()=>g.locator('.em').getByRole('button',{name:/^Con un ritmo/}).click());
await paso('cancion-nueva',async()=>{await g.locator('.em').getByRole('button',{name:/^Cumbia/}).click();await g.locator('.em').getByRole('button',{name:'Empezar la canción'}).click();await g.locator('.em').waitFor({state:'detached'});await wait(1500)});
await paso('tocando',async()=>{await g.evaluate(()=>{Studio936AppBridge.playFullSong()});await wait(2500)});await js('Studio936Library.motor.studioQuiet()');
await paso('practica',()=>js('Studio936Practica.open()'));await js('Studio936Practica.close()');
await paso('daw',async()=>{await js("s936Canales.open?.()").catch(()=>{});if(!await g.locator('.s936tr-lanerow').first().isVisible().catch(()=>false))await g.locator('#composeToggleBtn').click();await wait(800)});
await paso('grabando',async()=>{await g.locator('#mainRecBtn').click();await wait(1200)});
await paso('grabando-2',async()=>{const q=g.locator('button:visible',{hasText:/^(Usar esta entrada|Grabar|● Grabar|Usar)/}).first();if(await q.count())await q.click();await wait(3500)});
await paso('grabado',async()=>{if(await g.locator('#mainRecBtn.is-recording').count())await g.locator('#mainRecBtn').click();await wait(1500)});
await js("document.querySelectorAll('dialog[open]').forEach(d=>d.close())");
await paso('traer',()=>js('Studio936Traer.open({})'));await js("document.querySelectorAll('dialog[open]').forEach(d=>d.close())");
await paso('tambores',()=>js('Studio936Tambores.open({})'));await js('Studio936Tambores.close()').catch(()=>{});
await paso('cantalo',()=>js('Studio936Cantalo.open()'));await js('Studio936Cantalo.close()').catch(()=>{});
await paso('caja',()=>js('Studio936Caja.open()'));await g.keyboard.press('Escape');await wait(300);
await paso('exportar',()=>js('Studio936Exportar.open()'));await js("document.querySelectorAll('dialog[open]').forEach(d=>d.close())");
await paso('guia',()=>js('Studio936Guia.open()'));await g.keyboard.press('Escape');await wait(400);
await paso('caliope',async()=>{await js('Studio936Caliope.open()');await wait(5000)});await g.keyboard.press('Escape');await wait(300);
const L=async()=>{await js("Studio936Library.open({tab:'recent'})");await wait(600)};await paso('libreria',L);
for(const t of ['compositions','albums','audios','karaokes','youtube','radio','genres','releases'])await paso('lib-'+t,()=>js(`Studio936Library.motor.go('${t}')`));
for(const x of ['Consola DJ'])await paso('lib-consola',async()=>{await L();await g.locator('#s936LibraryPanel').getByRole('button',{name:x}).first().click();await wait(1200)});
await js('Studio936Library.close()');
await paso('entrar',async()=>{await L();await g.locator('#s936LibraryPanel').getByRole('button',{name:/cuenta|Entrar/i}).last().click()});await js("document.querySelectorAll('dialog[open]').forEach(d=>d.close());Studio936Library.close()");
await paso('estudio-pasar',()=>js('Studio936Produccion.open()'));const S=g.locator('.pd'),B=x=>S.getByRole('button',{name:x}).first();
await paso('estudio-sala',async()=>{await B(/Pasar al Estudio/).click();await S.locator('.cb-got').waitFor({timeout:90000})});
await paso('estudio-cabina',async()=>{await B('Entrar a la cabina').click();await S.locator('.cb-desk').waitFor({timeout:90000});await wait(4000)});
await paso('estudio-master',async()=>{await B(/^Seguir al máster/).click();await g.waitForFunction(()=>{const M=Studio936ProduccionApp.motor;return M.out&&!M.making},null,{timeout:90000})});
await paso('estudio-entrega',async()=>{await B(/^Seguir a entregar/).click();await S.locator('.pd-tests').waitFor({timeout:20000})});
await paso('enviar-revision',async()=>{await B(/Enviar a revisión/).click();await wait(600)});
await b.close();process.exit(malo?1:0)});
