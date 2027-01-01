// QUE=detalles node pruebas/pantalla/safari.js — en el motor de Safari: nada montado ni fuera en el encabezado, Practicar, Cántalo, la Caja y la Librería, en iPad y celular.
module.exports = async ({ js, ok, foto, size, wait }) => {
  const junto = `const vis=e=>{const r=e.getBoundingClientRect();return r.width>3&&r.height>3},junto=(l)=>{const o=[];l.forEach((a,i)=>l.slice(i+1).forEach(b=>{const x=Math.min(a[1].right,b[1].right)-Math.max(a[1].left,b[1].left),y=Math.min(a[1].bottom,b[1].bottom)-Math.max(a[1].top,b[1].top);if(x>3&&y>3)o.push(a[0]+' y '+b[0])}));return o},letras=(q,d=document)=>[...d.querySelectorAll(q)].filter(vis).map(e=>{const r=d.createRange();r.selectNodeContents(e);return [e.textContent.trim().slice(0,20),r.getBoundingClientRect()]});`;
  const mira = async (t, n, s, code) => { const m = await js(junto + code); await foto('sf-de-' + s[0] + '-' + n); ok(t + ', ' + s.join('x'), Array.isArray(m) && !m.length, Array.isArray(m) && !m.length ? undefined : m); };
  for (const [w, h] of [[1376, 1000], [1194, 790], [834, 1150], [390, 800]]) {
    const s = await size(w, h); await wait(300);
    await js(`Studio936Practica.open();await S(700)`);
    await mira('Practicar: el tempo entra y los ajustes no tapan el logo', 'practica', s, `const o=[],H=document.querySelector('header').getBoundingClientRect(),T=document.querySelector('header .tempo-zone')?.getBoundingClientRect();if(T&&T.width&&T.right>H.right+1)o.push('tempo '+T.right+'>'+H.right);const c=document.querySelector('.s936en-cfg'),l=document.querySelector('header .logo,header .brand,header img');if(c&&l&&vis(c)&&vis(l))o.push(...junto([['ajustes',c.getBoundingClientRect()],['logo',l.getBoundingClientRect()]]));return o`);
    await js(`Studio936Practica.close();Studio936Cantalo.open();await hay(()=>[...document.querySelectorAll('iframe')].some(f=>f.contentDocument?.querySelector('.ct-insts b')));await S(600)`);
    await mira('Cántalo: los nombres de los instrumentos', 'cantalo', s, `const d=[...document.querySelectorAll('iframe')].find(f=>f.contentDocument?.querySelector('.ct-insts b')).contentDocument;return junto(letras('.ct-insts b',d))`);
    await js(`Studio936Cantalo.close();Studio936Caja.open();await hay(()=>document.querySelector('.crt-knob'));await S(600)`);
    await mira('Caja: las perillas', 'caja', s, `return junto(letras('.crt-knob b,.crt-knob small,.crt-left .crt-group>b'))`);
    await js(`Studio936Caja.close?.();document.querySelectorAll('dialog[open]').forEach(d=>d.close());dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));Studio936Library.open({tab:'compositions'});await S(300);Studio936Library.motor.go('compositions');await S(700)`);
    await mira('Librería: volver y empezar', 'libreria', s, `return junto([...document.querySelectorAll('.l-body>.l-top .l-back,.l-body>.l-top .l-add')].filter(vis).map(e=>[e.textContent,e.getBoundingClientRect()]))`);
    await js(`Studio936Library.close();await S(200)`);
  }
};
