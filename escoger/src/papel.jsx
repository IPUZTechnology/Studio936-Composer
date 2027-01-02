// Un instrumento con su propio canal: escogerlo, qué toca y en qué partes entra. Lo abre js/suite-pro-track-recorder.js; las cuentas están en js/papeles.js.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CANALES, esMano, itemOf } from './catalogo.mjs';
import { hear, hush } from './oir.js';
import { Art, Items, Tuning } from './piezas.jsx';
import { tr } from './ingles.mjs';

const ROLES = [['acordes', 'Acordes', 'Acompaña, junto a la banda'], ['melodia', 'Melodía', 'Lleva la voz principal'], ['segunda', 'Segunda voz', 'Canta por debajo de la melodía'], ['mias', 'Mis notas', 'Lo que tú le escribas o toques']];
const needsTune = (p) => p === 'melodia' || p === 'segunda';
// Un tambor no lleva acordes ni melodía: toca el golpe del estilo, o los que se le escriban.
const HAND = { '': ['Callado', 'Aquí no suena'], acordes: ['Ritmo', 'El golpe del estilo, con su remate'], mias: ['Mis golpes', 'Los que tú toques'] }, rolesOf = (inst) => (esMano(inst) ? ROLES.filter(([id]) => HAND[id]).map(([id]) => [id, ...HAND[id]]) : ROLES), infoOf = (inst, p) => (esMano(inst) && HAND[p] || (esMano(inst) ? HAND.acordes : INFO[p])), paperOf = (inst, p) => (esMano(inst) && needsTune(p) ? 'acordes' : p);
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

// ── Los papeles ── Cada uno tiene su color, el mismo aquí y en los canales, y su dibujo: las notas de verdad de esta canción.
const INFO = Object.fromEntries([['', 'Callado', 'Aquí no suena'], ...ROLES].map(([id, n, say]) => [id, [n, say]]));
const M = [[0, 1, 5], [1, .5, 7], [1.5, .5, 9], [2, 2, 7], [4, 1, 5], [5, 1, 2], [6, 2, 5]], demo = (l, d = 0) => l.map(([at, dur, midi]) => ({ at, dur, midi: midi - d })); // sin notas todavía: un ejemplo, que no suena
const DEMO = { acordes: [0, 2, 4, 6].flatMap((at) => demo([[at, 1.6, 0], [at, 1.6, 4], [at, 1.6, 7]])), melodia: demo(M), segunda: demo(M, 4), mias: demo([[0, .9, 0], [1, .9, 4], [2, .9, 2], [3, .9, 7], [4, .9, 5], [5, 1.9, 9], [7, .9, 4]]) };
const lines = (l, beats, lo, hi, w, h) => l.map((n) => `M${(n.at / beats * w + 2).toFixed(1)} ${(h - 6 - (n.midi - lo) / Math.max(1, hi - lo) * (h - 12)).toFixed(1)}h${Math.max(2, Math.min(n.dur, beats - n.at) / beats * w - 5).toFixed(1)}`).join('');
// Las notas, como se ven en los canales: más altas las más agudas. con: la melodía, detrás de la segunda voz.
function Notes({ notes, con = [], beats, w = 200, h = 54, off = [], bar = 4, run }) {
  const all = [...notes, ...con].map((n) => n.midi), mid = (Math.min(...all) + Math.max(...all)) / 2, half = Math.max(5, (Math.max(...all) - Math.min(...all)) / 2), put = (l) => lines(l, beats, mid - half, mid + half, w, h);
  return <svg className="es-notas" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">{con.length > 0 && <path className="es-con" d={put(con)} />}<path d={put(notes.filter((n) => !off.includes(Math.floor(n.at / bar + 1e-6))))} />{run && <line className="es-cabezal" x1="0" x2="0" y1="0" y2={h} style={{ animationDuration: run + 's' }} />}</svg>;
}
const Rest = () => <svg className="es-notas" viewBox="0 0 200 54" preserveAspectRatio="none" aria-hidden="true"><path className="es-quieto" d="M6 27h188" /></svg>;
const Ico = ({ d }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;

// Las tarjetas de «¿Qué va a tocar?». Cada una enseña lo que haría ese instrumento en esta canción, y con ▶ se oye.
function Cards({ now, set, inst, keys, taste, hasTune, halt, quiet, label }) {
  const [on, setOn] = useState([null]), [bad, setBad] = useState(''), roles = rolesOf(inst), list = [...(quiet ? [['', ...INFO['']]] : []), ...roles], where = keys.join(), all = useMemo(() => Object.fromEntries(roles.map(([id]) => [id, taste(id, inst || 'piano', keys)])), [inst, where, now]);
  useEffect(() => hush, [inst, where]);
  const listen = (id) => { setBad(''); if (halt?.() === false) return setBad('Termina de grabar y después oyes los sonidos.'); const t = all[id]; hear('frase', id, (...x) => setOn(x), setBad, [{ inst, notes: t.notes, beat: t.beat, vol: 1 }, ...(t.con.length ? [{ inst: 'piano', notes: t.con, beat: t.beat, vol: .55 }] : [])]); };
  return <><div className={'es-papeles' + (esMano(inst) ? ' is-manos' : quiet ? ' is-cinco' : '')} role="group" aria-label={label}>{list.map(([id, n, say]) => { const t = id && all[id], plays = on[0] === id && on[1]; return <div key={id} className={'es-papel is-' + (id || 'callado') + (now === id ? ' is-on' : '') + (id && !t ? ' is-demo' : '')}>
    <button type="button" className="es-toma" aria-pressed={now === id} onClick={() => { hush(); set(id); }}>{id ? <Notes notes={t ? t.notes : DEMO[id]} con={t ? t.con : id === 'segunda' ? DEMO.melodia : []} beats={t ? t.beats : 8} run={plays === 'suena' && t && t.beats * t.beat} /> : <Rest />}<strong>{tr(n)}</strong><small>{tr(say)}</small></button>
    {t && inst && <button type="button" className={'es-hear' + (plays ? ' is-' + plays : '')} aria-label={tr(plays ? 'Parar' : 'Oír') + ' ' + tr(n)} onClick={() => listen(id)}><Ico d={plays === 'suena' ? 'M7 7h10v10H7z' : 'M8 5v14l11-7z'} /></button>}</div>; })}</div>
    {bad && <p role="alert">{tr(bad)}</p>}</>;
}

// La canción de izquierda a derecha: cada parte con su color, a lo largo según sus compases, y adentro lo que toca ahí el instrumento.
function Song({ parts, state, inst, look, beats, picked, pick, label }) {
  const bar = beats(1);
  return <div className="es-cancion" role="group" aria-label={label}>{parts.map((p) => { const { p: papel, off = [] } = state(p.key), notes = papel ? look(papel, inst || 'piano', p.key) : []; return <button type="button" key={p.key} className={'es-tramo is-' + (papel || 'callado')} aria-pressed={picked(p.key)} aria-label={p.label + ': ' + tr(infoOf(inst, papel)[0])} style={{ '--c': p.color, flexGrow: p.bars }} onClick={() => pick(p.key)}>
    <span><b>{p.label}</b><i>{p.bars}</i></span><em>{papel ? notes.length ? <Notes notes={notes} beats={beats(p.bars)} off={off} bar={bar} w={p.bars * 26} h={40} /> : <u>{tr(papel === 'mias' ? (esMano(inst) ? 'Sin golpes todavía' : 'Sin notas todavía') : papel === 'acordes' ? 'Sin acordes' : 'Sin melodía')}</u> : <u>{tr('Callado')}</u>}</em></button>; })}</div>;
}

// Por dónde entran las notas propias.
const HANDS = 'M3 8c0-3 10-3 10 0l-1.500 10h-7zM14.500 9c0-2.500 7-2.500 7 0l-1 8h-5zM3 8c0 3 10 3 10 0M14.500 9c0 2.500 7 2.500 7 0', KEYB = 'M3 6h18v12H3zM8 6v7M12 6v7M16 6v7', NECK = 'M3 8h18M3 12h18M3 16h18M8 6v12M14 6v12M19 6v12', PLUG = 'M9 3v5M15 3v5M6 8h12v4a6 6 0 0 1-12 0zM12 18v3', MIC = 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3';
function Inputs({ inst, neck, now, go }) {
  const on = neck(inst), hand = esMano(inst); return <div className="es-entradas" role="group" aria-label={tr('¿Cómo le metes las notas?')}>{[['pantalla', hand ? HANDS : on ? NECK : KEYB, on ? 'En su mástil' : 'En la pantalla', hand ? 'Cinco golpes, con el dedo' : on ? 'Tocas cada traste' : 'Tocas las teclas'], ['midi', PLUG, hand ? 'Teclado o pads MIDI' : 'Teclado MIDI', 'Conectado por USB'], ...(hand ? [] : [['oido', MIC, 'Cantando o por cable', 'El estudio oye las notas']])].map(([id, d, n, say]) => <button type="button" key={id} aria-pressed={now === undefined ? undefined : now === id} onClick={() => go(id)}><Ico d={d} /><span><strong>{tr(n)}</strong><small>{tr(say)}</small></span></button>)}</div>;
}
const Step = ({ n, children, more }) => <div className="es-paso"><i>{n}</i><h3>{children}</h3>{more}</div>;

function Player({ from, parts, hasTune, look, taste, beats, neck, halt, pick, close }) {
  const all = useMemo(parts, []), tuned = hasTune(), [fam, setFam] = useState('tipicos'), [inst, setInst] = useState(''), [papel, setPapel] = useState(tuned ? 'melodia' : 'acordes'), [keys, setKeys] = useState([]), [by, setBy] = useState('pantalla'), [on, setOn] = useState([null]), [bad, setBad] = useState(''), show = CANALES.find((f) => f[0] === fam), name = inst && tr(itemOf(inst)?.[1]), lack = needsTune(papel) && !tuned, here = keys.length ? keys : all.map((p) => p.key);
  const listen = (id) => { setBad(''); if (halt?.() === false) return setBad('Termina de grabar y después oyes los sonidos.'); hear('instrumento', id, (...x) => setOn(x), setBad); };
  // En el teléfono todo va en una sola columna: al escoger el instrumento se pasa a lo que sigue.
  const how = useRef(null), choose = (id) => { setInst(id); setPapel((p) => (esMano(id) ? paperOf(id, p) : p === 'acordes' && esMano(inst) && tuned ? 'melodia' : p)); if (innerWidth < 760) how.current.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' }); };
  const add = () => { close(); pick(inst, papel, keys, by); }, flip = (k) => setKeys((l) => { const next = all.map((p) => p.key).filter((x) => (x === k ? !l.includes(k) : l.includes(x))); return next.length === all.length ? [] : next; });
  return <Card from={from} label="Agregar un instrumento" cls="is-player" close={close}>
    <div className="es-fams" role="group" aria-label="Familias">{CANALES.map(([id, n, art]) => <button type="button" key={id} className="es-fam" aria-pressed={fam === id} onClick={() => { hush(); setFam(id); }}><Art id={art} /><span>{tr(n)}</span></button>)}</div>
    <div className="es-side" key={fam}><Step n="1">{tr('Escoge el instrumento')}</Step>{show[3].map(([n, l]) => <section key={n}><h4>{tr(n)}</h4><div className="es-list"><Items all={l} now={inst} on={on} icons pick={choose} listen={listen} /></div><Tuning all={l} /></section>)}{bad && <p role="alert">{tr(bad)}</p>}</div>
    <div className="es-how" ref={how}><div className="es-pasos">
      <Step n="2">{tr('¿Qué va a tocar?')}</Step><Cards now={papel} set={setPapel} inst={inst} keys={here} taste={taste} halt={halt} label="Qué va a tocar" />
      {lack && <p>{tr('Esta canción todavía no tiene melodía escrita. Agrega el instrumento y créala después en «Letra y melodía».')}</p>}
      <Step n="3" more={<button type="button" className="es-toda" aria-pressed={!keys.length} onClick={() => setKeys([])}>{tr('Toda la canción')}</button>}>{tr('¿Dónde entra?')}</Step>
      <Song parts={all} state={(k) => ({ p: here.includes(k) ? papel : '' })} inst={inst} look={look} beats={beats} picked={(k) => keys.includes(k)} pick={flip} label="Dónde entra" />
      {papel === 'mias' && <><Step n="4">{tr(esMano(inst) ? '¿Cómo le metes los golpes?' : '¿Cómo le metes las notas?')}</Step><Inputs inst={inst} neck={neck} now={by} go={setBy} /></>}</div>
      <div className="es-fin"><span className={'es-elegido is-' + papel}>{inst ? <Art id={inst} /> : null}<span><strong>{name || tr('Escoge un instrumento')}</strong><small>{tr(infoOf(inst, papel)[0])} · {keys.length ? all.filter((p) => keys.includes(p.key)).map((p) => p.label).join(', ') : tr('Toda la canción')}</small></span></span><button type="button" className="es-go" disabled={!inst} onClick={add}>{tr('Agregar')}</button></div></div></Card>;
}

// Qué toca en cada parte: la misma cara. Arriba la canción, se toca una parte; abajo, su papel. Se oye al momento, aunque la canción esté sonando.
function Role({ from, name, inst, parts, focus, get, own, hasTune, wrote, look, taste, beats, neck, halt, set, play, copy, tune, close }) {
  const [, again] = useState(0), all = parts(), [at, setAt] = useState(all.some((p) => p.key === focus) ? focus : ''), put = (f) => { f(); again((n) => n + 1); }, part = all.find((p) => p.key === at), same = all.every((p) => get(p.key).p === get(all[0].key).p) ? get(all[0].key).p : null, g = part ? get(at) : { p: same, off: [] }, tuned = hasTune(), mine = part ? own(at) : 0, who = inst();
  const change = (patch) => put(() => (part ? set({ [at]: { ...get(at), ...patch } }) : set({}, patch.p)));
  return <Card from={from} label={'Qué toca ' + name()} cls="is-role" close={close}><div className="es-head"><Art id={who} /><h3><small>{tr('Qué toca')}</small>{tr(name())}</h3><button type="button" className="es-x" aria-label="Cerrar" onClick={close}>{tr('Listo')}</button></div>
    <div className="es-pasos"><Step n="1" more={<button type="button" className="es-toda" aria-pressed={!part} onClick={() => setAt('')}>{tr('Toda la canción')}</button>}>{tr('Toca una parte')}</Step>
      <Song parts={all} state={get} inst={who} look={look} beats={beats} picked={(k) => k === at} pick={setAt} label="Partes de la canción" />
      <Step n="2">{tr('Qué toca en')} {part ? part.label : tr('Toda la canción').toLowerCase()}</Step><Cards now={paperOf(who, g.p)} set={(p) => change({ p })} inst={who} keys={part ? [at] : all.map((p) => p.key)} taste={taste} halt={halt} quiet label={part ? part.label : 'Toda la canción'} />
      {part && !esMano(who) && needsTune(g.p) && !wrote(at) && tuned && <p>{tr('En esta parte no hay melodía escrita.')}</p>}
      {part && g.p === 'mias' && <><Step n="3">{mine ? mine + ' ' + tr(esMano(who) ? (mine === 1 ? 'golpe' : 'golpes') : mine === 1 ? 'nota' : 'notas') + '. ' + tr(esMano(who) ? '¿Cómo los cambias?' : '¿Cómo las cambias?') : tr(esMano(who) ? '¿Cómo le metes los golpes?' : '¿Cómo le metes las notas?')}</Step><Inputs inst={who} neck={neck} go={(by) => { close(); play(at, by); }} />{!mine && esMano(who) && <div className="es-ways"><button type="button" onClick={() => put(() => copy(at, 'acordes'))}>{tr('Partir del ritmo del estilo')}</button></div>}{!mine && !esMano(who) && wrote(at) && <div className="es-ways"><button type="button" onClick={() => put(() => copy(at, 'melodia'))}>{tr('Partir de la melodía')}</button><button type="button" onClick={() => put(() => copy(at, 'segunda'))}>{tr('Partir de la segunda voz')}</button></div>}</>}
      {part && g.p && <><Step n={g.p === 'mias' ? '4' : '3'} more={<span className="es-cuenta">{(g.off.length ? part.bars - g.off.length + ' ' + tr('de') + ' ' : '') + part.bars + ' ' + tr(part.bars === 1 ? 'compás' : 'compases')}</span>}>{tr('En qué compases')}</Step>
        <div className={'es-cells is-' + g.p} role="group" aria-label={'En qué compases suena en ' + part.label}>{Array.from({ length: part.bars }, (_, i) => <button type="button" key={i} aria-label={'Compás ' + (i + 1)} aria-pressed={!g.off.includes(i)} onClick={() => change({ off: g.off.includes(i) ? g.off.filter((x) => x !== i) : [...g.off, i] })}>{i + 1}</button>)}</div></>}
      {!tuned && !esMano(who) && all.some((p) => needsTune(get(p.key).p)) && <div className="es-foot"><p>{tr('Esta canción todavía no tiene melodía. ¿Cómo la hacemos?')}</p><Ways tune={tune} go={(f) => { close(); f(); }} /></div>}</div></Card>;
}

let now = null;
const shut = () => { if (!now) return; const { root, box, from } = now; now = null; from.setAttribute('aria-expanded', 'false'); setTimeout(() => { root.unmount(); box.remove(); }); };
const opener = (What) => (from, props) => { const again = now?.from === from; shut(); if (again) return; const box = document.createElement('div'), root = createRoot(box); document.body.append(box); now = { root, box, from }; from.setAttribute('aria-haspopup', 'dialog'); from.setAttribute('aria-expanded', 'true'); root.render(<What from={from} {...props} close={shut} />); };
export const openPlayer = opener(Player), openRole = opener(Role), openTune = opener(Tune);
