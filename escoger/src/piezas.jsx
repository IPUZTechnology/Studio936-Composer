// Las piezas de las ventanas de escoger: las usan Practicar (main.jsx) y la fila de arriba del Composer (arriba.jsx).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FAMILIES, STYLES, inFamily, styleName } from './catalogo.mjs';
import { tr, english } from './ingles.mjs';
import { hear, hush } from './oir.js';

export const DRAW = { tres: 'guitarSteel', drums: 'bateria', organo: 'organ', sinteAncho: 'synth' };
export const Art = ({ id }) => { const r = useRef(null); useLayoutEffect(() => { r.current.replaceChildren(window.Studio936Iconos.art(id)); }, [id]); return <span className="es-art" aria-hidden="true" ref={r} />; };
export const Svg = ({ d }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const PLAY = 'M8 5v14l11-7z', STOP = 'M7 7h10v10H7z';

// Los tiples se afinan de dos maneras. Cambia las notas de los acordes, no la canción.
function Tuning({ all }) {
  const T = window.Studio936Tiple, [now, set] = useState(T.tuning()); if (!all.some(([id]) => T.is(id))) return null;
  return <div className="es-tune" role="group" aria-label={tr('Afinación del tiple')}><span>{tr('Afinación del tiple')}</span><div>{Object.entries(T.TUNINGS).map(([id, t]) => <button type="button" key={id} aria-pressed={now === id} onClick={() => { T.tune(id); set(id); }}>{t.name}</button>)}</div></div>;
}
// Con qué suena un canal: las familias a la izquierda y sus instrumentos a la derecha. Sale al lado de su botón, o debajo con `below`.
// listen(id, tell, fail): otra manera de oír; si devuelve falso, suena por fuera de la canción. extra: { familia: algo más al final }. head: debajo del título.
export function Sound({ from, title, now, pick, close, halt, below, all = FAMILIES, style, listen: own, extra, head }) {
  const box = useRef(null), [at, setAt] = useState(null), [fam, setFam] = useState((all.find((f) => inFamily(f).some(([x]) => x === now)) || all[0])[0]), [on, setOn] = useState([null]), [bad, setBad] = useState(''), show = all.find((f) => f[0] === fam);
  useLayoutEffect(() => {
    const place = () => { const a = from.getBoundingClientRect(), b = box.current; if (!b) return; if (innerWidth < 760) return setAt({}); if (below) { const top = a.bottom + 11, w = b.offsetWidth; return setAt({ left: Math.max(16, Math.min(innerWidth - w - 16, a.left + a.width / 2 - w / 2)), top, maxHeight: innerHeight - top - 14 }); } const h = b.offsetHeight, right = a.right + 14, left = right + b.offsetWidth > innerWidth - 16 ? Math.max(16, innerWidth - 16 - b.offsetWidth) : right, over = left < right, top = over ? (a.bottom + 12 + h < innerHeight ? a.bottom + 12 : a.top - h - 12) : a.top + a.height / 2 - h / 2; setAt({ left, top: Math.max(14, Math.min(innerHeight - h - 14, top)) }); };
    place(); addEventListener('resize', place); return () => removeEventListener('resize', place);
  }, []);
  useEffect(() => {
    const key = (e) => { if (e.key !== 'Escape') return; e.stopImmediatePropagation(); from.focus(); close(); }, down = (e) => { if (!box.current?.contains(e.target) && !from.contains(e.target)) close(); }, stay = (e) => e.stopPropagation(), n = box.current;
    addEventListener('keydown', key, true); addEventListener('pointerdown', down, true); n.addEventListener('keydown', stay); n.querySelector('.es-fam[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); const mine = n.querySelector('.es-pick[aria-pressed=true]'); if (mine) { mine.parentNode.scrollIntoView({ block: 'center' }); mine.focus({ preventScroll: true }); } else n.querySelector('button').focus({ preventScroll: true });
    return () => { removeEventListener('keydown', key, true); removeEventListener('pointerdown', down, true); n.removeEventListener('keydown', stay); hush(); };
  }, []);
  const listen = async (id) => { setBad(''); if (await own?.(id, (...x) => setOn(x))) return; if (halt?.() === false) return setBad(tr('Termina de grabar y después oyes los sonidos.')); if (id === 'drums') hear('estilo', style, (x, how) => setOn([x && 'drums', how]), setBad, { solo: true }); else hear('instrumento', id, (...x) => setOn(x), setBad); };
  return <div className="es-win es-sound" role="dialog" aria-label={title} ref={box} style={at || { visibility: 'hidden' }}>
    {all.length > 1 && <div className="es-fams" role="group" aria-label={tr('Familias')}>{all.map(([id, name, art]) => <button type="button" key={id} className="es-fam" aria-pressed={fam === id} onClick={() => { hush(); setFam(id); }}><Art id={art} /><span>{tr(name)}</span></button>)}</div>}
    <div className="es-side" key={fam}><h3>{title}</h3>{head}{show[3].map(([name, list]) => <section key={name}><h4>{tr(name)}</h4><div className="es-list"><Items all={list} now={now} on={on} icons pick={(id) => { pick(id); close(); }} listen={listen} /></div><Tuning all={list} /></section>)}{extra?.[fam]}{bad && <p role="alert">{tr(bad)}</p>}</div></div>;
}
export const Items = ({ all, now, on, icons, pick, listen }) => all.map(([id, label, say, soon]) => {
  const mine = now === id, plays = on[0] === id && on[1]; return <div key={id} className={'es-it' + (mine ? ' is-on' : '') + (soon ? ' is-soon' : '')}>
    <button type="button" className="es-pick" aria-pressed={mine} disabled={!!soon} onClick={() => pick(id)}>{icons && <Art id={DRAW[id] || id} />}<span className="es-txt"><strong>{tr(label)}</strong>{say && <small>{tr(say)}</small>}</span>{mine && <i className="es-ok"><Svg d="M4 12.500l5 5L20 6.500" /></i>}</button>
    {soon ? <em>Pronto</em> : <button type="button" className={'es-hear' + (plays ? ' is-' + plays : '')} aria-label={tr(plays ? 'Parar' : 'Oír') + ' ' + tr(label)} onClick={() => listen(id)}><Svg d={plays === 'suena' ? STOP : PLAY} /></button>}</div>; });

// Los estilos que cuentan distinto que la canción (js/compas.js) se ven y se oyen, pero no se le pueden poner encima: se ofrece empezar una canción con ellos.
const Co = () => window.Studio936Compas, suyo = (id) => Co()?.de(id).id;
export const otro = (id) => !!Co() && suyo(id) !== Co().ahora().id, estilos = () => STYLES.map(([g, l]) => [g, l.map(([id, n]) => (Co()?.de(id).n === 3 ? [id, n, tr('Cuenta en') + ' ' + suyo(id)] : [id, n]))]);
const aviso = (id) => { const n = tr(styleName(id)), a = suyo(id), b = Co().ahora().id; return english() ? `${n} counts in ${a} and this song is in ${b}. To play it, start a song with that rhythm; this one stays saved.` : `${n} cuenta en ${a} y esta canción en ${b}. Para tocarlo, empieza una canción con ese ritmo; esta queda guardada.`; };
// La ventana sale de su botón y se acomoda a la pantalla. Con `children` lleva su propio contenido. En el teléfono ocupa todo el ancho, abajo.
export function Window({ from, title, groups, now, icons, pick, close, halt, otro, children, kind = '' }) {
  const box = useRef(null), [no, setNo] = useState(''), [at, setAt] = useState(null), [on, setOn] = useState([null]), [bad, setBad] = useState('');
  useLayoutEffect(() => {
    const place = () => { const a = from()?.getBoundingClientRect(), b = box.current; if (!a || !b) return; if (innerWidth < 760) return setAt({ phone: true }); const w = b.offsetWidth, c = a.left + a.width / 2, left = Math.max(16, Math.min(innerWidth - w - 16, c - w / 2)), top = a.bottom + 11; setAt({ left, top, maxHeight: innerHeight - top - 14, '--p': Math.max(24, Math.min(w - 24, c - left)) + 'px' }); };
    place(); const t = setTimeout(place, 560); addEventListener('resize', place); return () => { clearTimeout(t); removeEventListener('resize', place); }; // la fila de botones tarda medio segundo en abrirse
  }, [title]);
  useEffect(() => {
    const key = (e) => { if (e.key !== 'Escape') return; e.stopImmediatePropagation(); from()?.focus(); close(); }, down = (e) => { if (!box.current?.contains(e.target) && !from()?.contains(e.target)) close(); };
    addEventListener('keydown', key, true); addEventListener('pointerdown', down, true); return () => { removeEventListener('keydown', key, true); removeEventListener('pointerdown', down, true); hush(); };
  }, [title]);
  const listen = (id) => { setBad(''); setNo(''); if (halt() === false) return setBad(tr('Termina de grabar y después oyes los sonidos.')); hear(icons ? 'instrumento' : 'estilo', id, (...x) => setOn(x), setBad); };
  return createPortal(<div className={'es-win' + (at?.phone ? ' is-phone' : '') + (icons ? '' : ' is-text') + (kind && ' ' + kind)} role="dialog" aria-label={title} ref={box} style={at && !at.phone ? at : at ? undefined : { visibility: 'hidden' }}>
    {children || <div className="es-groups">{groups.map(([name, all]) => <section key={name}><h4>{tr(name)}</h4><div className="es-list"><Items all={all} now={now} on={on} icons={icons} pick={(id) => { if (otro?.(id)) { setBad(''); return setNo(id); } pick(id); close(); }} listen={listen} /></div>{icons && <Tuning all={all} />}</section>)}</div>}
    {no && <div className="es-otro" role="alert"><p>{aviso(no)}</p><button type="button" onClick={() => { if (halt() === false) return; close(); window.Studio936Empezar.open('ritmo:' + no); }}>{tr('Empezar con')} {tr(styleName(no))}</button></div>}
    {bad && <p role="alert">{tr(bad)}</p>}</div>, document.body);
}
