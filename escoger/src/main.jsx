// Escoger instrumento y estilo: los botones de las familias de la práctica y sus ventanas, en React. La práctica (js/practica.js) dice qué está escogido y recibe lo que se escoge.
// La fila de arriba del Composer, con las mismas ventanas, está en arriba.jsx.
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal, flushSync } from 'react-dom';
import { FAMILIES, familyOf, inFamily, styleName } from './catalogo.mjs';
import { tr } from './ingles.mjs';
import { hush } from './oir.js';
import { Art, DRAW, Sound, Window, estilos, otro } from './piezas.jsx';
import { Top } from './arriba.jsx';
import { openPlayer, openRole, openTune } from './papel.jsx';
import { openBand } from './banda.jsx';

const FACES = [['bateria', 'Batería'], ['voz', 'Voz']];
function App({ host, side, s, api }) {
  const [open, setOpen] = useState(''), tile = useRef({}), chip = useRef(null), last = useRef({}), fam = familyOf(s.now), show = FAMILIES.find((f) => f[0] === open), close = () => setOpen('');
  api.close = close; if (fam) last.current[fam[0]] = s.now;
  useEffect(() => { if (!s.open && open && open !== 'estilo') close(); }, [s.open]);
  // Un toque en la familia ya cambia de instrumento (al último que se usó de esa familia) y abre la ventana con los demás.
  const touch = (f) => { if (open === f[0]) return close(); if (fam !== f) s.pick(last.current[f[0]] || inFamily(f)[0][0]); setOpen(f[0]); };
  return <>{createPortal(<>{FAMILIES.map((f) => { const [id, name, art] = f, mine = fam === f, one = mine && inFamily(f).find(([x]) => x === s.now); return <button type="button" key={id} ref={(n) => { tile.current[id] = n; }} className={'s936pr-tile' + (mine ? ' is-on' : '')} aria-pressed={mine} aria-expanded={open === id} aria-haspopup="dialog" onClick={() => touch(f)}><Art id={one ? DRAW[one[0]] || one[0] : art} /><strong>{tr(name)}</strong>{one && one[1] !== name && <small>{tr(one[1])}</small>}</button>; })}
    {FACES.map(([id, name]) => <button type="button" key={id} className={'s936pr-tile' + (s.now === id ? ' is-on' : '')} aria-pressed={s.now === id} onClick={() => { close(); s.face(id); }}><Art id={id} /><strong>{tr(name)}</strong></button>)}</>, host)}
    {createPortal(<button type="button" ref={chip} className="es-chip" aria-label={tr('Estilo') + ': ' + tr(styleName(s.style))} aria-haspopup="dialog" aria-expanded={open === 'estilo'} onClick={() => setOpen(open === 'estilo' ? '' : 'estilo')}><span>{tr('Estilo')}</span><strong>{tr(styleName(s.style))}</strong><i aria-hidden="true">▾</i></button>, side)}
    {show && s.open && <Window key={open} from={() => tile.current[open]} title={tr(show[1])} groups={show[3]} now={s.now} icons pick={s.pick} close={close} halt={s.halt} />}
    {open === 'estilo' && <Window key="estilo" from={() => chip.current} title={tr('Estilo')} groups={estilos()} otro={otro} now={s.style} pick={s.pickStyle} close={close} halt={s.halt} />}</>;
}
// host: la fila de instrumentos. side: dónde va el botón del estilo. set({ now, style, open, pick, face, pickStyle, halt }).
let sound = null;
const shutSound = () => { if (!sound) return; const { root, from } = sound; sound = null; from.setAttribute('aria-expanded', 'false'); setTimeout(() => { root.unmount(); root.box.remove(); }); };
// sound: { title, now, pick(id), halt }. Otro clic en el mismo botón la cierra.
function openSound(from, s) {
  const again = sound?.from === from; shutSound(); if (again) return; const box = document.createElement('div'), root = createRoot(box); root.box = box; document.body.append(box); sound = { root, from }; from.setAttribute('aria-haspopup', 'dialog'); from.setAttribute('aria-expanded', 'true'); root.render(<Sound from={from} {...s} close={shutSound} />);
}
window.Studio936Escoger = { sound: openSound, banda: openBand, player: openPlayer, role: openRole, tune: openTune, mount(host, side) { const root = createRoot(document.createElement('div')), api = {}; return { set: (s) => root.render(<App host={host} side={side} s={s} api={api} />), shut: () => api.close?.(), close() { hush(); flushSync(() => root.unmount()); } }; } };

// La fila de arriba del Composer. Si esto no llega a cargar, quedan las listas de siempre.
const row = document.querySelector('header .song-row');
if (row) { const box = document.createElement('div'); box.className = 'es-top'; row.append(box); flushSync(() => createRoot(box).render(<Top />)); row.classList.add('is-react'); }
