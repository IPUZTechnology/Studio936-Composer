// node pruebas/pantalla/icono-safari.js — la aplicación del icono en WebKit, el motor de Safari: abre aunque la copia guardada se trabe, se llene o la red se cuelgue, y si no puede, avisa.
// Con ANTES=1 corre contra el sw.js que estaba publicado el 1 ene 2027 (las aperturas trabadas quedan en blanco). Necesita lo mismo que safari.js. No es un iPad.
const http=require('http'),fs=require('fs'),path=require('path'),{spawn}=require('child_process');
const wait=t=>new Promise(r=>setTimeout(r,t));
const T={html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',svg:'image/svg+xml',png:'image/png',webp:'image/webp',mp3:'audio/mpeg',wasm:'application/wasm',mp4:'video/mp4',webm:'video/webm',jpg:'image/jpeg'};
const abrir=async(fn,port)=>{let bad=0;const S={root:path.join(__dirname,'../..'),sw:null,mode:()=>null,log:[],standalone:true,swpre:''};
const srv=http.createServer((q,r)=>{const p=decodeURIComponent(q.url.split('?')[0]);const rel=p.replace(/\/$/,'/index.html');const m=S.mode(rel);S.log.push(rel);
 if(m==='hang')return; const send=()=>fs.readFile(S.root+rel,(e,b)=>{if(e||m===404){r.writeHead(404,{'content-type':'text/html'});return r.end('<h1>404</h1>')}if(typeof m==='string'&&m.startsWith('body:'))b=m.slice(5);
 if(rel==='/index.html')b=String(b).replace('<head>',`<head><script>window.errs=[];addEventListener('error',e=>errs.push((e.message||'carga '+(e.target.src||e.target.href))+' '+(e.filename||'')),true);addEventListener('unhandledrejection',e=>errs.push('rej '+e.reason));${S.standalone?"Object.defineProperty(navigator,'standalone',{value:true});":''}</script>`);
 if(rel==='/sw.js')b=S.swpre+(S.sw||b);
 r.writeHead(200,{'content-type':T[rel.split('.').pop()]||'application/octet-stream','cache-control':'max-age=600'});r.end(b)});typeof m==='number'&&m!==404?setTimeout(send,m):send()});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));S.srv=srv;
const cmd=(m,p,b)=>new Promise((ok,no)=>{const d=b?JSON.stringify(b):'',q=http.request({host:'127.0.0.1',port,method:m,path:p,headers:{'content-type':'application/json','content-length':Buffer.byteLength(d)}},r=>{let t='';r.on('data',c=>t+=c);r.on('end',()=>{let j;try{j=JSON.parse(t).value}catch(e){return no(new Error(t))}j&&j.error?no(new Error(j.error+' '+j.message)):ok(j)})});q.on('error',no);q.end(d)});
const env={...process.env,DISPLAY:':'+(port-9450),LIBGL_ALWAYS_SOFTWARE:'1',WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS:'1',HTTP_PROXY:'',HTTPS_PROXY:'',http_proxy:'',https_proxy:'',no_proxy:'*'};
const x=spawn('Xvfb',[':'+(port-9450),'-screen','0','1400x1200x24'],{stdio:'ignore'});await wait(900);const w=spawn('WebKitWebDriver',['--port='+port],{env,stdio:'ignore'});await wait(900);let id;
try{const c=await cmd('POST','/session',{capabilities:{alwaysMatch:{pageLoadStrategy:'none','webkitgtk:browserOptions':{binary:'/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser',args:['--automation']}}}});id='/session/'+c.sessionId;await cmd('POST',id+'/timeouts',{script:60000});await cmd('POST',id+'/window/rect',{width:1194,height:834});
S.url='http://127.0.0.1:'+srv.address().port+'/';
S.js=(s,...a)=>cmd('POST',id+'/execute/async',{script:'const done=arguments[arguments.length-1],A=arguments;(async()=>{'+s+'})().then(v=>done(v===undefined?null:v),e=>done("ERR "+e.message))',args:a});
S.go=(u)=>cmd('POST',id+'/url',{url:u||S.url});S.ok=(t,v,x)=>{console.log(v===true?'BIEN ':'FALLA',t,x===undefined?'':JSON.stringify(x));if(v!==true)bad++};S.foto=async n=>fs.writeFileSync(path.join(__dirname,'fotos',n+'.png'),Buffer.from(await cmd('GET',id+'/screenshot'),'base64'));
S.reg=()=>S.js(`const r=await navigator.serviceWorker.getRegistration();const c=await caches.open('s936-app-v1');return {active:r?.active?.state,wait:r?.waiting?.state,inst:r?.installing?.state,n:(await c.keys()).length}`);
await fn(S,wait)}catch(e){console.log('FALLA',e.message);bad++}if(id)await cmd('DELETE',id).catch(()=>{});w.kill();x.kill();srv.close();srv.closeAllConnections();return bad};
const TRAS="let F=!!registration.active;addEventListener('activate',()=>{F=true});",LLENO=TRAS+"{const p=Cache.prototype.put;Cache.prototype.put=function(...a){return F?Promise.reject(new DOMException('lleno','QuotaExceededError')):p.apply(this,a)}};",TRABADO=TRAS+"{const o=caches.open.bind(caches);caches.open=n=>F?new Promise(()=>{}):o(n)};";
const VIEJO=require('child_process').execFileSync('git',['show','b9c6f97:sw.js'],{cwd:path.join(__dirname,'../..'),encoding:'utf8'});fs.mkdirSync(path.join(__dirname,'fotos'),{recursive:true});
const instala=async(S)=>{await S.go();for(let i=0,a=0;i<20;i++){await wait(1000);const r=await S.reg().catch(()=>null);if(r&&r.n===a&&a>50&&r.active==='activated')return;a=r&&r.n}throw new Error('no quedó instalada')},borra=(S)=>S.js("for(const k of await caches.keys())await caches.delete(k)");
// Como tocar el icono: sale de una página vacía y espera a que se vea algo.
const toca=async(S,max)=>{await S.go('about:blank');await wait(600);const t0=Date.now();await S.go();for(;;){await wait(300);const e=await S.js("return {viva:!!window.Studio936AppBridge&&!!document.querySelector('header')?.getBoundingClientRect().height,aviso:!!document.querySelector('[role=alert] button'),copia:!!navigator.serviceWorker?.controller}").catch(()=>({})),s=(Date.now()-t0)/1000;if(e.viva||e.aviso||s>max)return{...e,s}}};
const todos=[
async(S)=>{if(process.env.ANTES)S.sw=VIEJO;S.swpre=TRABADO;await instala(S);let e=await toca(S,12);S.ok('con la copia trabada, abre con internet',e.viva===true&&e.s<6,e);},
async(S)=>{if(process.env.ANTES)S.sw=VIEJO;S.swpre=LLENO;await instala(S);await borra(S);let e=await toca(S,12);S.ok('con el equipo lleno y sin copia, abre con internet',e.viva===true&&e.s<6,e);
 S.mode=()=>'hang';e=await toca(S,26);S.ok('sin red y sin copia, avisa',e.aviso===true,e);S.mode=()=>null;},
async(S)=>{if(process.env.ANTES)S.sw=VIEJO;await instala(S);S.mode=()=>'hang';let e=await toca(S,20);S.ok('con la red colgada, abre con la copia',e.viva===true&&e.s<9,e);},
async(S)=>{await instala(S);let e;
 // Falta un archivo del programa: aviso, y «Actualizar» lo arregla sin tocar lo de la persona.
 await borra(S);S.mode=(r)=>r==='/js/app.js'?404:null;await S.js("localStorage.setItem('prueba','mi canción')");e=await toca(S,12);S.ok('si falta una parte, avisa',e.aviso===true&&!e.viva,e);await S.foto('ico-aviso');S.mode=()=>null;await S.js("document.querySelector('#noAbrio button').click()");await wait(3500);const k=await S.js("return [!!window.Studio936AppBridge,!!document.querySelector('#noAbrio'),localStorage.getItem('prueba')]");S.ok('«Actualizar» lo abre y no borra lo de la persona',k[0]&&!k[1]&&k[2]==='mi canción',k);},
async(S)=>{S.sw=VIEJO;S.swpre=TRABADO;await instala(S);S.sw=null;S.swpre='';const a=await toca(S,8),b=await toca(S,10);S.ok('un icono ya trabado se cura solo: abre a la segunda',b.viva===true,[a,b]);}];
const casos=process.env.SOLO?[todos[process.env.SOLO]]:todos;
Promise.all(casos.map((f,i)=>wait(i*400).then(()=>abrir(f,9541+i)))).then((l)=>{const n=l.reduce((a,b)=>a+b,0);console.log(n?'FALLAS '+n:'TODO BIEN');process.exit(n?1:0)});
