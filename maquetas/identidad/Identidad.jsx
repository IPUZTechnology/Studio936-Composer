// Propuesta: la identidad del artista en el encabezado del estudio. Tres formas (Letrero, Sello y Portada) y la ventana donde se escoge.
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { portada } from '../../libreria/src/portadas.mjs';
import { LETRAS, fuente, letrero, siglas } from './letrero.js';
const COLORES = [['#00e5c3', 'Turquesa'], ['#f4c56a', 'Dorado'], ['#ff7d5c', 'Coral'], ['#ff6fa8', 'Rosa'], ['#a99bff', 'Violeta'], ['#dfe9ea', 'Plata']];
const FORMAS = [['letrero', 'Letrero', 'Solo tu nombre, en grande'], ['sello', 'Sello', 'Tu logo o tus iniciales'], ['portada', 'Portada', 'Tu foto de fondo']];
function useCaja() { const ref = useRef(null), [c, set] = useState([0, 0]); useLayoutEffect(() => { const ve = () => set([ref.current.clientWidth, ref.current.clientHeight]), o = new ResizeObserver(ve); o.observe(ref.current); ve(); return () => o.disconnect(); }, []); return [ref, ...c]; }
export function Letrero({ a, tope, al = 'centro', queda }) {
  const [ref, w, h] = useCaja(), id = useId(), L = useMemo(() => (w && h ? letrero(a.nombre, a.letra, w, h, tope) : null), [a.nombre, a.letra, w, h, tope]), l = LETRAS[a.letra];
  return <span className={'id-letrero' + (queda ? ' l-keep' : '')} ref={ref}>{L && <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={a.nombre}><defs><linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={L.h}><stop offset=".25" stopColor="#fff" /><stop offset="1" stopColor={a.color} /></linearGradient></defs><g fill={`url(#${id})`} transform={`translate(0 ${(h - L.h) / 2})`}>{L.filas.map((f, i) => <text key={i} x={(al === 'centro' ? (w - f.w) / 2 : 0) + f.izq} y={f.y} style={{ font: fuente(l, f.px) }}>{f.t}</text>)}</g></svg>}</span>;
}
export function Sello({ a }) {
  const id = useId(), l = LETRAS[a.letra], s = siglas(a.nombre), corto = a.nombre.trim().toLocaleUpperCase('es'), veces = Math.max(1, Math.round(34 / (corto.length + 3))), vuelta = Array(veces).fill(corto).join(' • ') + ' • ';
  return <svg className="id-sello l-keep" viewBox="0 0 100 100" role="img" aria-label={a.nombre}><defs><path id={id + 'r'} d="M50 50m0 38.6a38.6 38.6 0 1 1 .01 0" /><radialGradient id={id + 'd'} cx=".35" cy=".25" r=".95"><stop offset="0" stopColor={a.color} /><stop offset="1" stopColor={a.color} stopOpacity=".45" /></radialGradient></defs>
    <circle cx="50" cy="50" r="49" fill="#0b1114" stroke={a.color} strokeWidth="1.4" />{[47, 36].map((r) => <circle key={r} cx="50" cy="50" r={r} fill="none" stroke={a.color} strokeOpacity=".35" strokeWidth=".5" />)}
    <text fill="#eef6f4" style={{ font: '800 7px Inter,system-ui,sans-serif' }}><textPath href={`#${id}r`} textLength="240" lengthAdjust={vuelta.length > 46 ? 'spacingAndGlyphs' : 'spacing'}>{vuelta}</textPath></text>
    <circle cx="50" cy="50" r="33" fill="#0b1114" /><circle cx="50" cy="50" r="33" fill={`url(#${id}d)`} /><Siglas s={s} l={l} /></svg>;
}
function Siglas({ s, l }) { const L = useMemo(() => { const c = document.createElement('canvas').getContext('2d'); c.font = fuente(l, 100); const m = c.measureText(s), w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, k = Math.min(44 / w, 34 / h); return { px: 100 * k, x: 50 - (w * k) / 2 + m.actualBoundingBoxLeft * k, y: 50 - (h * k) / 2 + m.actualBoundingBoxAscent * k }; }, [s, l]); return <text x={L.x} y={L.y} fill="#071012" style={{ font: fuente(l, L.px) }}>{s}</text>; }
const Foto = ({ a }) => { const svg = useMemo(() => portada({ escena: a.escena, colores: a.tinta, semilla: a.semilla || 7 }), [a.escena, a.tinta, a.semilla]); return <span className="id-foto l-keep" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />; };
/** La pieza del encabezado: entera junto al logo, o en una fila con el nombre de la canción cuando la pantalla es angosta. */
export function Marca({ a, fila, abrir }) {
  return <button type="button" className={`id-marca is-${a.forma}${fila ? ' is-fila' : ''}`} style={{ '--c': a.color }} onClick={abrir} aria-label={`${a.nombre}. Cambiar tu identidad`}>
    {a.forma === 'portada' && <Foto a={a} />}{a.forma === 'sello' ? <><Sello a={a} /><span className="id-nombre">{a.nombre}</span></> : <Letrero a={a} tope={fila ? 2 : 4} al={fila ? 'izq' : 'centro'} queda={a.forma === 'portada'} />}</button>;
}
function Ventana({ de, cerrar, guardar }) {
  const [a, set] = useState(de), caja = useRef(null), pon = (x) => set((v) => ({ ...v, ...x })), Uno = ({ k, v, children, ...r }) => <button type="button" role="radio" aria-checked={a[k] === v} className={a[k] === v ? 'is-on' : ''} onClick={() => pon({ [k]: v })} {...r}>{children}</button>;
  useEffect(() => { const t = (e) => e.key === 'Escape' && cerrar(); addEventListener('keydown', t); caja.current?.focus(); return () => removeEventListener('keydown', t); }, []);
  return <div className="id-velo"><section className="id-ventana" role="dialog" aria-modal="true" aria-label="Tu identidad" tabIndex={-1} ref={caja} style={{ '--c': a.color }}>
    <div className="id-alto"><h2>Tu identidad</h2><button type="button" className="id-x" aria-label="Cerrar" onClick={cerrar}><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg></button></div>
    <div className="id-cuerpo"><div className="id-muestra"><div className="id-escena"><Marca a={a} abrir={() => caja.current.querySelector('input').focus()} /></div><p>Así se ve en el estudio, en tu página del Escenario, en la partitura y en los créditos.</p></div>
      <div className="id-campos">
        <div className="id-dos"><label className="id-campo"><span>Nombre artístico</span><input value={a.nombre} maxLength={60} onChange={(e) => pon({ nombre: e.target.value })} /></label><div className="id-par" role="radiogroup" aria-label="Quién eres"><Uno k="quien" v="solista">Solista</Uno><Uno k="quien" v="banda">Banda</Uno></div></div>
        {a.quien === 'banda' && <div className="id-campo"><span>Quiénes la forman</span><div className="id-gente">{a.gente.map(([n, q]) => <span key={n}><b>{n}</b>{q}</span>)}<button type="button">Agregar integrante</button></div></div>}
        <div className="id-campo"><span>Cómo se ve</span><div className="id-formas" role="radiogroup" aria-label="Cómo se ve">{FORMAS.map(([v, n, d]) => <Uno key={v} k="forma" v={v}><b>{n}</b><small>{d}</small></Uno>)}</div></div>
        <div className="id-campo"><span>Letra</span><div className="id-letras" role="radiogroup" aria-label="Letra">{Object.entries(LETRAS).map(([v, l]) => <Uno key={v} k="letra" v={v}><Letrero a={{ ...a, letra: v }} tope={3} /><small>{l.n}</small></Uno>)}</div></div>
        <div className="id-dos"><div className="id-campo"><span>Color</span><div className="id-colores" role="radiogroup" aria-label="Color">{COLORES.map(([v, n]) => <Uno key={v} k="color" v={v} aria-label={n} title={n}><i style={{ background: v }} /></Uno>)}</div></div>{a.forma !== 'letrero' && <button type="button" className="id-subir">{a.forma === 'sello' ? 'Poner mi logo' : 'Poner mi foto'}</button>}</div>
      </div></div>
    <div className="id-bajo"><div className="id-par" role="radiogroup" aria-label="Dónde se usa"><Uno k="donde" v="todas">En todas mis canciones</Uno><Uno k="donde" v="esta">Solo en esta</Uno></div><button type="button" className="id-listo" onClick={() => guardar(a)}>Guardar</button></div>
  </section></div>;
}
function Identidad({ de, fila, abierta }) { const [a, set] = useState(de), [ve, setVe] = useState(!!abierta); return <><Marca a={a} fila={fila} abrir={() => setVe(true)} />{ve && createPortal(<Ventana de={a} cerrar={() => setVe(false)} guardar={(x) => { set(x); setVe(false); }} />, document.body)}</>; }
export const GENTE = [['Mariana', 'Voz'], ['Tomás', 'Guitarra'], ['Elías', 'Bajo'], ['Julia', 'Batería']];
const BASE = { nombre: 'Bruma', quien: 'banda', forma: 'letrero', letra: 'cartel', color: '#00e5c3', escena: 'ciudad', tinta: 'atardecer', donde: 'todas', gente: GENTE };
const fuentes = () => Promise.all(Object.values(LETRAS).map((l) => document.fonts.load(fuente(l, 40), 'AaÑñÍí')));
// La propuesta se pone encima del estudio de verdad: ocupa el sitio del logo, o la fila del título si la pantalla es angosta.
window.IdentidadMaqueta = { async poner(dato, abierta) {
  await fuentes(); const a = { ...BASE, ...dato }, angosta = innerWidth <= 1050, cab = document.querySelector('body>header'), sitio = document.createElement('div'); document.querySelectorAll('.id-sitio').forEach((x) => x.remove()); cab.dataset.identidad = a.forma;
  if (angosta) { const t = document.getElementById('songTitle'); let f = document.querySelector('.id-fila'); if (!f) { f = document.createElement('div'); f.className = 'id-fila'; t.before(f); f.append(t); } f.dataset.forma = a.forma; sitio.className = 'id-sitio'; f.prepend(sitio); }
  else { const b = cab.querySelector('.brand'); b.classList.add('id-brand'); sitio.className = 'id-sitio'; b.append(sitio); }
  createRoot(sitio).render(<Identidad de={a} fila={angosta} abierta={abierta} />); await new Promise((r) => setTimeout(r, 350));
}, async hoja(raiz, casos) { await fuentes(); createRoot(raiz).render(<div className="id-hoja"><div className="id-cab" /><>{FORMAS.map(([v, n]) => <h2 key={v}>{n}</h2>)}</>{casos.map((c) => <><h3>{c.tipo}<small>{c.nombre}</small></h3>{FORMAS.map(([v]) => <div className="id-escena" key={v}><Marca a={{ ...BASE, ...c, forma: v }} /></div>)}</>)}</div>); await new Promise((r) => setTimeout(r, 400)); } };
