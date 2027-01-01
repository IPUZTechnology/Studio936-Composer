// Términos y privacidad. Los textos están en textos.mjs y los datos de la empresa en datos.mjs. Se abre de dos maneras:
//   dentro del estudio, encima de lo que haya (js/legal.js), para no perder lo que la persona está escribiendo;
//   en su propia página, legal/, que es la dirección que se da por fuera: legal/?ver=privacidad
import { createRoot } from 'react-dom/client';
import { useEffect, useRef, useState } from 'react';
import { TEXTOS } from './textos.mjs';
import { DATOS, HUECOS, faltan, listo } from './datos.mjs';

const sola = !!document.querySelector('meta[name="s936-legal"]'), deVer = (v) => (TEXTOS.some((t) => t.id === v) ? v : 'terminos');
const D = { x: 'M6 6l12 12M18 6L6 18', hoja: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6', imprime: 'M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z', abajo: 'M6 9l6 6 6-6' };
const Ico = ({ n }) => <svg className="t-ico" viewBox="0 0 24 24" aria-hidden="true"><path d={D[n]} /></svg>;
/** Un texto con sus datos puestos y sus enlaces. */
const Texto = ({ x }) => x.split(/(\{\w+\}|\[[^\]]+\]\([^)]+\))/).map((p, i) => {
  const dato = /^\{(\w+)\}$/.exec(p)?.[1], liga = /^\[(.+)\]\((.+)\)$/.exec(p);
  if (liga) return <a key={i} href={liga[2]} target="_blank" rel="noopener">{liga[1]}</a>;
  if (!dato) return p; return DATOS[dato] ? <span key={i}>{DATOS[dato]}</span> : <mark key={i}>[{HUECOS[dato]}]</mark>;
});
function Parrafo({ x }) {
  if (typeof x === 'string') return <p><Texto x={x} /></p>;
  if (x.l) return <ul>{x.l.map((y) => <li key={y}><Texto x={y} /></li>)}</ul>;
  const [cab, ...filas] = x.t;
  return <div className="t-tabla" role="table"><div role="row" className="t-cab">{cab.map((c) => <span role="columnheader" key={c}>{c}</span>)}</div>{filas.map(([a, b]) => <div role="row" key={a}><b role="cell">{a}</b><span role="cell"><Texto x={b} /></span></div>)}</div>;
}
function Legal({ ver, cambia, salir }) {
  const t = TEXTOS.find((x) => x.id === ver), [aqui, setAqui] = useState(t.s[0].id), [indice, setIndice] = useState(false), main = useRef(null), huecos = faltan();
  // La parte que se está leyendo queda marcada en el índice.
  const mira = () => { const top = main.current.getBoundingClientRect().top + 120, l = [...main.current.querySelectorAll('section[id]')], fin = main.current.scrollTop + main.current.clientHeight >= main.current.scrollHeight - 4; setAqui((fin ? l.at(-1) : l.filter((s) => s.getBoundingClientRect().top <= top).at(-1) || l[0]).id.slice(2)); };
  useEffect(() => { main.current.scrollTop = 0; setAqui(t.s[0].id); main.current.focus({ preventScroll: true }); }, [ver]);
  const ir = (id) => { setIndice(false); requestAnimationFrame(() => main.current.querySelector('#t-' + id).scrollIntoView({ block: 'start' })); };
  return <>
    <div className="t-arriba"><span className="t-marca"><i role="img" aria-label="Studio 9:36" /></span>
      <div className="t-cual" role="tablist" aria-label="Cuál texto">{TEXTOS.map((x) => <button type="button" role="tab" key={x.id} aria-selected={x.id === ver} className={x.id === ver ? 'is-on' : ''} onClick={() => cambia(x.id)}>{x.id === 'terminos' ? 'Términos' : 'Privacidad'}</button>)}</div>
      <div className="t-botones"><button type="button" className="t-boton" onClick={() => (sola ? window.print() : window.open('legal/?ver=' + ver + (listo() ? '' : '&borrador'), '_blank', 'noopener'))}><Ico n={sola ? 'imprime' : 'hoja'} /><span>{sola ? 'Imprimir' : 'Abrir en otra página'}</span></button>
      {salir && <button type="button" className="t-boton" aria-label="Cerrar" onClick={salir}><Ico n="x" /><span>Cerrar</span></button>}</div></div>
    <div className={'t-cuerpo' + (indice ? ' is-indice' : '')}>
      <nav className="t-indice" aria-label="Partes del texto"><button type="button" className="t-partes" aria-expanded={indice} onClick={() => setIndice(!indice)}>Partes del texto<Ico n="abajo" /></button><div>{t.s.map((s) => <button type="button" key={s.id} className={aqui === s.id ? 'is-on' : ''} aria-current={aqui === s.id ? 'true' : undefined} onClick={() => ir(s.id)}>{s.n}</button>)}</div></nav>
      <div className="t-main" role="main" ref={main} tabIndex={-1} onScroll={mira}><article>
        {!listo() && <aside className="t-borrador"><b>Borrador, todavía no rige</b><span>Falta la revisión de un abogado{huecos.length ? ' y llenar: ' + huecos.map((k) => HUECOS[k]).join(', ') : ''}.</span></aside>}
        <div className="t-titulo"><h1>{t.n}</h1><p>{t.d}</p></div>
        {t.s.map((s, i) => <section id={'t-' + s.id} key={s.id}><h2><b>{i + 1}</b>{s.n}</h2><p className="t-corto">{s.c}</p>{s.p.map((x, k) => <Parrafo key={k} x={x} />)}</section>)}
      </article></div></div></>;
}
// Mientras no esté listo, la dirección pública no muestra el borrador: nadie debe tomarlo por el texto que rige.
function Pagina() {
  const q = new URLSearchParams(location.search), [ver, setVer] = useState(deVer(q.get('ver')));
  useEffect(() => { document.title = TEXTOS.find((t) => t.id === ver).n + ' · Studio 9:36'; }, [ver]);
  if (!listo() && !q.has('borrador')) return <div className="t-legal t-pronto"><i role="img" aria-label="Studio 9:36" /><h1>Estamos preparando este texto</h1><a href="../">Ir al estudio</a></div>;
  return <div className="t-legal"><Legal ver={ver} cambia={(v) => { setVer(v); q.set('ver', v); history.replaceState(null, '', '?' + q.toString().replace('borrador=', 'borrador')); }} /></div>;
}
let abre = null;
function Ventana({ primero }) {
  const [ver, setVer] = useState(primero), ref = useRef(null), cierra = () => { ref.current.close(); setVer(''); }; abre = (v) => setVer(deVer(v));
  useEffect(() => { if (ver && !ref.current.open) ref.current.showModal(); }, [ver]);
  return <dialog ref={ref} className="t-legal" aria-label="Términos y privacidad" onCancel={(e) => { e.preventDefault(); cierra(); }} onKeyDown={(e) => e.stopPropagation()}>{ver && <Legal ver={ver} cambia={setVer} salir={cierra} />}</dialog>;
}
if (sola) createRoot(document.getElementById('legal')).render(<Pagina />);
else window.Studio936LegalApp = { open(v) { if (abre) return abre(v); const box = document.createElement('div'); document.body.append(box); createRoot(box).render(<Ventana primero={deVer(v)} />); } };
