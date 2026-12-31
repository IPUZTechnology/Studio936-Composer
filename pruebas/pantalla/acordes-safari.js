// QUE=acordes node pruebas/pantalla/safari.js — la pantalla de acordes en el motor de Safari: al cambiar de instrumento no queda uno montado sobre otro, y cada nota cae en su cuerda o su tecla.
module.exports = async ({ js, click, ok, foto, size, wait }) => {
  const d = (n) => click(`.s936ac [data-guia="${n}"]`);
  await js(`document.querySelectorAll('.s936-ch-cont-cell.chord .s936-ch-cont-seg')[2].click();await hay(()=>document.querySelector('.s936ac .nota'));await S(300)`);
  const ve = () => js(`const q=s=>[...document.querySelectorAll('.s936ac '+s)],R=e=>e.getBoundingClientRect(),v=q('.escena>*').map(R),z=[...q('.toque[aria-pressed=true]'),...q('.tecla[aria-pressed=true]>rect:first-child')].map(R),n=q('.nota .bola').map(R);
return {hay:q('.mastil>svg').map(e=>e.dataset.inst).join(),rieles:q('.riel').length,encima:v.some((a,i)=>i&&a.top<v[i-1].bottom-1),notas:n.length>0&&n.length===z.length&&n.every(b=>z.some(t=>{const x=b.left+b.width/2,y=b.top+b.height/2;return x>t.left&&x<t.right&&y>t.top&&y<t.bottom}))}`);
  for (const [w, h] of [[1376, 1032], [1194, 790], [834, 1150]]) {
    const s = await size(w, h); let mal = ''; await wait(300);
    for (const i of ['piano', 'guitar', 'ukulele', 'bass', 'piano', 'ukulele', 'guitar']) { await d('instrumento-' + i); const m = await ve(); if (m.hay !== i || m.rieles !== 1 || m.encima || !m.notas) mal += i + JSON.stringify(m) + ' '; }
    ok('un solo instrumento y cada nota en su sitio, ' + s.join('x'), !mal, mal || undefined); await wait(300); await foto('sf-ac-' + w + '-guitar'); await d('instrumento-piano'); await wait(300); await foto('sf-ac-' + w + '-piano');
  }
  await size(1376, 1032); await d('instrumento-guitar'); await js(`window.L=[];const G=Studio936Guitarras,p=G.play;G.play=function(c,o,id,x){L.push(id);return p.apply(this,arguments)}`);
  await d('oir-acorde'); await js(`await hay(()=>L.length>=4,15000)`); ok('suena', (await js('return [L[0],__studio936AudioCtx.state].join()')) === 'espanola,running'); await d('calidad-m7'); await d('aplicar'); await wait(500);
  ok('queda en la canción', await js(`return !document.querySelector('.s936ac')&&/m7/.test(Studio936SuiteProChart.guide.bars()[2].chords[0].name)`)); const E = await js('return errs'); ok('sin errores', !E.length, E);
};
