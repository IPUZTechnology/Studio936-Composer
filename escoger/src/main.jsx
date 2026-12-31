// Escoger instrumento y estilo en la práctica: los botones de las familias y sus ventanas, en React. La práctica (js/practica.js) dice qué está escogido y recibe lo que se escoge.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal, flushSync } from 'react-dom';
import { FAMILIES, STYLES, familyOf, inFamily, styleName } from './catalogo.mjs';
import { hear, hush } from './oir.js';

const FACES = [['bateria', 'Batería'], ['voz', 'Voz']], DRAW = { tiple: 'guitar', tres: 'guitarSteel' };
const Art = ({ id }) => { const r = useRef(null); useLayoutEffect(() => { r.current.replaceChildren(window.Studio936Iconos.art(id)); }, [id]); return <span className="es-art" aria-hidden="true" ref={r} />; };
const Svg = ({ d }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>, PLAY = 'M8 5v14l11-7z', STOP = 'M7 7h10v10H7z';

// La ventana sale de su botón y se acomoda a la pantalla. En el teléfono ocupa todo el ancho, abajo.
function Window({ from, title, groups, now, icons, pick, close, halt }) {
  const box = useRef(null), [at, setAt] = useState(null), [on, setOn] = useState([null]), [bad, setBad] = useState('');
  useLayoutEffect(() => {
    const place = () => { const a = from()?.getBoundingClientRect(), b = box.current; if (!a || !b) return; if (innerWidth < 760) return setAt({ phone: true }); const w = b.offsetWidth, c = a.left + a.width / 2, left = Math.max(16, Math.min(innerWidth - w - 16, c - w / 2)), top = a.bottom + 11; setAt({ left, top, maxHeight: innerHeight - top - 14, '--p': Math.max(24, Math.min(w - 24, c - left)) + 'px' }); };
    place(); const t = setTimeout(place, 560); addEventListener('resize', place); return () => { clearTimeout(t); removeEventListener('resize', place); }; // la fila de botones tarda medio segundo en abrirse
  }, [title]);
  useEffect(() => {
    const key = (e) => { if (e.key !== 'Escape') return; e.stopImmediatePropagation(); from()?.focus(); close(); }, down = (e) => { if (!box.current?.contains(e.target) && !from()?.contains(e.target)) close(); };
    addEventListener('keydown', key, true); addEventListener('pointerdown', down, true); return () => { removeEventListener('keydown', key, true); removeEventListener('pointerdown', down, true); hush(); };
  }, [title]);
  const listen = (id) => { setBad(''); if (halt() === false) return setBad('Termina de grabar y después oyes los sonidos.'); hear(icons ? 'instrumento' : 'estilo', id, (...x) => setOn(x), setBad); };
  return createPortal(<div className={'es-win' + (at?.phone ? ' is-phone' : '') + (icons ? '' : ' is-text')} role="dialog" aria-label={title} ref={box} style={at && !at.phone ? at : at ? undefined : { visibility: 'hidden' }}>
    <div className="es-groups">{groups.map(([name, all]) => <section key={name}><h4>{name}</h4><div className="es-list">{all.map(([id, label, say, soon]) => {
      const mine = now === id, plays = on[0] === id && on[1]; return <div key={id} className={'es-it' + (mine ? ' is-on' : '') + (soon ? ' is-soon' : '')}>
        <button type="button" className="es-pick" aria-pressed={mine} disabled={!!soon} onClick={() => { pick(id); close(); }}>{icons && <Art id={DRAW[id] || id} />}<span className="es-txt"><strong>{label}</strong>{say && <small>{say}</small>}</span>{mine && <i className="es-ok"><Svg d="M4 12.500l5 5L20 6.500" /></i>}</button>
        {soon ? <em>Pronto</em> : <button type="button" className={'es-hear' + (plays ? ' is-' + plays : '')} aria-label={(plays ? 'Parar ' : 'Oír ') + label} onClick={() => listen(id)}><Svg d={plays === 'suena' ? STOP : PLAY} /></button>}</div>; })}</div></section>)}</div>
    {bad && <p role="alert">{bad}</p>}</div>, document.body);
}

function App({ host, side, s, api }) {
  const [open, setOpen] = useState(''), tile = useRef({}), chip = useRef(null), last = useRef({}), fam = familyOf(s.now), show = FAMILIES.find((f) => f[0] === open), close = () => setOpen('');
  api.close = close; if (fam) last.current[fam[0]] = s.now;
  useEffect(() => { if (!s.open && open && open !== 'estilo') close(); }, [s.open]);
  // Un toque en la familia ya cambia de instrumento (al último que se usó de esa familia) y abre la ventana con los demás.
  const touch = (f) => { if (open === f[0]) return close(); if (fam !== f) s.pick(last.current[f[0]] || inFamily(f)[0][0]); setOpen(f[0]); };
  return <>{createPortal(<>{FAMILIES.map((f) => { const [id, name, art] = f, mine = fam === f, one = mine && inFamily(f).find(([x]) => x === s.now); return <button type="button" key={id} ref={(n) => { tile.current[id] = n; }} className={'s936pr-tile' + (mine ? ' is-on' : '')} aria-pressed={mine} aria-expanded={open === id} aria-haspopup="dialog" onClick={() => touch(f)}><Art id={one ? DRAW[one[0]] || one[0] : art} /><strong>{name}</strong>{one && one[1] !== name && <small>{one[1]}</small>}</button>; })}
    {FACES.map(([id, name]) => <button type="button" key={id} className={'s936pr-tile' + (s.now === id ? ' is-on' : '')} aria-pressed={s.now === id} onClick={() => { close(); s.face(id); }}><Art id={id} /><strong>{name}</strong></button>)}</>, host)}
    {createPortal(<button type="button" ref={chip} className="es-chip" aria-label={'Estilo: ' + styleName(s.style)} aria-haspopup="dialog" aria-expanded={open === 'estilo'} onClick={() => setOpen(open === 'estilo' ? '' : 'estilo')}><span>Estilo</span><strong>{styleName(s.style)}</strong><i aria-hidden="true">▾</i></button>, side)}
    {show && s.open && <Window key={open} from={() => tile.current[open]} title={show[1]} groups={show[3]} now={s.now} icons pick={s.pick} close={close} halt={s.halt} />}
    {open === 'estilo' && <Window key="estilo" from={() => chip.current} title="Estilo" groups={STYLES} now={s.style} pick={s.pickStyle} close={close} halt={s.halt} />}</>;
}
// host: la fila de instrumentos. side: dónde va el botón del estilo. set({ now, style, open, pick, face, pickStyle, halt }).
window.Studio936Escoger = { mount(host, side) { const root = createRoot(document.createElement('div')), api = {}; return { set: (s) => root.render(<App host={host} side={side} s={s} api={api} />), shut: () => api.close?.(), close() { hush(); flushSync(() => root.unmount()); } }; } };
