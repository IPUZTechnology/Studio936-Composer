// Batería con la boca, con golpes fabricados (no es una voz real): node cantalo/pruebas/golpes.prueba.js
const D=require('../detector.js'),SR=48000;let sd=5;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647*2-1;
function boca(l,o={}){const x=new Float32Array((l[l.length-1][1]+.6)*SR);for(let i=0;i<x.length;i++)x[i]=rnd()*(o.ruido||.002);
l.forEach(([k,t])=>{const a=t*SR|0;let lp=0,lp2=0,hp=0,ph=0;for(let i=0;i<(k==='tss'?.32:.16)*SR;i++){const s=i/SR,n=rnd();let v;
if(k==='pum'){const f=o.f||120;ph+=2*Math.PI*f*(1-.3*Math.min(1,s/.1))/SR;v=(Math.sin(ph)+.7*Math.sin(2*ph)+.25*Math.sin(3*ph)+.08*Math.sin(5*ph))*.3*Math.exp(-s/.05)+(s<.012?n*.12:0)}
else if(k==='ka'){lp+=.32*(n-lp);lp2+=.12*(lp-lp2);v=(lp-lp2)*1.5*Math.exp(-s/.035)}
else{const p=n-hp;hp=n;v=p*.16*(k==='tss'?Math.exp(-s/.16):Math.exp(-s/.03))}x[a+i]+=v}});return x}
const M={pum:36,ka:38,ts:42,tss:46};let bad=0;const t=(n,l,o)=>{const r=D.drums(boca(l,o),SR).notes,g=r.map(q=>q.pitch).join(),w=l.map(q=>M[q[0]]).join(),e=r.length===l.length?Math.max(...r.map((q,i)=>Math.abs(q.start-l[i][1]))):9;const k=g===w&&e<.02;if(!k)bad++;console.log(k?'BIEN ':'FALLA',n,g,'| espera',w,'| peor tiempo',Math.round(e*1000),'ms');if(!k||n[0]=='r')console.log(r.map(q=>q.tone.map(v=>v.toFixed(2)).join('/')).join(' '))};
const R=['pum','ts','ka','ts','pum','pum','ka','tss'];t('ritmo a 95',R.map((k,i)=>[k,.3+i*.316]));t('rápido (semicorcheas a 110)',[...R,...R].map((k,i)=>[k==='tss'?'ts':k,.3+i*.136]));t('voz aguda',R.map((k,i)=>[k,.3+i*.316]),{f:190});t('cuarto con ruido',R.map((k,i)=>[k,.3+i*.316]),{ruido:.012});process.exit(bad)
