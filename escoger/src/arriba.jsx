// La fila de arriba del Composer: estilo, instrumento, parte y clave, con las ventanas de Practicar.
// Las cuatro listas de index.html siguen ahí, sin verse: guardan lo escogido, y el resto del estudio las lee, las cambia y oye su «change».
import { useEffect, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FAMILIES, styleName } from './catalogo.mjs';
import { tr, english } from './ingles.mjs';
import { Sound, Svg, Window, estilos, otro } from './piezas.jsx';

const W = window, $ = (id) => document.getElementById(id), IDS = { estilo: 'styleSelect', instrumento: 'instrumentSelect', parte: 'sectionSelect', clave: 's936KeySelect' }, SONG = '__song__';
const ALL = [...FAMILIES, ['drums', 'Batería', 'bateria', [['Percusión', [['drums', 'Batería', 'La del estilo de la canción']]]]]];
// El estudio cambia estas listas por código, y eso no avisa: aquí se oye también ese cambio.
function watch(sel, tell) {
  for (const k of ['value', 'selectedIndex']) { const d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, k); Object.defineProperty(sel, k, { configurable: true, enumerable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); tell(); } }); }
  sel.addEventListener('change', tell); const o = new MutationObserver(tell); o.observe(sel, { childList: true, subtree: true, characterData: true });
  return () => { delete sel.value; delete sel.selectedIndex; sel.removeEventListener('change', tell); o.disconnect(); };
}
const text = (sel) => sel.selectedOptions[0]?.textContent.trim() || '', set = (sel, v) => { sel.value = v; sel.dispatchEvent(new Event('change', { bubbles: true })); };
// Oír un sonido para la canción. Grabando no se puede: false.
const halt = () => { if (W.Studio936RecordHub?.isRecording?.()) return false; const m = W.Studio936SuiteProChart?.mandos, b = W.Studio936AppBridge; if (m?.playing()) m.stop(); if (b?.isMainPlaying?.()) b.stopPlayback(); };
// Las partes de ESTA canción, una vez cada una, con el nombre que llevan en los canales.
function parts() {
  const out = new Map(); for (const p of W.Studio936Pentagram?.parts?.() || []) { const id = p.key.split('__occ')[0], was = out.get(id); if (was) was.times++; else out.set(id, { id, label: p.label, bars: p.bars, times: 1 }); } return [...out.values()];
}
const say = (p) => `${p.bars} ${tr(p.bars === 1 ? 'compás' : 'compases')}` + (p.times > 1 ? ` · ${p.times} ${tr('veces')}` : '');
const key = (o) => o.textContent.replace(/^.*:\s*/, '').trim();

const Check = () => <i className="es-ok"><Svg d="M4 12.500l5 5L20 6.500" /></i>;
function Parts({ now, pick }) {
  const row = (id, label, small, color) => <div key={id} className={'es-it' + (now === id ? ' is-on' : '')}><button type="button" className="es-pick" aria-pressed={now === id} onClick={() => pick(id)}><i className="es-tinta" style={{ background: color }} /><span className="es-txt"><strong>{label}</strong><small>{small}</small></span>{now === id && <Check />}</button></div>;
  return <div className="es-groups es-partes"><div className="es-list">{row(SONG, tr('Canción completa'), tr('▶ toca todas las partes'), '#26e8e0')}</div><section><h4>{tr('Una sola parte: ▶ la repite')}</h4><div className="es-list">{parts().map((p) => row(p.id, p.label, say(p), W.Studio936Secciones?.color(p.id) || '#8fb3ac'))}</div></section></div>;
}
const Keys = ({ sel, pick }) => <div className="es-groups es-claves"><span className="es-nota">{tr('Se mueve toda la canción: acordes, mapas y melodía. Se puede deshacer.')}</span><div>{[...sel.options].map((o, i) => <button type="button" key={o.value} aria-pressed={i === sel.selectedIndex} onClick={() => pick(o.value)}>{key(o)}</button>)}</div></div>;

export function Top() {
  const [open, setOpen] = useState(''), [, again] = useReducer((n) => n + 1, 0), at = useRef({}), sel = Object.fromEntries(Object.entries(IDS).map(([k, id]) => [k, $(id)])), close = () => setOpen('');
  useEffect(() => {
    let due = 0; const soon = () => { due ||= requestAnimationFrame(() => { due = 0; again(); }); }, off = Object.values(sel).map((s) => watch(s, soon)), on = ['studio936:section-chords-updated', 'studio936:chart-drawn', 'studio936:secciones'], lang = new MutationObserver(soon);
    on.forEach((n) => addEventListener(n, soon)); lang.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); return () => { cancelAnimationFrame(due); off.forEach((f) => f()); on.forEach((n) => removeEventListener(n, soon)); lang.disconnect(); };
  }, []);
  const choose = (k) => (v) => { const s = sel[k]; if (k === 'parte' && ![...s.options].some((o) => o.value === v)) s.append(new Option(parts().find((p) => p.id === v)?.label || v, v)); if (s.value !== v) set(s, v); close(); at.current[k]?.focus({ preventScroll: true }); };
  const now = sel.parte.value, whole = now === SONG, part = !whole && parts().find((p) => p.id === now)?.label, from = (k) => () => at.current[k];
  const show = { estilo: ['Estilo', tr(styleName(sel.estilo.value))], instrumento: ['Instrumento', english() ? tr(text(sel.instrumento)) : text(sel.instrumento)], parte: ['Parte', whole ? tr('Canción completa') : part || text(sel.parte), whole && tr('Toda')], clave: ['Clave', sel.clave.selectedOptions[0] ? key(sel.clave.selectedOptions[0]) : 'C'] };
  return <>{Object.entries(show).map(([k, [name, value, short]]) => <button type="button" key={k} ref={(n) => { at.current[k] = n; }} className={'es-sel is-' + k} data-guia={k} aria-label={tr(name) + ': ' + value} title={value} aria-haspopup="dialog" aria-expanded={open === k} onClick={() => setOpen(open === k ? '' : k)}><span><small>{tr(name)}</small><strong className={short ? 'is-largo' : ''}>{value}</strong>{short && <strong className="is-corto">{short}</strong>}</span><i aria-hidden="true">▾</i></button>)}
    {open === 'estilo' && <Window key="estilo" from={from('estilo')} title={tr('Estilo')} groups={estilos()} otro={otro} now={sel.estilo.value} pick={choose('estilo')} close={close} halt={halt} />}
    {open === 'instrumento' && createPortal(<Sound below from={at.current.instrumento} title={tr('Instrumento')} all={ALL} now={sel.instrumento.value} style={sel.estilo.value} pick={choose('instrumento')} close={close} halt={halt} />, document.body)}
    {open === 'parte' && <Window key="parte" kind="es-angosta" from={from('parte')} title={tr('Parte')} close={close}><Parts now={now} pick={choose('parte')} /></Window>}
    {open === 'clave' && <Window key="clave" kind="es-angosta" from={from('clave')} title={tr('Clave')} close={close}><Keys sel={sel.clave} pick={choose('clave')} /></Window>}</>;
}
