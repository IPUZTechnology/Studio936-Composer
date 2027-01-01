// Un instrumento con su propio canal: escogerlo, qué toca y en qué partes entra. Lo abre js/suite-pro-track-recorder.js; las cuentas están en js/papeles.js.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FAMILIES, itemOf } from './catalogo.mjs';
import { hear, hush } from './oir.js';
import { Art, Items, Tuning } from './piezas.jsx';
import { tr } from './ingles.mjs';

const ROLES = [['acordes', 'Acordes', 'Acompaña, junto a la banda'], ['melodia', 'Melodía', 'Lleva la voz principal'], ['segunda', 'Segunda voz', 'Canta por debajo de la melodía'], ['mias', 'Mis notas', 'Lo que tú le escribas o toques']];
const needsTune = (p) => p === 'melodia' || p === 'segunda';
// La ventana al lado de su botón, sin salirse de la pantalla. En el teléfono, abajo y a todo el ancho.
function Card({ from, label, cls, close, children }) {
  const box = useRef(null), [at, setAt] = useState(null);
  useLayoutEffect(() => {
    const place = () => { const a = from.getBoundingClientRect(), b = box.current; if (!b) return; if (innerWidth < 760) return setAt({}); const w = b.offsetWidth, h = b.offsetHeight, right = a.right + 14, left = right + w > innerWidth - 16 || (cls === 'is-tune' && a.top < 300) ? Math.max(16, Math.min(a.left, innerWidth - 16 - w)) : right, below = left < right, top = below ? (a.bottom + 10 + h < innerHeight ? a.bottom + 10 : a.top - h - 10) : a.top + a.height / 2 - h / 2; setAt({ left, top: Math.max(14, Math.min(innerHeight - h - 14, top)) }); };
    place(); const o = new ResizeObserver(place); o.observe(box.current); addEventListener('resize', place); return () => { o.disconnect(); removeEventListener('resize', place); };
  }, []);
  useEffect(() => {
    const n = box.current, key = (e) => { if (e.key !== 'Escape') return; e.stopImmediatePropagation(); close(); if (from.isConnected) from.focus(); }, down = (e) => { if (!n.contains(e.target) && !from.contains(e.target)) close(); }, stay = (e) => e.stopPropagation();
    addEventListener('keydown', key, true); addEventListener('pointerdown', down, true); n.addEventListener('keydown', stay); n.focus({ preventScroll: true }); return () => { removeEventListener('keydown', key, true); removeEventListener('pointerdown', down, true); n.removeEventListener('keydown', stay); hush(); };
  }, []);
  return <div className={'es-win es-card ' + cls} role="dialog" aria-label={label} tabIndex={-1} ref={box} style={at || { visibility: 'hidden' }}>{children}</div>;
}
const Ways = ({ tune, go }) => <div className="es-ways">{[['play', 'Tocarla en mi teclado'], ['sing', 'Cantarla'], ['write', 'Escribirla en la partitura']].map(([k, t]) => <button type="button" key={k} onClick={() => go(tune[k])}>{tr(t)}</button>)}</div>;

// Sin melodía no hay qué tocar de líder ni de segunda voz: aquí se dice y se ofrece hacerla.
function Tune({ from, tune, close }) {
  return <Card from={from} label="Crear la melodía" cls="is-tune" close={close}><h3>{tr('Esta canción todavía no tiene melodía')}</h3><p className="es-say">{tr('Para tocar la melodía o la segunda voz, primero hay que tenerla. ¿Cómo la hacemos?')}</p><Ways tune={tune} go={(f) => { close(); f(); }} /></Card>;
}

function Player({ from, parts, hasTune, tune, halt, pick, close }) {
  const all = parts(), tuned = hasTune(), [fam, setFam] = useState('tipicos'), [inst, setInst] = useState(''), [papel, setPapel] = useState(tuned ? 'melodia' : 'acordes'), [keys, setKeys] = useState([]), [on, setOn] = useState([null]), [bad, setBad] = useState(''), show = FAMILIES.find((f) => f[0] === fam), name = inst && itemOf(inst)?.[1], lack = needsTune(papel) && !tuned;
  const listen = (id) => { setBad(''); if (halt?.() === false) return setBad(tr('Termina de grabar y después oyes los sonidos.')); hear('instrumento', id, (...x) => setOn(x), setBad); };
  const add = () => { close(); pick(inst, papel, keys); }, flip = (k) => setKeys((l) => all.map((p) => p.key).filter((x) => (x === k ? !l.includes(k) : l.includes(x))));
  return <Card from={from} label="Agregar un instrumento" cls="is-player" close={close}>
    <div className="es-fams" role="group" aria-label="Familias">{FAMILIES.map(([id, n, art]) => <button type="button" key={id} className="es-fam" aria-pressed={fam === id} onClick={() => { hush(); setFam(id); }}><Art id={art} /><span>{tr(n)}</span></button>)}</div>
    <div className="es-side" key={fam}><h3>{tr('Escoge el instrumento')}</h3>{show[3].map(([n, l]) => <section key={n}><h4>{tr(n)}</h4><div className="es-list"><Items all={l} now={inst} on={on} icons pick={setInst} listen={listen} /></div><Tuning all={l} /></section>)}{bad && <p role="alert">{tr(bad)}</p>}</div>
    <div className="es-how"><h3>{tr('¿Qué va a tocar?')}</h3><div className="es-roles" role="group" aria-label="Qué va a tocar">{ROLES.map(([id, n, say]) => <button type="button" key={id} aria-pressed={papel === id} onClick={() => setPapel(id)}><strong>{tr(n)}</strong><small>{tr(say)}</small></button>)}</div>
      {lack && <p>{tr('Esta canción todavía no tiene melodía escrita. Agrega el instrumento y créala después en «Letra y melodía».')}</p>}
      <h3>{tr('¿Dónde entra?')}</h3><div className="es-chips" role="group" aria-label="Dónde entra"><button type="button" aria-pressed={!keys.length} onClick={() => setKeys([])}>{tr('Toda la canción')}</button>{all.map((p) => <button type="button" key={p.key} aria-pressed={keys.includes(p.key)} onClick={() => flip(p.key)}>{p.label}</button>)}</div>
      <button type="button" className="es-go" disabled={!inst} onClick={add}>{inst ? tr('Agregar') + ' ' + tr(name) : tr('Escoge un instrumento')}</button></div></Card>;
}

const SEG = [['', 'Callado'], ...ROLES.map(([id, n]) => [id, n])];
function Seg({ now, set, label }) { return <div className="es-seg" role="group" aria-label={label}>{SEG.map(([id, n]) => <button type="button" key={id} aria-pressed={now === id} onClick={() => set(id)}>{tr(n)}</button>)}</div>; }
// Qué toca en cada parte. Lo que se toca aquí se oye al momento, aunque la canción esté sonando.
function Role({ from, name, parts, focus, get, own, hasTune, wrote, set, play, copy, tune, close }) {
  const [, again] = useState(0), [open, setOpen] = useState(''), all = parts(), put = (f) => { f(); again((n) => n + 1); }, same = all.every((p) => get(p.key).p === get(all[0].key).p) ? get(all[0].key).p : null, tuned = hasTune(), box = useRef(null);
  useEffect(() => { box.current?.querySelector('.is-here')?.scrollIntoView({ block: 'center' }); }, []);
  const change = (k, patch) => put(() => set({ [k]: { ...get(k), ...patch } }));
  return <Card from={from} label={'Qué toca ' + name()} cls="is-role" close={close}><div className="es-head"><h3>{tr('Qué toca')} {tr(name())}</h3><button type="button" className="es-x" aria-label="Cerrar" onClick={close}>{tr('Listo')}</button></div>
    <div className="es-rows" ref={box}><div className="es-row is-all"><b>{tr('Toda la canción')}</b><Seg label="Toda la canción" now={same} set={(p) => put(() => set({}, p))} /></div>
      {all.map(({ key, label, bars }) => { const g = get(key), mine = own(key), lack = needsTune(g.p) && !wrote(key); return <div className={'es-row' + (focus === key ? ' is-here' : '')} key={key}><b>{label}{g.p && <button type="button" className="es-bars" aria-expanded={open === key} onClick={() => setOpen(open === key ? '' : key)}>{(g.off.length ? bars - g.off.length + ' ' + tr('de') + ' ' : '') + bars + ' ' + tr(bars === 1 ? 'compás' : 'compases')}</button>}</b><Seg label={label} now={g.p} set={(p) => change(key, { p })} />
        {open === key && g.p && <div className="es-cells" role="group" aria-label={'En qué compases suena en ' + label}>{Array.from({ length: bars }, (_, i) => <button type="button" key={i} aria-label={'Compás ' + (i + 1)} aria-pressed={!g.off.includes(i)} onClick={() => change(key, { off: g.off.includes(i) ? g.off.filter((x) => x !== i) : [...g.off, i] })}>{i + 1}</button>)}</div>}
        {g.p === 'mias' && <div className="es-mine"><span>{mine ? mine + ' ' + tr(mine === 1 ? 'nota' : 'notas') : tr('Sin notas todavía')}</span><button type="button" className="is-main" onClick={() => { close(); play(key); }}>{tr(mine ? 'Cambiarlas' : 'Tocarlas')}</button>{!mine && wrote(key) && <><button type="button" onClick={() => put(() => copy(key, 'melodia'))}>{tr('Partir de la melodía')}</button><button type="button" onClick={() => put(() => copy(key, 'segunda'))}>{tr('Partir de la segunda voz')}</button></>}</div>}
        {lack && tuned && <small>{tr('En esta parte no hay melodía escrita.')}</small>}</div>; })}</div>
    {!tuned && all.some((p) => needsTune(get(p.key).p)) && <div className="es-foot"><p>{tr('Esta canción todavía no tiene melodía. ¿Cómo la hacemos?')}</p><Ways tune={tune} go={(f) => { close(); f(); }} /></div>}</Card>;
}

let now = null;
const shut = () => { if (!now) return; const { root, box, from } = now; now = null; from.setAttribute('aria-expanded', 'false'); setTimeout(() => { root.unmount(); box.remove(); }); };
const opener = (What) => (from, props) => { const again = now?.from === from; shut(); if (again) return; const box = document.createElement('div'), root = createRoot(box); document.body.append(box); now = { root, box, from }; from.setAttribute('aria-haspopup', 'dialog'); from.setAttribute('aria-expanded', 'true'); root.render(<What from={from} {...props} close={shut} />); };
export const openPlayer = opener(Player), openRole = opener(Role), openTune = opener(Tune);
